const mongoose = require('mongoose');

// One item in the library: either a student's uploaded PDF (private) or a shared sample note.
module.exports = mongoose.model('Material', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  shared: { type: Boolean, default: false, index: true },
  title: { type: String, required: true, trim: true },
  field: { type: String, default: 'My uploads', trim: true },
  source: { type: String, enum: ['upload', 'sample', 'textbook'], default: 'upload' },
  hash: String,
  size: Number,
  content: { type: String, required: true },
}, { timestamps: true }));