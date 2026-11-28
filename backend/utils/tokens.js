const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function refreshExpiryDate() {
  const raw = process.env.JWT_REFRESH_EXPIRES || '7d';
  const match = /^(\d+)([dh])$/.exec(raw);
  let ms = 7 * 24 * 60 * 60 * 1000;
  if (match) {
    ms = Number(match[1]) * (match[2] === 'h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000);
  }
  return new Date(Date.now() + ms);
}

function signAccessToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { id: user._id.toString() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d' }
  );
}

async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const tokenHash = hashToken(refreshToken);

  await User.updateOne(
    { _id: user._id },
    { $pull: { refreshTokens: { expiresAt: { $lte: new Date() } } } }
  );
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        refreshTokens: {
          $each: [{ tokenHash, expiresAt: refreshExpiryDate() }],
          $slice: -5,
        },
      },
    }
  );

  return { accessToken, refreshToken };
}

module.exports = {
  hashToken,
  signAccessToken,
  signRefreshToken,
  issueTokens,
};
