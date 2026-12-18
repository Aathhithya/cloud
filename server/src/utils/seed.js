const bcrypt = require('bcryptjs');
require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Monitor = require('../models/Monitor');
const CheckLog = require('../models/CheckLog');
const Incident = require('../models/Incident');

const DEMO_EMAIL = 'demo@opspulse.dev';
const DEMO_PASSWORD = 'DemoPass@123';
const DEMO_NAME = 'Demo Operator';

async function seedDatabase() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const demoUser = await User.findOneAndUpdate(
    { email: DEMO_EMAIL },
    {
      $set: {
        name: DEMO_NAME,
        email: DEMO_EMAIL,
        passwordHash,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await Promise.all([
    CheckLog.deleteMany({ ownerId: demoUser._id }),
    Incident.deleteMany({ ownerId: demoUser._id }),
    Monitor.deleteMany({ ownerId: demoUser._id }),
  ]);

  const now = new Date();
  const STEP_MS = 48 * 60 * 1000;

  const [m1, m2, m3, m4, m5] = await Monitor.insertMany([
    {
      ownerId: demoUser._id,
      name: 'Core Auth API',
      url: 'https://api.github.com/zen',
      method: 'GET',
      intervalSeconds: 60,
      timeoutMs: 5000,
      expectedStatus: 200,
      degradedThresholdMs: 1500,
      status: 'UP',
      isActive: true,
      lastCheckedAt: now,
      lastLatencyMs: 118,
      lastStatusCode: 200,
    },
    {
      ownerId: demoUser._id,
      name: 'Public Posts Catalog',
      url: 'https://jsonplaceholder.typicode.com/posts/1',
      method: 'GET',
      intervalSeconds: 60,
      timeoutMs: 5000,
      expectedStatus: 200,
      degradedThresholdMs: 1500,
      status: 'UP',
      isActive: true,
      lastCheckedAt: now,
      lastLatencyMs: 94,
      lastStatusCode: 200,
    },
    {
      ownerId: demoUser._id,
      name: 'Edge Status Probe',
      url: 'https://httpbin.org/status/200',
      method: 'HEAD',
      intervalSeconds: 300,
      timeoutMs: 5000,
      expectedStatus: 200,
      degradedThresholdMs: 1500,
      status: 'UP',
      isActive: true,
      lastCheckedAt: now,
      lastLatencyMs: 162,
      lastStatusCode: 200,
    },
    {
      ownerId: demoUser._id,
      name: 'Analytics Pipeline Webhook',
      url: 'https://httpbin.org/delay/2',
      method: 'GET',
      intervalSeconds: 60,
      timeoutMs: 8000,
      expectedStatus: 200,
      degradedThresholdMs: 1200,
      status: 'DEGRADED',
      isActive: true,
      lastCheckedAt: now,
      lastLatencyMs: 1845,
      lastStatusCode: 200,
    },
    {
      ownerId: demoUser._id,
      name: 'Payment Gateway Callback',
      url: 'https://httpbin.org/status/503',
      method: 'GET',
      intervalSeconds: 30,
      timeoutMs: 5000,
      expectedStatus: 200,
      degradedThresholdMs: 1500,
      status: 'DOWN',
      isActive: true,
      lastCheckedAt: now,
      lastLatencyMs: 312,
      lastStatusCode: 503,
    },
  ]);

  const logs = [];

  for (let i = 0; i < 30; i += 1) {
    const checkedAt = new Date(now.getTime() - (29 - i) * STEP_MS);

    // M1: 30 UP logs
    logs.push({
      monitorId: m1._id,
      ownerId: demoUser._id,
      status: 'UP',
      statusCode: 200,
      latencyMs: i === 29 ? 118 : 98 + ((i * 11) % 45),
      errorMessage: null,
      checkedAt,
    });

    // M2: i=6,7 DOWN (502), rest UP
    if (i === 6 || i === 7) {
      logs.push({
        monitorId: m2._id,
        ownerId: demoUser._id,
        status: 'DOWN',
        statusCode: 502,
        latencyMs: 280,
        errorMessage: 'Unexpected status code 502 (expected 200)',
        checkedAt,
      });
    } else {
      logs.push({
        monitorId: m2._id,
        ownerId: demoUser._id,
        status: 'UP',
        statusCode: 200,
        latencyMs: i === 29 ? 94 : 80 + ((i * 7) % 35),
        errorMessage: null,
        checkedAt,
      });
    }

    // M3: 30 UP logs
    logs.push({
      monitorId: m3._id,
      ownerId: demoUser._id,
      status: 'UP',
      statusCode: 200,
      latencyMs: i === 29 ? 162 : 135 + ((i * 13) % 55),
      errorMessage: null,
      checkedAt,
    });

    // M4: i=0..23 UP, i=24..29 DEGRADED
    if (i >= 24) {
      logs.push({
        monitorId: m4._id,
        ownerId: demoUser._id,
        status: 'DEGRADED',
        statusCode: 200,
        latencyMs: 1620 + (i - 24) * 45,
        errorMessage: null,
        checkedAt,
      });
    } else {
      logs.push({
        monitorId: m4._id,
        ownerId: demoUser._id,
        status: 'UP',
        statusCode: 200,
        latencyMs: 880 + ((i * 37) % 260),
        errorMessage: null,
        checkedAt,
      });
    }

    // M5: i=0..26 UP, i=27..29 DOWN (503)
    if (i >= 27) {
      logs.push({
        monitorId: m5._id,
        ownerId: demoUser._id,
        status: 'DOWN',
        statusCode: 503,
        latencyMs: 300 + (i - 27) * 6,
        errorMessage: 'Unexpected status code 503 (expected 200)',
        checkedAt,
      });
    } else {
      logs.push({
        monitorId: m5._id,
        ownerId: demoUser._id,
        status: 'UP',
        statusCode: 200,
        latencyMs: 190 + ((i * 17) % 70),
        errorMessage: null,
        checkedAt,
      });
    }
  }

  await CheckLog.insertMany(logs);

  const m2Start = new Date(now.getTime() - 23 * STEP_MS);
  const m2End = new Date(now.getTime() - 21 * STEP_MS);
  const m2DurationSeconds = Math.round((m2End.getTime() - m2Start.getTime()) / 1000);

  const incidents = await Incident.insertMany([
    {
      monitorId: m5._id,
      ownerId: demoUser._id,
      status: 'OPEN',
      severity: 'CRITICAL',
      errorSummary: 'Unexpected status code 503 (expected 200)',
      failureCount: 3,
      startedAt: new Date(now.getTime() - 2 * STEP_MS),
      resolvedAt: null,
      durationSeconds: null,
      runbookNotes: '',
    },
    {
      monitorId: m2._id,
      ownerId: demoUser._id,
      status: 'RESOLVED',
      severity: 'HIGH',
      errorSummary: 'Unexpected status code 502 (expected 200)',
      failureCount: 2,
      startedAt: m2Start,
      resolvedAt: m2End,
      durationSeconds: m2DurationSeconds,
      runbookNotes:
        '1. Confirmed upstream 502 Bad Gateway on edge proxy.\n' +
        '2. Recycled stale keep-alive pool and purged edge cache.\n' +
        '3. Verified HTTP 200 recovery across consecutive probes.',
    },
  ]);

  return {
    user: demoUser,
    monitorsCount: 5,
    checkLogsCount: logs.length,
    incidentsCount: incidents.length,
  };
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const summary = await seedDatabase();
      console.log(
        `[OpsPulse Seed] Seeded ${summary.user.email}: ${summary.monitorsCount} monitors, ${summary.checkLogsCount} checkLogs, ${summary.incidentsCount} incidents`
      );
      process.exitCode = 0;
    } catch (err) {
      console.error('[OpsPulse Seed] Failed:', err);
      process.exitCode = 1;
    } finally {
      await disconnectDB();
    }
  })();
}

module.exports = {
  seedDatabase,
  DEMO_EMAIL,
  DEMO_PASSWORD,
};
