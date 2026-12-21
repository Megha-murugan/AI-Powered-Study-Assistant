const Flashcard = require('../models/Flashcard');
const Chat = require('../models/Chat');
const ai = require('../sevices/geminiService');
const { httpError, asyncH, findOwned } = require('../utils/helpers');

exports.generate = asyncH(async (req, res) => {
  const { chatId, level } = req.body;
  const count = Number(req.body.count);
  if (!ai.LEVELS[level]) throw httpError(400, 'Please choose a valid level.');
  if (!Number.isInteger(count) || count < 10 || count > 25) throw httpError(400, 'Please choose between 10 and 25 flashcards.');
  const chat = await findOwned(Chat, chatId, req.userId);

  const got = [];
  const seen = new Set();
  let tries = 0;

  while (got.length < count && tries < 5) {
    tries++;
    const need = Math.min(count - got.length, 15);
    try {
      const batch = await ai.cardBatch(chat.content, level, need, got.map((c) => c.question));
      for (const c of batch) {
        const key = c.question.toLowerCase();
        if (seen.has(key) || got.length >= count) continue;
        seen.add(key);
        got.push(c);
      }
    } catch (e) {
      if (got.length === 0) throw e;
      break;
    }
  }

  if (got.length === 0) throw httpError(502, 'The AI could not create flashcards from this content. Please try again.');

  const set = await Flashcard.create({
    user: req.userId, chat: chat._id, level, count: got.length, cards: got, status: 'unattempted',
  });
  res.status(201).json({ set });
});

exports.getSet = asyncH(async (req, res) => {
  res.json(await findOwned(Flashcard, req.params.id, req.userId));
});

exports.updateSet = asyncH(async (req, res) => {
  const set = await findOwned(Flashcard, req.params.id, req.userId);
  if (['unattempted', 'in_progress', 'paused', 'completed'].includes(req.body.status)) set.status = req.body.status;
  await set.save();
  res.json({ ok: true });
});