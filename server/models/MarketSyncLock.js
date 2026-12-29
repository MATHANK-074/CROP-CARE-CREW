const mongoose = require('mongoose');

const marketSyncLockSchema = new mongoose.Schema(
  {
    lockKey: { type: String, required: true, unique: true },
    ownerId: { type: String, required: true },
    fencingToken: { type: Number, required: true, default: 1 },
    acquiredAt: { type: Date, required: true },
    heartbeatAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  {
    collection: 'market_sync_locks',
    timestamps: true,
  }
);

module.exports = mongoose.model('MarketSyncLock', marketSyncLockSchema);
