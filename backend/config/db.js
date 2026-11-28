const mongoose = require('mongoose');

async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');

  // Ensure declared indexes (including the unique budget index) exist.
  const User = require('../models/User');
  const Transaction = require('../models/Transaction');
  const Budget = require('../models/Budget');
  await Promise.all([User.syncIndexes(), Transaction.syncIndexes(), Budget.syncIndexes()]);
}

module.exports = connectDB;
