const path = require('path');
const dotenv = require('dotenv');

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/opspulse';

let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  if (NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  JWT_SECRET = 'opspulse-dev-jwt-secret-change-in-production';
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

module.exports = {
  NODE_ENV,
  PORT,
  MONGO_URI,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  CLIENT_URL,
  isProduction: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  get ALLOW_LOCAL_TARGETS() {
    return process.env.ALLOW_LOCAL_TARGETS === 'true';
  },
};
