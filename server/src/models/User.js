const mongoose = require('mongoose');

const sanitizeTransform = (_doc, ret) => {
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: sanitizeTransform,
    },
    toObject: {
      virtuals: true,
      transform: sanitizeTransform,
    },
  }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
