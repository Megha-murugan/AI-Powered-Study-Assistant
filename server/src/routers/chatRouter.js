const router = require('express').Router();
const multer = require('multer');
const auth = require('../middleware/authMiddleware');
const c = require('../controllers/chatController');
const { general } = require('../sevices/geminiService');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
const uploadMw = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 20 MB).' : 'Upload failed. Please try again.' });
    next();
  });

router.use(auth);
router.post('/upload', uploadMw, c.uploadPdf);
router.post('/', c.createChat);
router.get('/:id', c.getChat);
router.post('/:id/summarize', c.summarize);
router.post('/:id/ask', c.ask);

// no study material yet: explain any topic kindly, but for quiz or flashcards ask for material
const NEEDS_MATERIAL = "I'd love to help with that! 😊 To make a quiz or flashcards, I need your study material. Please paste your notes or upload your PDF, and I will create them from it. Until then, you can ask me to explain any topic in simple words.";

router.post('/general', async (req, res) => {
  const question = String(req.body.question || '').trim();
  if (!question) return res.status(400).json({ error: 'Please type a question.' });
  if (question.length > 1000) return res.status(400).json({ error: 'Please keep your question under 1,000 characters.' });
  if (/\b(quiz|flash\s?-?cards?|mcq|test me)\b/i.test(question)) return res.json({ answer: NEEDS_MATERIAL });
  try {
    res.json({ answer: await general(question) });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.friendly ? e.message : 'Something went wrong. Please try again.' });
  }
});

module.exports = router;