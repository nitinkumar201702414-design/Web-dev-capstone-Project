const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_value';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_value';
process.env.SERVE_CLIENT = 'false';

const { createApp } = require('../server');
const { assertMonth, parseDateInput, monthRange, lastMonths, monthLabel } = require('../utils/dates');
const { hashToken, signAccessToken, signRefreshToken } = require('../utils/tokens');
const { round2 } = require('../utils/reports');
const { INCOME_CATEGORIES, EXPENSE_CATEGORIES } = require('../config/categories');

function request(server, method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(raw); } catch { /* ignore */ }
          resolve({ status: res.statusCode, json, raw });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('date utilities validate months and leap dates accurately', () => {
  assert.equal(assertMonth('2026-11'), '2026-11');
  assert.throws(() => assertMonth('2026-13'), /YYYY-MM/);
  assert.throws(() => parseDateInput('2025-02-29'), /Invalid date/);
  assert.equal(parseDateInput('2024-02-29').toISOString(), '2024-02-29T12:00:00.000Z');

  const range = monthRange('2026-02');
  assert.equal(range.start.toISOString(), '2026-02-01T00:00:00.000Z');
  assert.equal(range.end.toISOString(), '2026-02-28T23:59:59.999Z');

  assert.deepEqual(lastMonths(3, '2026-02'), ['2025-12', '2026-01', '2026-02']);
  assert.equal(monthLabel('2026-11'), 'Nov 26');
});

test('token and rounding utilities produce expected formats', () => {
  assert.equal(round2(12.345), 12.35);
  assert.equal(hashToken('abc').length, 64);

  const fakeUser = { _id: '507f1f77bcf86cd799439011', role: 'user' };
  const access = signAccessToken(fakeUser);
  const refresh = signRefreshToken(fakeUser);
  assert.equal(access.split('.').length, 3);
  assert.equal(refresh.split('.').length, 3);
});

test('Express API health, categories, auth guard, and validation endpoints', async () => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const health = await request(server, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.success, true);
    assert.equal(health.json.message, 'SpendWise API is running');

    const categories = await request(server, 'GET', '/api/categories');
    assert.equal(categories.status, 200);
    assert.deepEqual(categories.json.data.income, INCOME_CATEGORIES);
    assert.deepEqual(categories.json.data.expense, EXPENSE_CATEGORIES);

    const unauth = await request(server, 'GET', '/api/transactions');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.json.success, false);

    const missingFields = await request(server, 'POST', '/api/auth/login', { email: 'a@b.com' });
    assert.equal(missingFields.status, 400);
    assert.match(missingFields.json.message, /Missing required fields/);

    const missingRoute = await request(server, 'GET', '/api/nonexistent');
    assert.equal(missingRoute.status, 404);
    assert.equal(missingRoute.json.success, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Production mode serves built SPA while keeping /api 404 JSON', async () => {
  const prev = process.env.SERVE_CLIENT;
  process.env.SERVE_CLIENT = 'true';
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const root = await request(server, 'GET', '/');
    assert.equal(root.status, 200);
    assert.match(root.raw, /<title>SpendWise<\/title>/);

    const spaRoute = await request(server, 'GET', '/transactions');
    assert.equal(spaRoute.status, 200);
    assert.match(spaRoute.raw, /<div id="root"><\/div>/);

    const missingApi = await request(server, 'GET', '/api/unknown-endpoint');
    assert.equal(missingApi.status, 404);
    assert.equal(missingApi.json.success, false);
  } finally {
    process.env.SERVE_CLIENT = prev;
    await new Promise((resolve) => server.close(resolve));
  }
});
