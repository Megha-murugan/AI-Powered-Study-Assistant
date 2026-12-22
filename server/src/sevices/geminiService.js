const { GoogleGenAI } = require('@google/genai');

const LEVELS = {
  tier1: 'Tier 1 (basic): direct recall of facts, definitions and key terms stated in the material.',
  tier2: 'Tier 2 (medium): understanding. Ask about relationships, causes, comparisons and the meaning of ideas in the material.',
  sss: 'SSS (hard): application and analysis. Use short scenarios and multi-step reasoning that combine several parts of the material.',
  master: 'Master (very hard): deep reasoning. Use subtle distinctions, inference, and plausible but wrong options that need careful thinking. Combine many parts of the material.',
};

const err = (status, message) => {
  const e = new Error(message);
  e.status = status;
  e.friendly = true;
  return e;
};

let client;
const getClient = () => {
  if (!process.env.GEMINI_API_KEY) throw err(500, 'The AI service is not set up yet. GEMINI_API_KEY is missing in server/.env.');
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
};

const candidates = () =>
  [...new Set([process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-4-hydrogen'].filter(Boolean))];
let workingModel = null;

const toFriendly = (e) => {
  if (e.friendly) return e;
  const m = String(e.message || '');
  if (e.status === 429 || /429|quota|rate.?limit|exhausted/i.test(m)) return err(429, 'The AI is busy right now (free limit reached). Please wait a minute and try again.');
  if (e.status === 503 || /high demand|overloaded|unavailable/i.test(m)) return err(503, 'The AI is very busy right now. Please try again in a few seconds.');
  if (/fetch failed|ENOTFOUND|ECONN|network|ETIMEDOUT/i.test(m)) return err(503, 'Cannot reach the AI service. Please check your internet connection.');
  if (/API key|API_KEY|permission|PERMISSION|401|403/i.test(m)) return err(500, 'The AI key is not valid. Please check GEMINI_API_KEY in server/.env.');
  if (e.status === 404 || /not found|not supported/i.test(m)) return err(500, 'No working AI model was found. Run "node testai.js" in the server folder.');
  return err(502, 'The AI could not complete this request. Please try again.');
};

async function callAI(prompt, json) {
  const ai = getClient();
  let lastErr;
  for (const wait of [0, 3000, 7000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const models = [...new Set([workingModel, ...candidates()].filter(Boolean))];
    for (const model of models) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: prompt,
          config: json ? { responseMimeType: 'application/json', temperature: 0.4 } : { temperature: 0.3 },
        });
        const text = res.text;
        if (!text || !text.trim()) throw new Error('empty response');
        workingModel = model;
        return text.trim();
      } catch (e) {
        console.error(`[AI] model "${model}" failed:`, e.message);
        lastErr = e;
        const modelProblem = [404, 429, 500, 503].includes(e.status) || /not found|no longer available|not supported|quota|high demand|overloaded|unavailable/i.test(String(e.message));
        if (!modelProblem) throw toFriendly(e);
      }
    }
  }
  throw toFriendly(lastErr);
}

const parseJSON = (text) => {
  const clean = text.replace(/```json|```/gi, '').trim();
  try {
    return JSON.parse(clean);
  } catch {
    const start = clean.search(/[\[{]/);
    const end = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'));
    return JSON.parse(clean.slice(start, end + 1));
  }
};

// asks for JSON, validates, retries once
async function generateJSON(prompt, validate) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const extra = attempt === 0 ? '' : '\n\nIMPORTANT: Your previous reply was invalid. Return ONLY valid JSON in exactly the requested format, with no other text.';
    const text = await callAI(prompt + extra, true);
    try {
      const ok = validate(parseJSON(text));
      if (ok) return ok;
    } catch (e) { /* try again */ }
  }
  throw err(502, 'The AI returned an unexpected format. Please try again.');
}

const RULES = 'Use ONLY the study material provided. Do not use any outside knowledge and never add facts that are not in the material.';

async function summarize(material) {
  return callAI(
    `${RULES}\nSummarize the study material below in 5 to 8 clear bullet points. Start each bullet with "• ". Plain text only, no markdown symbols.\n\nMATERIAL:\n"""\n${material}\n"""`,
    false
  );
}

async function answer(material, question, history = []) {
  const past = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${String(m.text).slice(0, 800)}`)
    .join('\n');
  return callAI(
    `${RULES}\nAnswer the student's question using only the material. Use the recent conversation only to understand what the student is referring to. If the answer is not in the material, kindly say it is not covered in their material, so you cannot answer it from their notes. Use a warm, friendly, encouraging tone like a kind teacher, simple words, short and clear. Plain text only.\n\nMATERIAL:\n"""\n${material}\n"""\n${past ? `\nRECENT CONVERSATION:\n${past}\n` : ''}\nQUESTION: ${question}`,
    false
  );
}

