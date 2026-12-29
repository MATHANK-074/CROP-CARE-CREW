const crypto = require('crypto');
const FarmPlot = require('../models/FarmPlot');

const LOCK_TTL_MS = 10_000;
const LOCK_MAX_ATTEMPTS = 25;
const LOCK_RETRY_DELAY_MS = 50;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Acquires an exclusive, token-verified per-farm allocation lease so concurrent
 * plot creation, plot area updates, plot restoration, and farm area reductions
 * cannot race or release another request's active lock.
 */
async function withFarmAllocationLock(farmId, userId, handler) {
  const existingFarm = await FarmPlot.findOne({ farmId, userId }).lean();
  if (!existingFarm) {
    return { notFound: true };
  }

  const lockToken = crypto.randomUUID();
  let lockedFarm = null;

  for (let attempt = 0; attempt < LOCK_MAX_ATTEMPTS; attempt += 1) {
    const staleBefore = new Date(Date.now() - LOCK_TTL_MS);
    lockedFarm = await FarmPlot.findOneAndUpdate(
      {
        farmId,
        userId,
        $or: [
          { plotAllocationLockAt: null },
          { plotAllocationLockAt: { $exists: false } },
          { plotAllocationLockAt: { $lt: staleBefore } },
        ],
      },
      {
        $set: {
          plotAllocationLockAt: new Date(),
          plotAllocationLockToken: lockToken,
        },
      },
      { new: true, timestamps: false }
    );
    if (lockedFarm) break;
    await sleep(LOCK_RETRY_DELAY_MS);
  }

  if (!lockedFarm) {
    return { lockTimeout: true };
  }

  try {
    return await handler(lockedFarm);
  } finally {
    await FarmPlot.updateOne(
      { farmId, userId, plotAllocationLockToken: lockToken },
      { $set: { plotAllocationLockAt: null, plotAllocationLockToken: null } },
      { timestamps: false }
    ).catch((err) => {
      console.warn('Failed to release farm allocation lock:', err.message);
    });
  }
}

module.exports = { withFarmAllocationLock };
