require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function validateEnv() {
  const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
  required.forEach((key) => {
    if (!process.env[key]) {
      console.error(`Missing environment variable: ${key}`);
      process.exit(1);
    }
  });
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowed = (process.env.CLIENT_URL || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        const isVercelOrigin =
          Boolean(process.env.VERCEL) && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized);
        if (allowed.includes('*') || allowed.includes(normalized) || isVercelOrigin) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      console.log(`${req.method} ${req.originalUrl}`);
      next();
    });
  }

  app.get('/api/health', async (req, res) => {
    if (process.env.NODE_ENV !== 'test' && process.env.MONGO_URI && mongoose.connection.readyState !== 1) {
      try {
        await connectDB();
      } catch (err) {
        console.error('Health check DB connection failed:', err.message);
      }
    }
    res.json({
      success: true,
      message: 'SpendWise API is running',
      db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', async (req, res, next) => {
    if (process.env.NODE_ENV === 'test' || req.path === '/categories') {
      return next();
    }
    try {
      await connectDB();
      return next();
    } catch (err) {
      return next(err);
    }
  });

  app.use('/api', routes);
  app.use('/api', notFound);

  const distDir = path.resolve(__dirname, '../frontend/dist');
  const distIndex = path.join(distDir, 'index.html');
  if (process.env.SERVE_CLIENT !== 'false' && fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      res.sendFile(distIndex);
    });
  } else {
    app.use(notFound);
  }

  app.use(errorHandler);
  return app;
}

const app = createApp();

if (require.main === module) {
  validateEnv();
  const port = process.env.PORT || 5000;

  connectDB()
    .then(() => {
      app.listen(port, () => console.log(`SpendWise API listening on port ${port}`));
    })
    .catch((error) => {
      console.error('Failed to start server:', error.message);
      process.exit(1);
    });
}

app.createApp = createApp;
module.exports = app;
