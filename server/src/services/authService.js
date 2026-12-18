const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;

function signToken(user) {
  const secret = process.env.JWT_SECRET || env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
    },
    secret,
    { expiresIn }
  );
}

function sanitizeUser(userDoc) {
  const obj = typeof userDoc.toJSON === 'function' ? userDoc.toJSON() : { ...userDoc };
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
}

async function register({ name = '', email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError(
      'An account with this email already exists',
      409,
      'CONFLICT',
      { field: 'email' }
    );
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({
    name: typeof name === 'string' ? name.trim() : '',
    email: normalizedEmail,
    passwordHash,
  });

  const token = signToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
}

async function login({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'UNAUTHORIZED');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401, 'UNAUTHORIZED');
  }

  const token = signToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
}

async function getProfile(userId) {
  const user = await User.findById(userId).select('-passwordHash');
  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }
  return sanitizeUser(user);
}

module.exports = {
  register,
  login,
  getProfile,
  signToken,
};
