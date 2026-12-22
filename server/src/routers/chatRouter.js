const router = require('express').Router();
const multer = require('multer');
const auth = require('../middleware/authMiddleware');
const c = require('../controllers/chatController');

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

// no study material yet: ask for it instead of answering from outside knowledge
router.post('/general', (req, res) => {
  res.json({ answer: 'Please paste your study material (at least 50 characters) or upload a PDF first. Then I can summarize it and answer questions from it.' });
});

module.exports = router;