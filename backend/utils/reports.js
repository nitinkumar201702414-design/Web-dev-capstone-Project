const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { monthRange, lastMonths, monthLabel } = require('./dates');

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function asId(userId) {
  if (userId instanceof mongoose.Types.ObjectId) return userId;
  return new mongoose.Types.ObjectId(String(userId));
}

async function totalsByType(userId, start, end) {
  const rows = await Transaction.aggregate([
    { $match: { user: asId(userId), date: { $gte: start, $lte: end } } },
    { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const income = rows.find((row) => row._id === 'income');
  const expense = rows.find((row) => row._id === 'expense');
  return {
    income: round2(income?.total || 0),
    expense: round2(expense?.total || 0),
    incomeCount: income?.count || 0,
    expenseCount: expense?.count || 0,
  };
}

async function categoryTotals(userId, { start, end, type }) {
  const match = { user: asId(userId), date: { $gte: start, $lte: end } };
  if (type) match.type = type;
  const rows = await Transaction.aggregate([
    { $match: match },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  const grand = rows.reduce((sum, row) => sum + row.total, 0);
  return rows.map((row) => ({
    category: row._id,
    total: round2(row.total),
    count: row.count,
    share: grand > 0 ? round2((row.total / grand) * 100) : 0,
  }));
}

async function cashflow(userId, endMonth, count = 6) {
  const months = lastMonths(count, endMonth);
  const { start } = monthRange(months[0]);
  const { end } = monthRange(months[months.length - 1]);
  const rows = await Transaction.aggregate([
    { $match: { user: asId(userId), date: { $gte: start, $lte: end } } },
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
  ]);

  return months.map((month) => {
    const [year, monthNumber] = month.split('-').map(Number);
    const income = rows.find(
      (row) => row._id.year === year && row._id.month === monthNumber && row._id.type === 'income'
    );
    const expense = rows.find(
      (row) => row._id.year === year && row._id.month === monthNumber && row._id.type === 'expense'
    );
    const incomeTotal = round2(income?.total || 0);
    const expenseTotal = round2(expense?.total || 0);
    return {
      month,
      label: monthLabel(month),
      income: incomeTotal,
      expense: expenseTotal,
      balance: round2(incomeTotal - expenseTotal),
    };
  });
}

async function budgetReport(userId, month) {
  const uid = asId(userId);
  const { start, end } = monthRange(month);

  // Budgets joined to that month's expenses for the same user and category.
  const budgetRows = await Budget.aggregate([
    { $match: { user: uid, month } },
    {
      $lookup: {
        from: 'transactions',
        let: { category: '$category', uid: '$user' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$user', '$$uid'] },
                  { $eq: ['$category', '$$category'] },
                  { $eq: ['$type', 'expense'] },
                  { $gte: ['$date', start] },
                  { $lte: ['$date', end] },
                ],
              },
            },
          },
          { $group: { _id: null, spent: { $sum: '$amount' }, count: { $sum: 1 } } },
        ],
        as: 'spending',
      },
    },
    {
      $project: {
        category: 1,
        month: 1,
        limit: 1,
        spent: { $ifNull: [{ $arrayElemAt: ['$spending.spent', 0] }, 0] },
        count: { $ifNull: [{ $arrayElemAt: ['$spending.count', 0] }, 0] },
      },
    },
    { $sort: { category: 1 } },
  ]);

  const spentRows = await Transaction.aggregate([
    { $match: { user: uid, type: 'expense', date: { $gte: start, $lte: end } } },
    { $group: { _id: '$category', spent: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { spent: -1 } },
  ]);

  const budgets = budgetRows.map((row) => {
    const spent = round2(row.spent);
    const limit = round2(row.limit);
    const percent = limit > 0 ? round2((spent / limit) * 100) : 0;
    return {
      id: row._id,
      category: row.category,
      month: row.month,
      limit,
      spent,
      count: row.count,
      remaining: round2(limit - spent),
      percent,
      overBudget: spent > limit,
      nearLimit: spent <= limit && percent >= 80,
    };
  }).sort((a, b) => Number(b.overBudget) - Number(a.overBudget) || b.percent - a.percent);

  const budgeted = new Set(budgets.map((row) => row.category));
  const unbudgeted = spentRows
    .filter((row) => !budgeted.has(row._id))
    .map((row) => ({
      category: row._id,
      spent: round2(row.spent),
      count: row.count,
    }));

  return { month, budgets, unbudgeted };
}

module.exports = {
  round2,
  totalsByType,
  categoryTotals,
  cashflow,
  budgetReport,
};
