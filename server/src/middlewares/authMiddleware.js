const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

async function authMiddleware(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    const secret = process.env.JWT_SECRET || env.JWT_SECRET;
    const decoded = jwt.verify(token, secret);
    const userId = decoded.sub || decoded.userId || decoded.id;

    if (!userId) {
      return next(new AppError('Invalid authentication token payload', 401, 'UNAUTHORIZED'));
    }

    const user = await User.findById(userId).select('-passwordHash');
    if (!user) {
      return next(new AppError('User associated with token no longer exists', 401, 'UNAUTHORIZED'));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authMiddleware;
