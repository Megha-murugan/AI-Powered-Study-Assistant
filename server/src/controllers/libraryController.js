const router = require('express').Router();
const auth = require('../middleware/authMiddleware');
const c = require('../controllers/libraryController');

router.use(auth);
router.get('/', c.list);
router.post('/textbooks/open', c.openTextbook);
router.post('/:id/open', c.open);
router.delete('/:id', c.remove);

module.exports = router;