const mongoose = require('mongoose');
const { INCOME_CATEGORIES, EXPENSE_CATEGORIES } = require('../config/categories');

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Transaction must belong to a user'],
    },
    type: {
      type: String,
      required: [true, 'Type is required'],
      enum: { values: ['income', 'expense'], message: 'Type must be income or expense' },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [100000000, 'Amount is too large'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [240, 'Note cannot exceed 240 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

transactionSchema.pre('validate', function checkCategory(next) {
  const allowed = this.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (this.category && allowed && !allowed.includes(this.category)) {
    this.invalidate('category', `Category must be one of: ${allowed.join(', ')}`);
  }
  next();
});

// Supports "my transactions, newest first" and date-range filters.
transactionSchema.index({ user: 1, date: -1 });
// Supports category and type filters for one user.
transactionSchema.index({ user: 1, type: 1, category: 1 });
// Supports admin-wide category reports.
transactionSchema.index({ type: 1, category: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
