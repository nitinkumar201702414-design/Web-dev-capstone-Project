const express = require('express');
const { list, getOne, create, update, remove } = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

const router = express.Router();

router.use(protect);
router.get('/', list);
router.post('/', requireFields(['type', 'category', 'amount', 'date']), create);
router.get('/:id', getOne);
router.put('/:id', update);
router.delete('/:id', remove);

module.exports = router;
