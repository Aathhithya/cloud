const { ZodError } = require('zod');

function errorHandler(err, req, res, _next) {
  // 1. Malformed JSON body from express.json()
  if (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400) && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON payload',
        details: null,
      },
    });
  }

  // 2. Operational AppError (or error with explicit code + statusCode)
  if (err.isOperational || (typeof err.statusCode === 'number' && err.code && err.code !== 11000)) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details ?? null,
      },
    });
  }

  // 3. Direct ZodError (if .parse() used outside validateRequest)
  if (err instanceof ZodError || err.name === 'ZodError') {
    const issues = err.issues || [];
    const details = issues.map((issue) => ({
      path: issue.path && issue.path.length > 0 ? issue.path.join('.') : 'body',
      message: issue.message,
      code: issue.code,
    }));
    const unsafeIssue = issues.find((i) => i.params && i.params.errorCode === 'UNSAFE_URL');
    const isOnlyUnsafeUrl =
      Boolean(unsafeIssue) && issues.every((i) => i.params && i.params.errorCode === 'UNSAFE_URL');

    return res.status(400).json({
      success: false,
      error: {
        code: isOnlyUnsafeUrl ? 'UNSAFE_URL' : 'VALIDATION_ERROR',
        message: isOnlyUnsafeUrl ? unsafeIssue.message : details[0]?.message || 'Validation failed',
        details,
      },
    });
  }

  // 4. Mongoose ValidationError
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: details[0]?.message || 'Validation failed',
        details,
      },
    });
  }

  // 5. Mongoose CastError (invalid ObjectId, etc.)
  if (err.name === 'CastError') {
    const path = err.path || 'id';
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: `Invalid ${path} format`,
        details: [{ path, message: err.message }],
      },
    });
  }

  // 6. MongoDB Duplicate Key Error (11000)
  const mongoCode = err.code ?? err.cause?.code;
  if (mongoCode === 11000) {
    const keySource = err.keyPattern || err.keyValue || err.cause?.keyPattern || {};
    const field = Object.keys(keySource)[0] || 'resource';
    const message =
      field === 'email'
        ? 'An account with this email already exists'
        : `Duplicate value for ${field}`;

    return res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message,
        details: { field },
      },
    });
  }

  // 7. JWT Errors
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token has expired',
        details: null,
      },
    });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid authentication token',
        details: null,
      },
    });
  }

  // 8. Fallback 500 Internal Error
  if (process.env.NODE_ENV !== 'test') {
    console.error('[ErrorHandler]', err);
  }

  const isProd = process.env.NODE_ENV === 'production';
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: isProd ? 'An unexpected internal error occurred' : err.message || 'Internal server error',
      details: null,
    },
  });
}

function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
      details: null,
    },
  });
}

errorHandler.notFoundHandler = notFoundHandler;

module.exports = errorHandler;
