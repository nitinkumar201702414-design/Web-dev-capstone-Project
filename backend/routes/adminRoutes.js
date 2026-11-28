const express = require('express');
const { stats, users, updateRole, removeUser } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));
router.get('/stats', stats);
router.get('/users', users);
router.patch('/users/:id/role', updateRole);
router.delete('/users/:id', removeUser);

module.exports = router;
