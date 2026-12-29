const mongoose = require('mongoose');

const SECURITY_EVENT_TYPES = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGOUT',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_COMPLETED',
  'PASSWORD_CHANGED',
  'EMAIL_VERIFICATION_REQUESTED',
  'EMAIL_VERIFIED',
  'SESSION_REVOKED',
  'ALL_OTHER_SESSIONS_REVOKED',
  'ACCOUNT_RECOVERY_COMPLETED',
];

const securityActivitySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  eventType: {
    type: String,
    enum: SECURITY_EVENT_TYPES,
    required: true,
  },
  sessionId: {
    type: String,
    default: null,
  },
  deviceName: {
    type: String,
    default: null,
  },
  platform: {
    type: String,
    default: null,
  },
  status: {
    type: String,
    enum: ['success', 'warning', 'info'],
    default: 'info',
  },
  safeMetadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

securityActivitySchema.index({ userId: 1, createdAt: -1 });
// Retain security audit logs for 180 days
securityActivitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

module.exports = mongoose.model('SecurityActivity', securityActivitySchema);
module.exports.SECURITY_EVENT_TYPES = SECURITY_EVENT_TYPES;
