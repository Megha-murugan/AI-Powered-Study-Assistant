require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

const TRY = [
  process.env.GEMINI_MODEL,
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.8-flash',
].filter(Boolean);

(async () => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const ok = [];
  for (const model of [...new Set(TRY)]) {
    try {
      const r = await ai.models.generateContent({ model, contents: 'Reply with the single word: OK' });
      console.log(`✅ ${model} works → ${r.text.trim()}`);
      ok.push(model);
    } catch (e) {
      const msg = String(e.message).replace(/\s+/g, ' ');
      console.log(`❌ ${model} failed: ${msg.slice(0, 140)}`);
    }
  }
  console.log(ok.length ? `\nUse this in server/.env →  GEMINI_MODEL=${ok[0]}` : '\nNo model worked. Paste the errors above here.');
})();