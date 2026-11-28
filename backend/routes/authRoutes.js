const express = require('express');
const { register, login, refresh, logout, me } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { requireFields } = require('../middleware/validate');

const router = express.Router();

router.post('/register', requireFields(['name', 'email', 'password']), register);
router.post('/login', requireFields(['email', 'password']), login);
router.post('/refresh', requireFields(['refreshToken']), refresh);
router.post('/logout', logout);
router.get('/me', protect, me);

module.exports = router;
