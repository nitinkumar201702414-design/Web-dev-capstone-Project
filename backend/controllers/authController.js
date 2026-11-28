const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../middleware/asyncHandler');
const { presentUser } = require('../utils/present');
const { hashToken, issueTokens } = require('../utils/tokens');

function authPayload(user, tokens) {
  return {
    user: presentUser(user),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
}

exports.register = asyncHandler(async (req, res, next) => {
  const name = String(req.body.name).trim();
  const email = String(req.body.email).toLowerCase().trim();
  const password = String(req.body.password);

  if (password.length < 6) {
    return next(new AppError('Password must be at least 6 characters', 400));
  }

  const existing = await User.findOne({ email });
  if (existing) return next(new AppError('An account with this email already exists', 409));

  const user = await User.create({ name, email, password, role: 'user' });
  const tokens = await issueTokens(user);
  res.status(201).json({
    success: true,
    message: 'Account created',
    data: authPayload(user, tokens),
  });
});

exports.login = asyncHandler(async (req, res, next) => {
  const email = String(req.body.email).toLowerCase().trim();
  const password = String(req.body.password);
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError('Invalid email or password', 401));
  }
  const tokens = await issueTokens(user);
  res.json({ success: true, message: 'Logged in', data: authPayload(user, tokens) });
});

exports.refresh = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch {
    return next(new AppError('Invalid or expired refresh token', 401));
  }

  const tokenHash = hashToken(refreshToken);
  const removed = await User.updateOne(
    { _id: decoded.id, 'refreshTokens.tokenHash': tokenHash },
    { $pull: { refreshTokens: { tokenHash } } }
  );

  if (removed.modifiedCount === 0) {
    await User.updateOne({ _id: decoded.id }, { $set: { refreshTokens: [] } });
    return next(new AppError('Refresh token reuse detected. Please log in again.', 401));
  }

  const user = await User.findById(decoded.id);
  if (!user) return next(new AppError('User no longer exists', 401));

  const tokens = await issueTokens(user);
  res.json({ success: true, data: authPayload(user, tokens) });
});

exports.logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body || {};
  if (refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      await User.updateOne(
        { _id: decoded.id },
        { $pull: { refreshTokens: { tokenHash: hashToken(refreshToken) } } }
      );
    } catch {
      // An already invalid token still counts as logged out on the client.
    }
  }
  res.json({ success: true, message: 'Logged out' });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: presentUser(req.user) } });
});
