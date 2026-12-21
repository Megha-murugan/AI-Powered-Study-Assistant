const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const c = require('../controllers/quizController');

router.use(auth);
router.post('/generate', c.generate);
router.get('/:id', c.getQuiz);
router.put('/:id', c.updateQuiz);

module.exports = router;