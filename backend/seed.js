require('dotenv').config();
const connectDB = require('./config/db');
const User = require('./models/User');
const Transaction = require('./models/Transaction');
const Budget = require('./models/Budget');

const DEMO_EMAIL = 'demo@spendwise.local';
const ADMIN_EMAIL = 'admin@spendwise.local';

function makeDate(year, monthIndex, day) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  let safe = Math.min(day, daysInMonth);
  const now = new Date();
  if (year === now.getFullYear() && monthIndex === now.getMonth()) {
    safe = Math.min(safe, now.getDate());
  }
  return new Date(Date.UTC(year, monthIndex, safe, 12, 0, 0));
}

function rupee(min, max) {
  return Math.round(min + Math.random() * (max - min));
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

const NOTES = {
  Food: ['Lunch near campus', 'Groceries', 'Coffee', 'Dinner with friends', 'Mess top-up'],
  Transport: ['Metro card', 'Auto to college', 'Cab home', 'Petrol'],
  Rent: ['Room rent'],
  Utilities: ['Electricity and wifi', 'Mobile recharge', 'Water bill'],
  Shopping: ['Stationery', 'Clothes', 'Household items'],
  Health: ['Medicines', 'Clinic visit'],
  Entertainment: ['Movie night', 'Concert ticket', 'Streaming'],
  Education: ['Course notes', 'Exam fee'],
  Salary: ['Monthly salary'],
  Freelance: ['Weekend project', 'Design gig'],
  Investment: ['Dividend credit'],
  Gift: ['Birthday gift'],
  Other: ['Miscellaneous'],
};

function currentMonthItems(year, monthIndex) {
  return [
    { type: 'income', category: 'Salary', amount: 72000, day: 1, note: 'Monthly salary' },
    { type: 'income', category: 'Freelance', amount: 12500, day: 12, note: 'Weekend project' },
    { type: 'expense', category: 'Rent', amount: 18000, day: 2, note: 'Room rent' },
    { type: 'expense', category: 'Food', amount: 2400, day: 3, note: 'Groceries' },
    { type: 'expense', category: 'Food', amount: 1800, day: 8, note: 'Groceries' },
    { type: 'expense', category: 'Food', amount: 650, day: 10, note: 'Lunch near campus' },
    { type: 'expense', category: 'Food', amount: 900, day: 16, note: 'Dinner with friends' },
    { type: 'expense', category: 'Food', amount: 2200, day: 20, note: 'Monthly mess top-up' },
    { type: 'expense', category: 'Food', amount: 1250, day: 24, note: 'Groceries' },
    { type: 'expense', category: 'Transport', amount: 900, day: 4, note: 'Metro card' },
    { type: 'expense', category: 'Transport', amount: 700, day: 18, note: 'Cab home' },
    { type: 'expense', category: 'Utilities', amount: 2100, day: 5, note: 'Electricity and wifi' },
    { type: 'expense', category: 'Shopping', amount: 3200, day: 11, note: 'Shoes' },
    { type: 'expense', category: 'Shopping', amount: 2600, day: 22, note: 'Stationery and clothes' },
    { type: 'expense', category: 'Entertainment', amount: 700, day: 14, note: 'Movie night' },
    { type: 'expense', category: 'Health', amount: 450, day: 9, note: 'Medicines' },
    { type: 'expense', category: 'Education', amount: 1500, day: 15, note: 'Course notes' },
  ].map((item) => ({
    type: item.type,
    category: item.category,
    amount: item.amount,
    note: item.note,
    date: makeDate(year, monthIndex, item.day),
  }));
}

function pastMonthItems(year, monthIndex, index) {
  const items = [
    { type: 'income', category: 'Salary', amount: 65000 + index * 1000, day: 1, note: 'Monthly salary' },
    { type: 'expense', category: 'Rent', amount: 18000, day: 2, note: 'Room rent' },
  ];
  if (index % 2 === 0) {
    items.push({
      type: 'income',
      category: 'Freelance',
      amount: rupee(8000, 18000),
      day: 18,
      note: pick(NOTES.Freelance),
    });
  }
  const plan = [
    ['Food', 6, 150, 800],
    ['Transport', 4, 80, 500],
    ['Utilities', 1, 800, 2500],
    ['Shopping', 2, 400, 2500],
    ['Entertainment', 2, 200, 900],
    ['Health', 1, 200, 1200],
  ];
  plan.forEach(([category, count, min, max]) => {
    for (let i = 0; i < count; i += 1) {
      items.push({
        type: 'expense',
        category,
        amount: rupee(min, max),
        day: 3 + ((i * 4 + category.length) % 24),
        note: pick(NOTES[category]),
      });
    }
  });
  return items.map((item) => ({
    ...item,
    date: makeDate(year, monthIndex, item.day),
  }));
}

async function seed() {
  await connectDB();

  const existing = await User.find({ email: { $in: [DEMO_EMAIL, ADMIN_EMAIL] } });
  const ids = existing.map((user) => user._id);
  if (ids.length) {
    await Transaction.deleteMany({ user: { $in: ids } });
    await Budget.deleteMany({ user: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
  }

  const demo = await User.create({
    name: 'Demo User',
    email: DEMO_EMAIL,
    password: 'Demo@12345',
    role: 'user',
  });
  await User.create({
    name: 'SpendWise Admin',
    email: ADMIN_EMAIL,
    password: 'Admin@12345',
    role: 'admin',
  });

  const now = new Date();
  const transactions = currentMonthItems(now.getFullYear(), now.getMonth()).map((item) => ({
    ...item,
    user: demo._id,
  }));

  for (let back = 1; back <= 5; back += 1) {
    const cursor = new Date(now.getFullYear(), now.getMonth() - back, 1);
    pastMonthItems(cursor.getFullYear(), cursor.getMonth(), back).forEach((item) => {
      transactions.push({ ...item, user: demo._id });
    });
  }

  await Transaction.insertMany(transactions);

  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  await Budget.insertMany([
    { user: demo._id, category: 'Food', month, limit: 7000 },
    { user: demo._id, category: 'Transport', month, limit: 4000 },
    { user: demo._id, category: 'Rent', month, limit: 18000 },
    { user: demo._id, category: 'Utilities', month, limit: 3000 },
    { user: demo._id, category: 'Shopping', month, limit: 4000 },
    { user: demo._id, category: 'Entertainment', month, limit: 2000 },
    { user: demo._id, category: 'Health', month, limit: 2500 },
  ]);

  console.log('Seed complete');
  console.log('Demo user  : demo@spendwise.local / Demo@12345');
  console.log('Admin      : admin@spendwise.local / Admin@12345');
  console.log(`Transactions: ${transactions.length}`);
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
