# SpendWise — Personal Expense Tracker

A full-stack MERN capstone application where users record income and expenses, set category budgets with over-budget warnings, and view monthly & category summaries rendered with plain CSS charts.

## Tech Stack

- **Backend**: Node.js, Express, Mongoose (MongoDB), `dotenv`, `bcryptjs`, `jsonwebtoken`
- **Frontend**: React 18, `react-router-dom`, Fetch API, Context API, Vite, plain CSS (no chart library)
- **Collections**: `User`, `Transaction`, `Budget`
- **Roles**: `user`, `admin`

## Features

- **Authentication & Sessions**: Registration, login, bcrypt password hashing, short-lived JWT access tokens + rotating refresh tokens with reuse detection, and logout.
- **Income & Expense CRUD**: Add, edit, and delete transactions with type, category, amount, date, and note.
- **Filtering, Search & Pagination**: Filter by type, category, date range (`from` / `to`), note search, sorting, and server-side pagination.
- **MongoDB Aggregation Reports**: Monthly cash-flow trends, category totals with percentage shares, income vs. expense balance, and savings rate.
- **Category Budgets & Warnings**: Set monthly limits per expense category, track progress bars, see near-limit (≥ 80%) and over-budget warnings on Dashboard, Budgets, and when saving transactions.
- **Plain-CSS Charts**: Six-month column chart, category horizontal bar chart, and CSS `conic-gradient` donut chart with zero external chart libraries.
- **Admin Dashboard**: Role-based access control (`admin` role) with platform-wide aggregation totals, user management, role updates, and user deletion.

## Project Structure

```text
├── backend/
│   ├── config/          # MongoDB connection & category definitions
│   ├── controllers/     # Auth, transactions, budgets, reports, admin
│   ├── middleware/      # JWT auth, role guard, validation, error handler
│   ├── models/          # User, Transaction, Budget schemas & indexes
│   ├── routes/          # /api/* Express routers
│   ├── tests/           # Automated Node test suite
│   ├── utils/           # Dates, tokens, aggregation reports, presenters
│   ├── seed.js          # Seeds demo user, admin user, 6 months of data
│   └── server.js        # Express app + production SPA static serving
├── frontend/
│   ├── src/
│   │   ├── components/  # Layout, Charts, Pager, ProtectedRoute, TransactionModal
│   │   ├── context/     # AuthContext (Fetch API + automatic token refresh)
│   │   ├── pages/       # Login, Register, Dashboard, Transactions, Budgets, Admin
│   │   ├── constants.js
│   │   ├── utils.js
│   │   ├── App.jsx
│   │   └── index.css
│   └── vercel.json      # SPA fallback if deploying frontend separately on Vercel
├── postman/             # Postman collection for API testing
├── render.yaml          # One-click Render deployment blueprint
└── package.json         # Root scripts for install, dev, build, seed, start, test
```

## Local Setup

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```

2. **Configure backend environment** (`backend/.env`):
   Copy `backend/.env.example` to `backend/.env` and update `MONGO_URI` and JWT secrets if needed.

3. **Seed sample data** (requires MongoDB running locally or Atlas URI):
   ```bash
   npm run seed
   ```
   Seeded accounts:
   - **Demo User**: `demo@spendwise.local` / `Demo@12345`
   - **Admin**: `admin@spendwise.local` / `Admin@12345`

4. **Run in development** (API on `:5000`, Vite frontend on `:5173`):
   ```bash
   npm run dev
   ```

5. **Run tests & production build**:
   ```bash
   npm test
   npm run build
   ```

## API Endpoints

- `GET /api/health` — API & database status
- `GET /api/categories` — Income & expense categories
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/transactions`, `POST /api/transactions`, `GET /api/transactions/:id`, `PUT /api/transactions/:id`, `DELETE /api/transactions/:id`
- `GET /api/budgets`, `GET /api/budgets/status`, `POST /api/budgets`, `PUT /api/budgets/:id`, `DELETE /api/budgets/:id`
- `GET /api/reports/overview`, `GET /api/reports/monthly`, `GET /api/reports/categories`
- `GET /api/admin/stats`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `DELETE /api/admin/users/:id`

## Deployment Guide

### Option 1: Single-Service Deploy on Render (Recommended — Easiest)

Express is configured to automatically serve the built `frontend/dist` bundle in production!

1. Create a free MongoDB database on **MongoDB Atlas** and copy your connection string (`mongodb+srv://...`).
2. Push this repository to GitHub.
3. On **Render**, click **New → Blueprint** (uses `render.yaml`) or **New → Web Service**:
   - **Build Command**: `npm run build:all`
   - **Start Command**: `npm start`
   - **Environment Variables**:
     - `NODE_ENV=production`
     - `MONGO_URI=<your-mongodb-atlas-uri>`
     - `JWT_ACCESS_SECRET=<long-random-secret>`
     - `JWT_REFRESH_SECRET=<different-long-random-secret>`
     - `CLIENT_URL=https://<your-app>.onrender.com`
4. Optional: run `npm run seed` once against your Atlas URI (or via Render Shell) to populate demo/admin accounts.

### Option 2: Split Deploy (Vercel Frontend + Render Backend)

1. Deploy `backend/` to Render/Railway with `SERVE_CLIENT=false` and `CLIENT_URL=https://<your-vercel-app>.vercel.app`.
2. Deploy `frontend/` to Vercel (uses `frontend/vercel.json` for SPA routing) with environment variable:
   - `VITE_API_URL=https://<your-render-api>.onrender.com/api`
