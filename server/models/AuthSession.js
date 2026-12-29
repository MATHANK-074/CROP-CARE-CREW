const mongoose = require('mongoose');

const authSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    deviceName: {
      type: String,
      default: 'KrishiGuard Device',
      trim: true,
    },
    platform: {
      type: String,
      default: 'unknown',
      trim: true,
    },
    browserName: {
      type: String,
      default: 'KrishiGuard App',
      trim: true,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    refreshTokenDigest: {
      type: String,
      default: null,
      index: true,
    },
    previousRefreshTokenDigest: {
      type: String,
      default: null,
      index: true,
    },
    refreshExpiresAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revocationReason: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authSessionSchema.index({ userId: 1, revokedAt: 1, lastActiveAt: -1 });

module.exports = mongoose.model('AuthSession', authSessionSchema);
