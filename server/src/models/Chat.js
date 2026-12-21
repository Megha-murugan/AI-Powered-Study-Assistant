const mongoose = require('mongoose');

module.exports = mongoose.model('Chat', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: String,
  content: { type: String, required: true },
  messages: [{ role: String, text: String, kind: String }],
}, { timestamps: true }));