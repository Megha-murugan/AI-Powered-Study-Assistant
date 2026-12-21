const Quiz = require('../models/Quiz');
const Chat = require('../models/Chat');
const ai = require('../sevices/geminiService');
const { httpError, asyncH, findOwned } = require('../utils/helpers');

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// shuffle options so the correct answer is not always in the same place
const mix = (q) => {
  const correct = q.options[q.correctIndex];
  const options = shuffle(q.options);
  return { ...q, options, correctIndex: options.indexOf(correct) };
};

exports.generate = asyncH(async (req, res) => {
  const { chatId, level } = req.body;
  const count = Number(req.body.count);
  if (!ai.LEVELS[level]) throw httpError(400, 'Please choose a valid level.');
  if (!Number.isInteger(count) || count < 10 || count > 25) throw httpError(400, 'Please choose between 10 and 25 questions.');
  const chat = await findOwned(Chat, chatId, req.userId);

  const got = [];
  const seen = new Set();
  const topics = new Set();
  let tries = 0;

  while (got.length < count && tries < 5) {
    tries++;
    const need = Math.min(count - got.length, 12);
    try {
      const batch = await ai.quizBatch(chat.content, level, need, got.map((q) => q.question), [...topics]);
      for (const q of batch) {
        const key = q.question.toLowerCase();
        if (seen.has(key) || got.length >= count) continue;
        seen.add(key);
        topics.add(q.topic);
        got.push(mix(q));
      }
    } catch (e) {
      if (got.length === 0) throw e;
      break;
    }
  }

  if (got.length === 0) throw httpError(502, 'The AI could not create questions from this content. Please try again.');

  const quiz = await Quiz.create({
    user: req.userId,
    chat: chat._id,
    level,
    count: got.length,
    questions: got,
    answers: Array(got.length).fill(null),
    remainingTime: got.length * 60,
    status: 'unattempted',
  });

  const warning = got.length < count
    ? `This content supports only about ${got.length} questions, so your quiz has ${got.length}.`
    : '';
  res.status(201).json({ quiz, warning });
});

exports.getQuiz = asyncH(async (req, res) => {
  res.json(await findOwned(Quiz, req.params.id, req.userId));
});

exports.updateQuiz = asyncH(async (req, res) => {
  const quiz = await findOwned(Quiz, req.params.id, req.userId);
  const { answers, remainingTime, status } = req.body;
  if (Array.isArray(answers)) quiz.answers = answers;
  if (typeof remainingTime === 'number') quiz.remainingTime = Math.max(0, remainingTime);
  if (['unattempted', 'in_progress', 'paused', 'completed'].includes(status)) quiz.status = status;
  quiz.markModified('answers');
  await quiz.save();
  res.json({ ok: true });
});