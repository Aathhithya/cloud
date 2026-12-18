const rateLimit = require('express-rate-limit');

function rateLimitHandler(_req, res, _next, options) {
  return res.status(options.statusCode || 429).json({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again later.',
      details: null,
    },
  });
}

function createRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000,
    limit: options.limit || 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: rateLimitHandler,
    ...options,
  });
}

const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 600,
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 60,
});

module.exports = {
  apiLimiter,
  authLimiter,
  createRateLimiter,
};
