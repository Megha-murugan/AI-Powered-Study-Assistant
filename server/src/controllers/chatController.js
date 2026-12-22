const Chat = require('../models/Chat');
const ai = require('../sevices/geminiService');
const { httpError, asyncH, findOwned, checkContent } = require('../utils/helpers');
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

exports.createChat = asyncH(async (req, res) => {
  const content = (req.body.content || '').trim();
  const problem = checkContent(content);
  if (problem) throw httpError(400, problem);
  const chat = await Chat.create({
    user: req.userId,
    title: content.replace(/\s+/g, ' ').slice(0, 40),
    content,
    messages: [{ role: 'user', text: content }],
  });
  res.status(201).json({ _id: chat._id });
});

exports.getChat = asyncH(async (req, res) => {
  const chat = await findOwned(Chat, req.params.id, req.userId);
  res.json({ _id: chat._id, content: chat.content, messages: chat.messages });
});

exports.summarize = asyncH(async (req, res) => {
  const chat = await findOwned(Chat, req.params.id, req.userId);
  const summary = await ai.summarize(chat.content);
  chat.messages.push({ role: 'ai', text: summary, kind: 'summary' });
  await chat.save();
  res.json({ summary });
});

exports.ask = asyncH(async (req, res) => {
  const question = (req.body.question || '').trim();
  if (!question) throw httpError(400, 'Please type a question.');
  if (question.length > 1000) throw httpError(400, 'Your question is too long. Please keep it under 1,000 characters.');
  const chat = await findOwned(Chat, req.params.id, req.userId);
  const answer = await ai.answer(chat.content, question, chat.messages);
  chat.messages.push({ role: 'user', text: question }, { role: 'ai', text: answer });
  await chat.save();
  res.json({ answer });
});

exports.uploadPdf = asyncH(async (req, res) => {
  const file = req.file;
  if (!file) throw httpError(400, 'Please choose a PDF file.');
  if (!file.originalname.toLowerCase().endsWith('.pdf')) throw httpError(400, 'Only PDF files are supported right now.');
  let text = '';
  try {
    const data = await pdfParse(file.buffer);
    text = (data.text || '').replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
  } catch (e) {
    throw httpError(422, 'We could not read this PDF. Please try another file or paste the text.');
  }
  if (text.length < 50) throw httpError(422, 'We could not find readable text in this PDF. It may be a scanned file, so please paste the text instead.');
  const originalLength = text.length;
  const truncated = originalLength > 10000;
  if (truncated) text = text.slice(0, 10000);
  res.json({ text, truncated, originalLength, name: file.originalname });
});