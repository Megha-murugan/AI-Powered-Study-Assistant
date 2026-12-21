const router = require('express').Router();
const multer = require('multer');
const auth = require('../middleware/authMiddleware');
const c = require('../controllers/chatController');
const { answer } = require('../sevices/geminiService');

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

router.post('/general', async (req, res) => {
  const question = String(req.body.question || '').trim();
  if (!question) return res.status(400).json({ error: 'Please type a question.' });
  if (question.length > 1000) return res.status(400).json({ error: 'Please keep your question under 1,000 characters.' });
  try {
    res.json({ answer: await answer('', question) });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.friendly ? e.message : 'Something went wrong. Please try again.' });
  }
});

module.exports = router;