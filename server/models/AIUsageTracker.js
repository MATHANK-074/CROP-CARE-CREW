const mongoose = require('mongoose');

const aiUsageTrackerSchema = new mongoose.Schema(
  {
    scopeKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    dateKey: {
      type: String,
      default: '',
      index: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    totalOutboundRequests: { type: Number, default: 0 },
    successfulRequests: { type: Number, default: 0 },
    failedRequests: { type: Number, default: 0 },
    cacheHits: { type: Number, default: 0 },
    rateLimitResponses: { type: Number, default: 0 },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    byModule: { type: mongoose.Schema.Types.Mixed, default: {} },
    lastRequestAt: { type: Date, default: null },
    cooldownUntil: { type: Date, default: null },
    consecutiveFailures: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AIUsageTracker', aiUsageTrackerSchema);