// no study material yet: explain any topic simply, like a friendly assistant
async function general(question) {
  return callAI(
    `You are a warm, friendly study assistant, like a kind teacher. Explain the topic in simple words and keep it short (about 4 to 8 sentences, or a few short bullet points starting with "• "). Add a tiny example if it helps. Plain text only, no markdown symbols. If the student asks for a quiz or flashcards, kindly ask them to paste their study material or upload a PDF first.\n\nQUESTION: ${question}`,
    false
  );
}

// topic mode: the student gives only a topic, so the AI writes short study notes first.
// The quiz and flashcards are then made from these notes with the normal strict pipeline.
async function topicNotes(topic) {
  const text = await callAI(
    `You are a careful, friendly teacher. Write clear and accurate study notes on the topic "${topic}" for a student.
Rules: 500 to 700 words. Simple words. Cover the main definitions, key ideas, important facts, formulas or examples, and common mistakes where relevant. Write plain paragraphs only, with no markdown symbols, no bullets and no headings.
If the topic is harmful, sexual, hateful or not something a student would study, reply with exactly: UNSUITABLE
If you do not know what the topic means, reply with exactly: UNKNOWN

TOPIC: ${topic}`,
    false
  );
  const t = text.trim();
  if (/^UNSUITABLE\b/i.test(t)) throw err(400, 'I can only help with study topics. Please try a school or college subject.');
  if (/^UNKNOWN\b/i.test(t) || t.length < 300) throw err(422, "I could not find enough about that topic. Please check the spelling, try a more specific topic, or paste your own notes.");
  return t.length > 9500 ? t.slice(0, t.lastIndexOf('.', 9500) + 1) : t;
}

// questions inside a topic chat: use the notes and general knowledge, like a normal AI tutor
async function topicAnswer(topic, notes, question, history = []) {
  const past = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${String(m.text).slice(0, 800)}`)
    .join('\n');
  return callAI(
    `You are a warm, friendly teacher helping a student study "${topic}". Answer the question in simple words, short and clear. Use the notes below and your general knowledge. If the question is not about studying, kindly bring the student back to the topic. Plain text only.\n\nNOTES:\n"""\n${notes}\n"""\n${past ? `\nRECENT CONVERSATION:\n${past}\n` : ''}\nQUESTION: ${question}`,
    false
  );
}

const validQuestion = (q) =>
  q && typeof q.question === 'string' && q.question.trim() &&
  Array.isArray(q.options) && q.options.length === 4 &&
  q.options.every((o) => typeof o === 'string' && o.trim()) &&
  new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4 &&
  Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3 &&
  typeof q.explanation === 'string' && q.explanation.trim();

async function quizBatch(material, level, n, existing, topics) {
  const prompt = `You are a careful quiz writer. ${RULES}
Difficulty: ${LEVELS[level]}
Harder levels mean deeper reasoning about the SAME material, never outside knowledge.
Write ${n} multiple-choice questions, or fewer if the material cannot support that many different ones. Each has exactly 4 options, exactly ONE correct option, a short explanation based on the material, and a short topic tag (1 to 3 words) naming the part of the material it tests.
${topics.length ? `Reuse these topic tags when they fit: ${topics.join(', ')}.` : ''}
${existing.length ? `Do NOT repeat or rephrase these questions:\n${existing.map((q) => '- ' + q).join('\n')}` : ''}
Return ONLY JSON like: {"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","topic":"..."}]}

MATERIAL:
"""
${material}
"""`;

  return generateJSON(prompt, (d) => {
    const list = (d.questions || []).filter(validQuestion).map((q) => ({
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      correctIndex: q.correctIndex,
      explanation: q.explanation.trim(),
      topic: (q.topic || 'General').toString().trim().slice(0, 40) || 'General',
    }));
    return list.length ? list : null;
  });
}

async function cardBatch(material, level, n, existing) {
  const prompt = `You are a flashcard writer. ${RULES}
Difficulty: ${LEVELS[level]}
Write ${n} flashcards, or fewer if the material cannot support that many different ones. Each has a question and a short, correct answer taken from the material.
${existing.length ? `Do NOT repeat these questions:\n${existing.map((q) => '- ' + q).join('\n')}` : ''}
Return ONLY JSON like: {"cards":[{"question":"...","answer":"..."}]}

MATERIAL:
"""
${material}
"""`;

  return generateJSON(prompt, (d) => {
    const list = (d.cards || [])
      .filter((c) => c && typeof c.question === 'string' && c.question.trim() && typeof c.answer === 'string' && c.answer.trim())
      .map((c) => ({ question: c.question.trim(), answer: c.answer.trim() }));
    return list.length ? list : null;
  });
}

module.exports = { LEVELS, summarize, answer, general, topicNotes, topicAnswer, quizBatch, cardBatch };