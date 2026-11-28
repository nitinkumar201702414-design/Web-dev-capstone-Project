const express = require('express');
const { INCOME_CATEGORIES, EXPENSE_CATEGORIES } = require('../config/categories');
const authRoutes = require('./authRoutes');
const transactionRoutes = require('./transactionRoutes');
const budgetRoutes = require('./budgetRoutes');
const reportRoutes = require('./reportRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/categories', (req, res) => {
  res.json({
    success: true,
    data: { income: INCOME_CATEGORIES, expense: EXPENSE_CATEGORIES },
  });
});

router.use('/auth', authRoutes);
router.use('/transactions', transactionRoutes);
router.use('/budgets', budgetRoutes);
router.use('/reports', reportRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
