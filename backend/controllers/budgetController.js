const Budget = require('../models/Budget');
const AppError = require('../utils/AppError');
const asyncHandler = require('../middleware/asyncHandler');
const { currentMonth, assertMonth } = require('../utils/dates');
const { budgetReport } = require('../utils/reports');
const { EXPENSE_CATEGORIES } = require('../config/categories');

exports.list = asyncHandler(async (req, res) => {
  const month = assertMonth(req.query.month || currentMonth());
  const budgets = await Budget.find({ user: req.user._id, month }).sort({ category: 1 });
  res.json({
    success: true,
    data: budgets.map((budget) => ({
      id: budget._id,
      category: budget.category,
      month: budget.month,
      limit: budget.limit,
    })),
  });
});

exports.status = asyncHandler(async (req, res) => {
  const month = assertMonth(req.query.month || currentMonth());
  const report = await budgetReport(req.user._id, month);
  res.json({ success: true, data: report });
});

exports.create = asyncHandler(async (req, res, next) => {
  const month = assertMonth(req.body.month || currentMonth());
  const category = req.body.category;
  const limit = Number(req.body.limit);
  if (!EXPENSE_CATEGORIES.includes(category)) {
    return next(new AppError(`Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}`, 400));
  }
  if (!Number.isFinite(limit) || limit < 1) {
    return next(new AppError('Budget limit must be at least 1', 400));
  }

  const existing = await Budget.findOne({ user: req.user._id, category, month });
  if (existing) {
    return next(new AppError(`A ${category} budget for ${month} already exists`, 409));
  }

  const budget = await Budget.create({
    user: req.user._id,
    category,
    month,
    limit,
  });
  res.status(201).json({
    success: true,
    message: 'Budget saved',
    data: { id: budget._id, category: budget.category, month: budget.month, limit: budget.limit },
  });
});

exports.update = asyncHandler(async (req, res, next) => {
  const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
  if (!budget) return next(new AppError('Budget not found', 404));
  const limit = Number(req.body.limit);
  if (!Number.isFinite(limit) || limit < 1) {
    return next(new AppError('Budget limit must be at least 1', 400));
  }
  budget.limit = limit;
  await budget.save();
  res.json({
    success: true,
    message: 'Budget updated',
    data: { id: budget._id, category: budget.category, month: budget.month, limit: budget.limit },
  });
});

exports.remove = asyncHandler(async (req, res, next) => {
  const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!budget) return next(new AppError('Budget not found', 404));
  res.json({ success: true, message: 'Budget deleted' });
});
