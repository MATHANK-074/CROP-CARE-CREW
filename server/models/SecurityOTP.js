const mongoose = require('mongoose');

const securityOTPSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    purpose: {
      type: String,
      enum: ['PASSWORD_RESET', 'EMAIL_VERIFICATION'],
      required: true,
    },
    otpDigest: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    resendAvailableAt: {
      type: Date,
      required: true,
    },
    attemptCount: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    invalidatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

securityOTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
securityOTPSchema.index({ userId: 1, purpose: 1, createdAt: -1 });

module.exports = mongoose.model('SecurityOTP', securityOTPSchema);
