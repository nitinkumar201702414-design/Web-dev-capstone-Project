const Transaction = require('../models/Transaction');
const { presentTransaction } = require('../utils/present');
const asyncHandler = require('../middleware/asyncHandler');
const { currentMonth, assertMonth, monthRange } = require('../utils/dates');
const { totalsByType, categoryTotals, cashflow, budgetReport, round2 } = require('../utils/reports');

exports.overview = asyncHandler(async (req, res) => {
  const month = assertMonth(req.query.month || currentMonth());
  const { start, end } = monthRange(month);
  const [totals, expenseCategories, incomeCategories, trend, budgets, recent] = await Promise.all([
    totalsByType(req.user._id, start, end),
    categoryTotals(req.user._id, { start, end, type: 'expense' }),
    categoryTotals(req.user._id, { start, end, type: 'income' }),
    cashflow(req.user._id, month, 6),
    budgetReport(req.user._id, month),
    Transaction.find({ user: req.user._id }).sort({ date: -1, createdAt: -1 }).limit(5),
  ]);

  const balance = round2(totals.income - totals.expense);
  const savingsRate = totals.income > 0 ? round2((balance / totals.income) * 100) : null;

  res.json({
    success: true,
    data: {
      month,
      ...totals,
      balance,
      savingsRate,
      expenseCategories,
      incomeCategories,
      trend,
      budgets: budgets.budgets,
      unbudgeted: budgets.unbudgeted,
      recent: recent.map(presentTransaction),
    },
  });
});

exports.monthly = asyncHandler(async (req, res) => {
  const month = assertMonth(req.query.month || currentMonth());
  const count = Math.min(12, Math.max(1, parseInt(req.query.months, 10) || 6));
  const trend = await cashflow(req.user._id, month, count);
  res.json({ success: true, data: trend });
});

exports.categories = asyncHandler(async (req, res) => {
  const month = assertMonth(req.query.month || currentMonth());
  const { start, end } = monthRange(month);
  const type = req.query.type === 'income' ? 'income' : 'expense';
  const categories = await categoryTotals(req.user._id, { start, end, type });
  res.json({ success: true, data: { month, type, categories } });
});
