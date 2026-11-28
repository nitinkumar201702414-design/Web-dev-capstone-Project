const mongoose = require('mongoose');

let cachedPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGO_URI) {
    throw new Error('Missing environment variable: MONGO_URI');
  }

  if (!cachedPromise) {
    mongoose.set('strictQuery', true);
    cachedPromise = (async () => {
      await mongoose.connect(process.env.MONGO_URI);
      console.log('MongoDB connected');

      // Ensure declared indexes (including the unique budget index) exist.
      const User = require('../models/User');
      const Transaction = require('../models/Transaction');
      const Budget = require('../models/Budget');
      await Promise.all([User.syncIndexes(), Transaction.syncIndexes(), Budget.syncIndexes()]);
      return mongoose.connection;
    })().catch((err) => {
      cachedPromise = null;
      throw err;
    });
  }

  return cachedPromise;
}

module.exports = connectDB;
