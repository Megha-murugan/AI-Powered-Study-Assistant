const crypto = require('crypto');
const Material = require('../models/Material');
const Chat = require('../models/Chat');
const ai = require('../sevices/geminiService');
const catalog = require('../data/textbookCatalog');
const { httpError, asyncH, findOwned } = require('../utils/helpers');

// Saves an uploaded PDF once per user. A library problem must never break the upload itself.
exports.saveUpload = async (userId, filename, content) => {
  try {
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    const title = filename.replace(/\.pdf$/i, '').trim() || 'My upload';
    await Material.updateOne(
      { user: userId, hash },
      { $setOnInsert: { user: userId, hash, title, content, size: content.length, source: 'upload' } },
      { upsert: true }
    );
  } catch (e) {
    console.error('Could not save to library:', e.message);
  }
};

exports.list = asyncH(async (req, res) => {
  const uploads = await Material.find({ user: req.userId, source: 'upload' })
    .select('title size').sort({ createdAt: -1 });
  const saved = await Material.find({ shared: true, source: 'textbook' }).select('title field');
  const ready = new Set(saved.map((m) => `${m.field}|${m.title}`));
  const textbooks = catalog.map((f) => ({
    name: f.name,
    icon: f.icon,
    topics: f.topics.map((title) => ({ title, ready: ready.has(`${f.name}|${title}`) })),
  }));
  res.json({ textbooks, uploads });
});

const startChat = async (userId, material, topic) => {
  const messages = topic
    ? [
        { role: 'user', text: `Study topic: ${topic}` },
        { role: 'ai', text: `📘 Notes on "${topic}", written by AI from general knowledge. Please double-check important facts.\n\n${material.content}`, kind: 'notes' },
      ]
    : [{ role: 'user', text: material.content }];
  const chat = await Chat.create({ user: userId, title: material.title.slice(0, 40), topic, content: material.content, messages });
  return { _id: chat._id, content: chat.content, topic, messages };
};

exports.openTextbook = asyncH(async (req, res) => {
  const { field, title } = req.body;
  const subject = catalog.find((f) => f.name === field);
  if (!subject || !subject.topics.includes(title)) throw httpError(404, 'That chapter was not found.');

  let material = await Material.findOne({ shared: true, source: 'textbook', field, title });
  if (!material) {
    const content = await ai.topicNotes(title);
    material = await Material.create({ shared: true, source: 'textbook', field, title, content, size: content.length });
  }
  res.status(201).json(await startChat(req.userId, material, title));
});

exports.open = asyncH(async (req, res) => {
  const material = await findOwned(Material, req.params.id, req.userId);
  res.status(201).json(await startChat(req.userId, material));
});

exports.remove = asyncH(async (req, res) => {
  const material = await findOwned(Material, req.params.id, req.userId);
  await material.deleteOne();
  res.json({ ok: true });
});