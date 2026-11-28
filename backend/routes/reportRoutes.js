const express = require('express');
const { overview, monthly, categories } = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.get('/overview', overview);
router.get('/monthly', monthly);
router.get('/categories', categories);

module.exports = router;
