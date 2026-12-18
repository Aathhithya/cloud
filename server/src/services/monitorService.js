const mongoose = require('mongoose');
const Monitor = require('../models/Monitor');
const CheckLog = require('../models/CheckLog');
const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');
const { assertSafeUrl } = require('../utils/urlSafety');
const pingerService = require('./pingerService');

const ALLOWED_UPDATE_FIELDS = [
  'name',
  'url',
  'method',
  'intervalSeconds',
  'timeoutMs',
  'expectedStatus',
  'degradedThresholdMs',
];

async function createMonitor(ownerId, payload) {
  assertSafeUrl(payload.url);

  const isActive = payload.isActive !== undefined ? payload.isActive : true;
  const status = isActive ? 'PENDING' : 'PAUSED';

  return Monitor.create({
    ...payload,
    ownerId,
    isActive,
    status,
  });
}

async function listMonitors(ownerId, query = {}) {
  const { search, status } = query;
  const filter = { ownerId };

  if (status) {
    filter.status = status;
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { url: regex }];
  }

  const ownerObjectId = new mongoose.Types.ObjectId(String(ownerId));
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [monitorDocs, countAgg, checkAgg, openIncidents] = await Promise.all([
    Monitor.find(filter).sort({ createdAt: -1 }),
    Monitor.aggregate([
      { $match: { ownerId: ownerObjectId } },
      {
        $group: {
          _id: null,
          totalMonitors: { $sum: 1 },
          upCount: {
            $sum: { $cond: [{ $eq: ['$status', 'UP'] }, 1, 0] },
          },
        },
      },
    ]),
    CheckLog.aggregate([
      { $match: { ownerId: ownerObjectId, checkedAt: { $gte: since24h } } },
      {
        $facet: {
          perMonitor: [
            {
              $group: {
                _id: '$monitorId',
                totalChecks24h: { $sum: 1 },
                healthyChecks24h: {
                  $sum: { $cond: [{ $in: ['$status', ['UP', 'DEGRADED']] }, 1, 0] },
                },
                avgLatency24h: { $avg: '$latencyMs' },
              },
            },
          ],
          overall: [
            {
              $group: {
                _id: null,
                totalChecks24h: { $sum: 1 },
                healthyChecks24h: {
                  $sum: { $cond: [{ $in: ['$status', ['UP', 'DEGRADED']] }, 1, 0] },
                },
                avgLatency24h: { $avg: '$latencyMs' },
              },
            },
          ],
        },
      },
    ]),
    Incident.countDocuments({
      ownerId,
      status: { $in: ['OPEN', 'INVESTIGATING'] },
    }),
  ]);

  const facetResult = checkAgg[0] || { perMonitor: [], overall: [] };
  const statsMap = new Map(
    (facetResult.perMonitor || []).map((row) => [String(row._id), row])
  );

  const monitors = monitorDocs.map((doc) => {
    const m = doc.toJSON();
    const s = statsMap.get(String(m._id));
    const totalChecks24h = s ? s.totalChecks24h : 0;
    const uptime24h =
      s && s.totalChecks24h > 0
        ? Number(((s.healthyChecks24h / s.totalChecks24h) * 100).toFixed(2))
        : null;
    const avgLatency24h =
      s && s.totalChecks24h > 0 ? Math.round(s.avgLatency24h) : null;

    return {
      ...m,
      uptime24h,
      avgLatency24h,
      totalChecks24h,
    };
  });

  const countRow = countAgg[0];
  const overallRow = (facetResult.overall || [])[0];

  const kpis = {
    totalMonitors: countRow?.totalMonitors ?? 0,
    upCount: countRow?.upCount ?? 0,
    avgUptime24h:
      overallRow && overallRow.totalChecks24h > 0
        ? Number(((overallRow.healthyChecks24h / overallRow.totalChecks24h) * 100).toFixed(2))
        : null,
    avgLatency24h:
      overallRow && overallRow.totalChecks24h > 0
        ? Math.round(overallRow.avgLatency24h)
        : null,
    openIncidents,
  };

  return { monitors, kpis };
}

async function getMonitorDetail(ownerId, monitorId) {
  const monitor = await Monitor.findOne({ _id: monitorId, ownerId });
  if (!monitor) {
    throw new AppError('Monitor not found', 404, 'NOT_FOUND');
  }

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [aggRows, recentLogs, incidents] = await Promise.all([
    CheckLog.aggregate([
      {
        $match: {
          monitorId: monitor._id,
          ownerId: monitor.ownerId,
          checkedAt: { $gte: since24h },
        },
      },
      {
        $group: {
          _id: null,
          totalChecks24h: { $sum: 1 },
          healthyChecks24h: {
            $sum: { $cond: [{ $in: ['$status', ['UP', 'DEGRADED']] }, 1, 0] },
          },
          avgLatency24h: { $avg: '$latencyMs' },
          minLatency24h: { $min: '$latencyMs' },
          maxLatency24h: { $max: '$latencyMs' },
        },
      },
    ]),
    CheckLog.find({ monitorId: monitor._id, ownerId: monitor.ownerId })
      .sort({ checkedAt: -1, _id: -1 })
      .limit(60),
    Incident.find({ monitorId: monitor._id, ownerId: monitor.ownerId })
      .sort({ startedAt: -1, createdAt: -1 })
      .limit(20),
  ]);

  const agg = aggRows[0];
  const stats24h =
    !agg || agg.totalChecks24h === 0
      ? {
          uptime24h: null,
          avgLatency24h: null,
          minLatency24h: null,
          maxLatency24h: null,
          totalChecks24h: 0,
        }
      : {
          uptime24h: Number(
            ((agg.healthyChecks24h / agg.totalChecks24h) * 100).toFixed(2)
          ),
          avgLatency24h: Math.round(agg.avgLatency24h),
          minLatency24h: Math.round(agg.minLatency24h),
          maxLatency24h: Math.round(agg.maxLatency24h),
          totalChecks24h: agg.totalChecks24h,
        };

  return {
    monitor: monitor.toJSON(),
    stats24h,
    recentLogs,
    incidents,
  };
}

async function updateMonitor(ownerId, monitorId, updates) {
  const monitor = await Monitor.findOne({ _id: monitorId, ownerId });
  if (!monitor) {
    throw new AppError('Monitor not found', 404, 'NOT_FOUND');
  }

  if (updates.url !== undefined) {
    assertSafeUrl(updates.url);
  }

  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (updates[field] !== undefined) {
      monitor[field] = updates[field];
    }
  }

  if (updates.isActive === false) {
    monitor.isActive = false;
    monitor.status = 'PAUSED';
  } else if (updates.isActive === true) {
    monitor.isActive = true;
    if (monitor.status === 'PAUSED') {
      monitor.status = 'PENDING';
    }
  }

  await monitor.save();
  return monitor;
}

async function deleteMonitor(ownerId, monitorId) {
  const monitor = await Monitor.findOneAndDelete({ _id: monitorId, ownerId });
  if (!monitor) {
    throw new AppError('Monitor not found', 404, 'NOT_FOUND');
  }

  await Promise.all([
    CheckLog.deleteMany({ monitorId: monitor._id, ownerId }),
    Incident.deleteMany({ monitorId: monitor._id, ownerId }),
  ]);

  return { deletedId: monitor._id };
}

async function pingMonitor(ownerId, monitorId) {
  return pingerService.pingMonitorForOwner(ownerId, monitorId);
}

module.exports = {
  createMonitor,
  listMonitors,
  getMonitorDetail,
  updateMonitor,
  deleteMonitor,
  pingMonitor,
};
