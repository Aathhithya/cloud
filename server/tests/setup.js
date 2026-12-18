process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'opspulse-test-jwt-secret';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';
process.env.ALLOW_LOCAL_TARGETS = 'false';

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Monitor = require('../src/models/Monitor');
const CheckLog = require('../src/models/CheckLog');
const Incident = require('../src/models/Incident');

jest.setTimeout(120000);

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGO_URI = uri;
  await connectDB(uri);
  await Promise.all([
    User.init(),
    Monitor.init(),
    CheckLog.init(),
    Incident.init(),
  ]);
}, 120000);

afterEach(async () => {
  process.env.ALLOW_LOCAL_TARGETS = 'false';
  const collections = mongoose.connection.collections;
  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany({}))
  );
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
