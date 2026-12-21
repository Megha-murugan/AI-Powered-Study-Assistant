const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

async function generateJSON(prompt, { retry = true } = {}) {
  const result = await model.generateContent(prompt);
  const text = result.response.text();

  try {
    return JSON.parse(text);
  } catch (err) {
    if (retry) {
      const stricter = prompt + '\n\nIMPORTANT: Respond with ONLY valid JSON, no markdown, no extra text.';
      return generateJSON(stricter, { retry: false });
    }
    throw new Error('AI returned invalid format, please try again');
  }
}

module.exports = { generateJSON };