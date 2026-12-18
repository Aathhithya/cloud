const axios = require('axios');
const Monitor = require('../models/Monitor');
const CheckLog = require('../models/CheckLog');
const AppError = require('../utils/AppError');
const { validateUrlSafety } = require('../utils/urlSafety');
const incidentService = require('./incidentService');

function classifyProbeResult({
  expectedStatus = 200,
  degradedThresholdMs = 1500,
  statusCode = null,
  latencyMs = 0,
  error = null,
  ssrfReason = null,
  redirectUnsafeReason = null,
}) {
  if (ssrfReason) {
    return {
      status: 'DOWN',
      statusCode: null,
      errorMessage: ssrfReason,
    };
  }

  if (error) {
    return {
      status: 'DOWN',
      statusCode: error.response?.status ?? null,
      errorMessage: error.message || error.code || 'Network request failed',
    };
  }

  if (redirectUnsafeReason) {
    return {
      status: 'DOWN',
      statusCode,
      errorMessage: redirectUnsafeReason,
    };
  }

  if (statusCode !== expectedStatus) {
    return {
      status: 'DOWN',
      statusCode,
      errorMessage: `Expected status ${expectedStatus}, received ${statusCode}`,
    };
  }

  if (latencyMs > degradedThresholdMs) {
    return {
      status: 'DEGRADED',
      statusCode,
      errorMessage: null,
    };
  }

  return {
    status: 'UP',
    statusCode,
    errorMessage: null,
  };
}

async function pingMonitor(monitorOrId, options = {}) {
  let monitor = monitorOrId;
  if (!monitor || typeof monitor !== 'object' || typeof monitor.url !== 'string') {
    monitor = await Monitor.findById(monitorOrId);
  }

  if (!monitor) {
    throw new AppError('Monitor not found', 404, 'NOT_FOUND');
  }

  const safety = validateUrlSafety(monitor.url);
  let latencyMs = 0;
  let classification;

  if (!safety.safe) {
    classification = classifyProbeResult({
      expectedStatus: monitor.expectedStatus ?? 200,
      degradedThresholdMs: monitor.degradedThresholdMs ?? 1500,
      ssrfReason: safety.reason || 'URL blocked by SSRF safety policy',
    });
  } else {
    const startNs = process.hrtime.bigint();
    try {
      const response = await axios.request({
        url: safety.normalizedUrl,
        method: monitor.method || 'GET',
        timeout: monitor.timeoutMs || 5000,
        maxRedirects: 0,
        validateStatus: () => true,
        headers: {
          'User-Agent': 'OpsPulse-HealthCheck/1.0',
        },
      });

      latencyMs = Math.max(
        0,
        Math.round(Number(process.hrtime.bigint() - startNs) / 1e6)
      );

      let redirectUnsafeReason = null;
      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers &&
        response.headers.location
      ) {
        try {
          const redirectTarget = new URL(
            response.headers.location,
            safety.normalizedUrl
          ).toString();
          const redirectSafety = validateUrlSafety(redirectTarget);
          if (!redirectSafety.safe) {
            redirectUnsafeReason =
              redirectSafety.reason || 'Redirect target blocked by SSRF safety policy';
          }
        } catch {
          redirectUnsafeReason = 'Redirect target URL is malformed';
        }
      }

      classification = classifyProbeResult({
        expectedStatus: monitor.expectedStatus ?? 200,
        degradedThresholdMs: monitor.degradedThresholdMs ?? 1500,
        statusCode: response.status,
        latencyMs,
        redirectUnsafeReason,
      });
    } catch (err) {
      latencyMs = Math.max(
        0,
        Math.round(Number(process.hrtime.bigint() - startNs) / 1e6)
      );

      classification = classifyProbeResult({
        expectedStatus: monitor.expectedStatus ?? 200,
        degradedThresholdMs: monitor.degradedThresholdMs ?? 1500,
        latencyMs,
        error: err,
      });
    }
  }

  const checkedAt = new Date();
  const monitorFilter = options.fromWorker
    ? { _id: monitor._id, isActive: true }
    : { _id: monitor._id };

  const updatedMonitor = await Monitor.findOneAndUpdate(
    monitorFilter,
    {
      $set: {
        status: classification.status,
        lastCheckedAt: checkedAt,
        lastLatencyMs: latencyMs,
        lastStatusCode: classification.statusCode,
      },
    },
    { new: true }
  );

  if (!updatedMonitor) {
    return { monitor: null, checkLog: null, incident: null };
  }

  const checkLog = await CheckLog.create({
    monitorId: updatedMonitor._id,
    ownerId: updatedMonitor.ownerId,
    status: classification.status,
    statusCode: classification.statusCode,
    latencyMs,
    errorMessage: classification.errorMessage,
    checkedAt,
  });

  const incident = await incidentService.handleProbeOutcome({
    monitor: updatedMonitor,
    status: classification.status,
    errorMessage: classification.errorMessage,
    checkedAt,
  });

  return {
    monitor: updatedMonitor,
    checkLog,
    incident,
  };
}

async function pingMonitorForOwner(ownerId, monitorId) {
  const monitor = await Monitor.findOne({ _id: monitorId, ownerId });
  if (!monitor) {
    throw new AppError('Monitor not found', 404, 'NOT_FOUND');
  }

  return pingMonitor(monitor, { fromWorker: false });
}

module.exports = {
  pingMonitor,
  pingMonitorForOwner,
  classifyProbeResult,
};
