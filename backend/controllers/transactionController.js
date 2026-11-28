const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const AppError = require('../utils/AppError');
const asyncHandler = require('../middleware/asyncHandler');
const { presentTransaction } = require('../utils/present');
const { parseDateInput, monthRange } = require('../utils/dates');
const { round2 } = require('../utils/reports');
const { INCOME_CATEGORIES, EXPENSE_CATEGORIES, ALL_CATEGORIES } = require('../config/categories');

const SORTS = {
  date_desc: { date: -1, createdAt: -1 },
  date_asc: { date: 1, createdAt: 1 },
  amount_desc: { amount: -1 },
  amount_asc: { amount: 1 },
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pageParams(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 8));
  return { page, limit, skip: (page - 1) * limit };
}

function buildFilter(userId, query) {
  const filter = { user: userId };
  if (query.type) {
    if (!['income', 'expense'].includes(query.type)) {
      throw new AppError('Type must be income or expense', 400);
    }
    filter.type = query.type;
  }
  if (query.category) {
    if (!ALL_CATEGORIES.includes(query.category)) {
      throw new AppError('Unknown category', 400);
    }
    filter.category = query.category;
  }
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = parseDateInput(query.from);
    if (query.to) {
      const end = parseDateInput(query.to);
      end.setUTCHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }
  if (query.search) {
    const search = String(query.search).trim();
    if (search.length > 80) throw new AppError('Search text is too long', 400);
    if (search) filter.note = { $regex: escapeRegex(search), $options: 'i' };
  }
  return filter;
}

exports.list = asyncHandler(async (req, res) => {
  const filter = buildFilter(req.user._id, req.query);
  const { page, limit, skip } = pageParams(req.query);
  const sort = SORTS[req.query.sort] || SORTS.date_desc;
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip(skip).limit(limit),
    Transaction.countDocuments(filter),
  ]);
  res.json({
    success: true,
    data: items.map(presentTransaction),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

exports.getOne = asyncHandler(async (req, res, next) => {
  const tx = await Transaction.findOne({ _id: req.params.id, user: req.user._id });
  if (!tx) return next(new AppError('Transaction not found', 404));
  res.json({ success: true, data: presentTransaction(tx) });
});

function readPayload(body, { partial }) {
  const payload = {};
  if (!partial || body.type !== undefined) payload.type = body.type;
  if (!partial || body.category !== undefined) payload.category = body.category;
  if (!partial || body.amount !== undefined) payload.amount = body.amount;
  if (!partial || body.date !== undefined) payload.date = parseDateInput(body.date);
  if (body.note !== undefined) payload.note = String(body.note).trim();
  return payload;
}

async function checkBudgetWarning(userId, tx) {
  if (tx.type !== 'expense') return null;
  const month = `${tx.date.getUTCFullYear()}-${String(tx.date.getUTCMonth() + 1).padStart(2, '0')}`;
  const budget = await Budget.findOne({ user: userId, category: tx.category, month });
  if (!budget) return null;

  const { start, end } = monthRange(month);
  const [row] = await Transaction.aggregate([
    {
      $match: {
        user: userId,
        type: 'expense',
        category: tx.category,
        date: { $gte: start, $lte: end },
      },
    },
    { $group: { _id: null, spent: { $sum: '$amount' } } },
  ]);

  const spent = round2(row?.spent || 0);
  if (spent > budget.limit) {
    const over = round2(spent - budget.limit);
    return `Over budget: ${tx.category} for ${month} is ₹${over.toLocaleString('en-IN')} over the ₹${budget.limit.toLocaleString('en-IN')} limit.`;
  }
  const percent = budget.limit > 0 ? round2((spent / budget.limit) * 100) : 0;
  if (percent >= 80) {
    return `Near budget limit: ${tx.category} for ${month} has reached ${percent}% of the ₹${budget.limit.toLocaleString('en-IN')} limit.`;
  }
  return null;
}

exports.create = asyncHandler(async (req, res, next) => {
  const { type, category } = req.body;
  const allowed = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!['income', 'expense'].includes(type)) {
    return next(new AppError('Type must be income or expense', 400));
  }
  if (!allowed.includes(category)) {
    return next(new AppError(`Category must be one of: ${allowed.join(', ')}`, 400));
  }
  const tx = await Transaction.create({
    user: req.user._id,
    ...readPayload(req.body, { partial: false }),
    note: req.body.note ? String(req.body.note).trim() : '',
  });
  const warning = await checkBudgetWarning(req.user._id, tx);
  res.status(201).json({
    success: true,
    message: 'Transaction saved',
    data: presentTransaction(tx),
    ...(warning ? { warning } : {}),
  });
});

exports.update = asyncHandler(async (req, res, next) => {
  const tx = await Transaction.findOne({ _id: req.params.id, user: req.user._id });
  if (!tx) return next(new AppError('Transaction not found', 404));

  const nextType = req.body.type !== undefined ? req.body.type : tx.type;
  const nextCategory = req.body.category !== undefined ? req.body.category : tx.category;
  const allowed = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowed.includes(nextCategory)) {
    return next(new AppError(`Category must be one of: ${allowed.join(', ')}`, 400));
  }

  Object.assign(tx, readPayload(req.body, { partial: true }));
  await tx.save();
  const warning = await checkBudgetWarning(req.user._id, tx);
  res.json({
    success: true,
    message: 'Transaction updated',
    data: presentTransaction(tx),
    ...(warning ? { warning } : {}),
  });
});

exports.remove = asyncHandler(async (req, res, next) => {
  const tx = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!tx) return next(new AppError('Transaction not found', 404));
  res.json({ success: true, message: 'Transaction deleted' });
});
