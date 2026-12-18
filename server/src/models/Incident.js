const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    monitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Monitor',
      required: [true, 'monitorId is required'],
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'ownerId is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['OPEN', 'INVESTIGATING', 'RESOLVED'],
        message: 'Incident status must be OPEN, INVESTIGATING, or RESOLVED',
      },
      default: 'OPEN',
    },
    severity: {
      type: String,
      enum: {
        values: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
        message: 'Incident severity must be CRITICAL, HIGH, MEDIUM, or LOW',
      },
      default: 'CRITICAL',
    },
    errorSummary: {
      type: String,
      required: [true, 'errorSummary is required'],
      trim: true,
      default: 'Service probe failed',
    },
    failureCount: {
      type: Number,
      required: [true, 'failureCount is required'],
      min: [1, 'failureCount must be at least 1'],
      default: 1,
    },
    startedAt: {
      type: Date,
      required: [true, 'startedAt is required'],
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      min: [0, 'durationSeconds must be >= 0'],
      default: null,
    },
    runbookNotes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

incidentSchema.index({ ownerId: 1, status: 1, startedAt: -1 });
incidentSchema.index({ monitorId: 1, status: 1 });

module.exports = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);
