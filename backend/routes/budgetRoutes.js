const express = require('express');
const { list, status, create, update, remove } = require('../controllers/budgetController');
const { protect } = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

const router = express.Router();

router.use(protect);
router.get('/status', status);
router.get('/', list);
router.post('/', requireFields(['category', 'limit', 'month']), create);
router.put('/:id', requireFields(['limit']), update);
router.delete('/:id', remove);

module.exports = router;
