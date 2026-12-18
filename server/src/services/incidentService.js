const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');

async function handleProbeOutcome({ monitor, status, errorMessage, checkedAt = new Date() }) {
  if (status === 'DOWN') {
    const summary =
      (errorMessage && String(errorMessage).trim()) || 'Service probe failed';

    const existing = await Incident.findOneAndUpdate(
      {
        monitorId: monitor._id,
        status: { $in: ['OPEN', 'INVESTIGATING'] },
      },
      {
        $inc: { failureCount: 1 },
        $set: { errorSummary: summary },
      },
      { new: true }
    );

    if (existing) {
      return existing;
    }

    return Incident.create({
      monitorId: monitor._id,
      ownerId: monitor.ownerId,
      status: 'OPEN',
      severity: 'CRITICAL',
      errorSummary: summary,
      failureCount: 1,
      startedAt: checkedAt,
      resolvedAt: null,
      durationSeconds: null,
      runbookNotes: '',
    });
  }

  if (status === 'UP' || status === 'DEGRADED') {
    const active = await Incident.findOne({
      monitorId: monitor._id,
      status: { $in: ['OPEN', 'INVESTIGATING'] },
    }).sort({ startedAt: -1 });

    if (!active) {
      return null;
    }

    const resolvedAt = checkedAt instanceof Date ? checkedAt : new Date(checkedAt);
    const durationSeconds = Math.max(
      0,
      Math.round((resolvedAt.getTime() - active.startedAt.getTime()) / 1000)
    );

    active.status = 'RESOLVED';
    active.resolvedAt = resolvedAt;
    active.durationSeconds = durationSeconds;
    await active.save();

    await Incident.updateMany(
      {
        monitorId: monitor._id,
        _id: { $ne: active._id },
        status: { $in: ['OPEN', 'INVESTIGATING'] },
      },
      {
        $set: {
          status: 'RESOLVED',
          resolvedAt,
          durationSeconds,
        },
      }
    );

    return active;
  }

  return null;
}

async function listIncidents(ownerId, filters = {}) {
  const { status, monitorId } = filters;
  const query = { ownerId };

  if (status) {
    query.status = status;
  }
  if (monitorId) {
    query.monitorId = monitorId;
  }

  return Incident.find(query)
    .populate('monitorId', 'name url method status')
    .sort({ startedAt: -1, createdAt: -1 });
}

async function getIncidentById(ownerId, incidentId) {
  const incident = await Incident.findOne({ _id: incidentId, ownerId }).populate(
    'monitorId',
    'name url method status'
  );

  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  return incident;
}

async function updateIncident(ownerId, incidentId, updates) {
  const incident = await Incident.findOne({ _id: incidentId, ownerId });

  if (!incident) {
    throw new AppError('Incident not found', 404, 'NOT_FOUND');
  }

  if (updates.severity !== undefined) {
    incident.severity = updates.severity;
  }

  if (updates.runbookNotes !== undefined) {
    incident.runbookNotes = updates.runbookNotes;
  }

  if (updates.status !== undefined) {
    if (updates.status === 'RESOLVED') {
      if (incident.status !== 'RESOLVED' || !incident.resolvedAt) {
        const now = new Date();
        incident.resolvedAt = now;
        incident.durationSeconds = Math.max(
          0,
          Math.round((now.getTime() - incident.startedAt.getTime()) / 1000)
        );
      }
      incident.status = 'RESOLVED';
    } else {
      incident.status = updates.status;
      incident.resolvedAt = null;
      incident.durationSeconds = null;
    }
  }

  await incident.save();
  await incident.populate('monitorId', 'name url method status');

  return incident;
}

module.exports = {
  handleProbeOutcome,
  listIncidents,
  getIncidentById,
  updateIncident,
};
