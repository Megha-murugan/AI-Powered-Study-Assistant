const Chat = require('../models/Chat');
const Quiz = require('../models/Quiz');
const Flashcard = require('../models/Flashcard');
const { asyncH } = require('../utils/helpers');

exports.getHistory = asyncH(async (req, res) => {
  const q = { user: req.userId };
  const [chats, quizzes, flashcards] = await Promise.all([
    Chat.find(q).sort('-updatedAt').limit(50).select('_id title updatedAt').lean(),
    Quiz.find(q).sort('-createdAt').limit(50).select('_id level count status chat createdAt').lean(),
    Flashcard.find(q).sort('-createdAt').limit(50).select('_id level count status chat createdAt').lean(),
  ]);
  res.json({ chats, quizzes, flashcards });
});