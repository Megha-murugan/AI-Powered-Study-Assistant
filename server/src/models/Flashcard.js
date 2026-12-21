const mongoose = require('mongoose');

module.exports = mongoose.model('Flashcard', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  chat: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat' },
  level: String,
  count: Number,
  cards: [{ question: String, answer: String }],
  status: { type: String, enum: ['unattempted', 'in_progress', 'paused', 'completed'], default: 'unattempted' },
}, { timestamps: true }));