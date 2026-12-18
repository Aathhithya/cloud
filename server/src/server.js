const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');
const healthCheckWorker = require('./jobs/healthCheckWorker');

let httpServer = null;
let isShuttingDown = false;

async function startServer() {
  await connectDB();

  if (process.env.NODE_ENV !== 'test') {
    healthCheckWorker.start();
  }

  httpServer = app.listen(env.PORT, () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[OpsPulse] Server listening on port ${env.PORT} (${env.NODE_ENV})`);
    }
  });

  return httpServer;
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[OpsPulse] Received ${signal}, shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('[OpsPulse] Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    if (typeof healthCheckWorker.stop === 'function') {
      healthCheckWorker.stop();
    }

    if (httpServer) {
      await new Promise((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()));
      });
    }

    await disconnectDB();
    clearTimeout(forceTimer);
    process.exit(0);
  } catch (err) {
    console.error('[OpsPulse] Error during shutdown:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    console.error('[OpsPulse] Unhandled Rejection:', reason);
  });

  startServer().catch((err) => {
    console.error('[OpsPulse] Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = {
  startServer,
  shutdown,
};
