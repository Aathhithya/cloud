const cron = require('node-cron');
const Monitor = require('../models/Monitor');
const pingerService = require('../services/pingerService');

const CRON_JITTER_GRACE_MS = 2000;

let cronTask = null;
let isRunning = false;

async function runCycle() {
  if (isRunning) {
    return { skipped: true, processed: 0, succeeded: 0, failed: 0 };
  }

  isRunning = true;
  try {
    const nowMs = Date.now();
    const candidates = await Monitor.find({
      isActive: true,
      status: { $ne: 'PAUSED' },
      $or: [
        { lastCheckedAt: null },
        {
          lastCheckedAt: {
            $lte: new Date(nowMs - (30 * 1000 - CRON_JITTER_GRACE_MS)),
          },
        },
      ],
    });

    const dueMonitors = candidates.filter((m) => {
      if (!m.lastCheckedAt) return true;
      const elapsedMs = nowMs - new Date(m.lastCheckedAt).getTime();
      const thresholdMs = Math.max(
        0,
        (m.intervalSeconds || 60) * 1000 - CRON_JITTER_GRACE_MS
      );
      return elapsedMs >= thresholdMs;
    });

    if (dueMonitors.length === 0) {
      return { skipped: false, processed: 0, succeeded: 0, failed: 0 };
    }

    const results = await Promise.allSettled(
      dueMonitors.map((monitor) =>
        pingerService.pingMonitor(monitor, { fromWorker: true })
      )
    );

    let succeeded = 0;
    let failed = 0;
    for (const res of results) {
      if (res.status === 'fulfilled') {
        succeeded += 1;
      } else {
        failed += 1;
        if (process.env.NODE_ENV !== 'test') {
          console.error('[HealthCheckWorker] Probe failed:', res.reason);
        }
      }
    }

    return {
      skipped: false,
      processed: dueMonitors.length,
      succeeded,
      failed,
    };
  } finally {
    isRunning = false;
  }
}

function start() {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }

  if (cronTask) {
    return cronTask;
  }

  cronTask = cron.schedule('*/30 * * * * *', () => {
    runCycle().catch((err) => {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[HealthCheckWorker] Cycle error:', err);
      }
    });
  });

  return cronTask;
}

function stop() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
}

function getStatus() {
  return {
    isRunning,
    isScheduled: Boolean(cronTask),
  };
}

module.exports = {
  start,
  stop,
  runCycle,
  getStatus,
};
