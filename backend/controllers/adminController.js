const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const AppError = require('../utils/AppError');
const asyncHandler = require('../middleware/asyncHandler');
const { presentUser, presentTransaction } = require('../utils/present');
const { round2 } = require('../utils/reports');

exports.stats = asyncHandler(async (req, res) => {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [roles, totals, monthly, topCategories, recent] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Transaction.aggregate([
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: { date: { $gte: start } } },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Transaction.aggregate([
      { $match: { type: 'expense' } },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 8 },
    ]),
    Transaction.find().sort({ createdAt: -1 }).limit(6).populate('user', 'name email'),
  ]);

  const income = totals.find((row) => row._id === 'income');
  const expense = totals.find((row) => row._id === 'expense');
  const monthMap = new Map();
  monthly.forEach((row) => {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, '0')}`;
    if (!monthMap.has(key)) monthMap.set(key, { month: key, income: 0, expense: 0 });
    monthMap.get(key)[row._id.type] = round2(row.total);
  });

  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  res.json({
    success: true,
    data: {
      users: {
        total: roles.reduce((sum, row) => sum + row.count, 0),
        byRole: roles.map((row) => ({ role: row._id, count: row.count })),
      },
      transactions: (income?.count || 0) + (expense?.count || 0),
      income: round2(income?.total || 0),
      expense: round2(expense?.total || 0),
      trend: [...monthMap.values()].map((row) => ({
        ...row,
        label: `${names[Number(row.month.slice(5)) - 1]} ${row.month.slice(2, 4)}`,
      })),
      topCategories: topCategories.map((row) => ({
        category: row._id,
        total: round2(row.total),
        count: row.count,
      })),
      recent: recent.map(presentTransaction),
    },
  });
});

exports.users = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const [users, total] = await Promise.all([
    User.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(),
  ]);
  res.json({
    success: true,
    data: users.map(presentUser),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

exports.updateRole = asyncHandler(async (req, res, next) => {
  const { role } = req.body;
  if (!['user', 'admin'].includes(role)) {
    return next(new AppError('Role must be user or admin', 400));
  }
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found', 404));
  if (user._id.equals(req.user._id) && role !== 'admin') {
    return next(new AppError('You cannot remove your own admin access', 400));
  }
  user.role = role;
  await user.save();
  res.json({ success: true, message: 'Role updated', data: presentUser(user) });
});

exports.removeUser = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found', 404));
  if (user._id.equals(req.user._id)) {
    return next(new AppError('You cannot delete your own account', 400));
  }
  await Promise.all([
    Transaction.deleteMany({ user: user._id }),
    Budget.deleteMany({ user: user._id }),
    user.deleteOne(),
  ]);
  res.json({ success: true, message: 'User and their records were deleted' });
});
