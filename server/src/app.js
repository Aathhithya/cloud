const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const { apiLimiter } = require('./middlewares/rateLimiter');
const errorHandler = require('./middlewares/errorHandler');
const routes = require('./routes');

const app = express();

function buildAllowedOrigins() {
  const raw = process.env.CLIENT_URL || env.CLIENT_URL || 'http://localhost:5173';
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const set = new Set(origins);
  if (set.has('http://localhost:5173')) {
    set.add('http://127.0.0.1:5173');
  }
  if (set.has('http://127.0.0.1:5173')) {
    set.add('http://localhost:5173');
  }
  return set;
}

const allowedOrigins = buildAllowedOrigins();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has('*') || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

app.use('/api', apiLimiter);
app.use('/api', routes);

app.use(errorHandler.notFoundHandler);
app.use(errorHandler);

module.exports = app;
