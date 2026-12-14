const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const HttpError = require('../HttpError');
const User = require('../models/User');

function validateConfig() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32
      || !/^[1-9]\d{0,3}[smhd]$/.test(process.env.JWT_EXPIRES_IN ?? '1h')) {
    throw new Error('Invalid JWT configuration');
  }
}

function profile({ id, username, email }) {
  return { id, username, email };
}

async function register({ username, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return profile(await User.create({ username, email, passwordHash }));
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'EMAIL_TAKEN', 'Email already registered');
    throw error;
  }
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
  }
  return jwt.sign({}, process.env.JWT_SECRET, {
    algorithm: 'HS256', subject: user.id, expiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
  });
}

async function authenticate(authorization) {
  const token = /^Bearer ([^\s]+)$/i.exec(authorization ?? '')?.[1];
  const unauthorized = new HttpError(401, 'UNAUTHORIZED', 'Authentication required');
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized;
  }
  if (typeof claims.exp !== 'number' || typeof claims.sub !== 'string'
      || !/^[a-f0-9]{24}$/.test(claims.sub)) throw unauthorized;
  const user = await User.findById(claims.sub);
  if (!user) throw unauthorized;
  const expiresAt = claims.exp * 1000;
  if (expiresAt <= Date.now()) throw unauthorized;
  return { user: profile(user), expiresAt };
}

module.exports = { validateConfig, register, login, authenticate };
