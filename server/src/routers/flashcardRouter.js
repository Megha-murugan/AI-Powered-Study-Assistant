const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const c = require('../controllers/flashcardController');

router.use(auth);
router.post('/generate', c.generate);
router.get('/:id', c.getSet);
router.put('/:id', c.updateSet);

module.exports = router;