const mongoose = require('mongoose');

const httpError = (status, message) => {
  const e = new Error(message);
  e.status = status;
  e.friendly = true;
  return e;
};

const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const findOwned = async (Model, id, userId) => {
  if (!mongoose.isValidObjectId(id)) throw httpError(404, 'Not found. Please start a new chat.');
  const doc = await Model.findOne({ _id: id, user: userId });
  if (!doc) throw httpError(404, 'Not found. Please start a new chat.');
  return doc;
};

const checkContent = (text) => {
  if (typeof text !== 'string' || !text.trim()) return 'Please enter some study material.';
  const t = text.trim();
  if (t.length < 50) return 'That is too short. Please enter at least 50 characters of study material.';
  if (t.length > 10000) return `Your text is ${t.length.toLocaleString()} characters. The limit is 10,000, please shorten it.`;
  return null;
};

module.exports = { httpError, asyncH, findOwned, checkContent };