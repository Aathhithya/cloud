const mongoose = require('mongoose');

const checkLogSchema = new mongoose.Schema(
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
        values: ['UP', 'DEGRADED', 'DOWN'],
        message: 'CheckLog status must be UP, DEGRADED, or DOWN',
      },
      required: [true, 'CheckLog status is required'],
    },
    statusCode: {
      type: Number,
      default: null,
    },
    latencyMs: {
      type: Number,
      required: [true, 'latencyMs is required'],
      min: [0, 'latencyMs must be >= 0'],
    },
    errorMessage: {
      type: String,
      default: null,
    },
    checkedAt: {
      type: Date,
      required: [true, 'checkedAt is required'],
      default: Date.now,
    },
  },
  {
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound index for monitor history, 30-tick strip, and 24h chart/aggregation queries
checkLogSchema.index({ monitorId: 1, checkedAt: -1 });
// 30-day TTL index (30 * 24 * 60 * 60 = 2,592,000 seconds)
checkLogSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 2592000 });
// Tenant-wide 24h KPI aggregation index
checkLogSchema.index({ ownerId: 1, checkedAt: -1 });

module.exports = mongoose.models.CheckLog || mongoose.model('CheckLog', checkLogSchema);
