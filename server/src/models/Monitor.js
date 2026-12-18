const mongoose = require('mongoose');

const monitorSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'ownerId is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Monitor name is required'],
      trim: true,
      minlength: [1, 'Monitor name must be at least 1 character'],
      maxlength: [100, 'Monitor name must be at most 100 characters'],
    },
    url: {
      type: String,
      required: [true, 'Monitor URL is required'],
      trim: true,
    },
    method: {
      type: String,
      enum: {
        values: ['GET', 'HEAD'],
        message: 'HTTP method must be GET or HEAD',
      },
      default: 'GET',
    },
    intervalSeconds: {
      type: Number,
      enum: {
        values: [30, 60, 300],
        message: 'intervalSeconds must be 30, 60, or 300',
      },
      default: 60,
    },
    timeoutMs: {
      type: Number,
      min: [1000, 'timeoutMs must be at least 1000'],
      max: [15000, 'timeoutMs must be at most 15000'],
      default: 5000,
    },
    expectedStatus: {
      type: Number,
      min: [100, 'expectedStatus must be between 100 and 599'],
      max: [599, 'expectedStatus must be between 100 and 599'],
      default: 200,
    },
    degradedThresholdMs: {
      type: Number,
      min: [50, 'degradedThresholdMs must be at least 50'],
      default: 1500,
    },
    status: {
      type: String,
      enum: {
        values: ['PENDING', 'UP', 'DEGRADED', 'DOWN', 'PAUSED'],
        message: 'Invalid monitor status',
      },
      default: 'PENDING',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastLatencyMs: {
      type: Number,
      default: null,
    },
    lastStatusCode: {
      type: Number,
      default: null,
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

monitorSchema.index({ ownerId: 1, createdAt: -1 });
monitorSchema.index({ isActive: 1, status: 1, lastCheckedAt: 1 });

module.exports = mongoose.models.Monitor || mongoose.model('Monitor', monitorSchema);
