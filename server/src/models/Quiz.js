const mongoose = require('mongoose');

module.exports = mongoose.model('Quiz', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  chat: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat' },
  level: String,
  count: Number,
  questions: [{ question: String, options: [String], correctIndex: Number, explanation: String, topic: String }],
  answers: { type: Array, default: [] },
  remainingTime: Number,
  status: { type: String, enum: ['unattempted', 'in_progress', 'paused', 'completed'], default: 'unattempted' },
}, { timestamps: true }));