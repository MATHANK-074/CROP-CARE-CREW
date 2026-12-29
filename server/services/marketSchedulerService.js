const crypto = require('crypto');
const mongoose = require('mongoose');
const schedule = require('node-schedule');
const MarketSyncLock = require('../models/MarketSyncLock');

const inFlightSyncs = new Map();
const MarketCollectionRun = require('../models/MarketCollectionRun');
const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const govPriceService = require('./govPriceService');
const { ingestNormalizedMarketData, generateRunId } = require('./marketIngestionService');

const DEFAULT_LOCK_KEY = 'market_sync:data.gov.in';
const DEFAULT_LEASE_MS = 10 * 60 * 1000;

const SOURCE_POLICIES = Object.freeze({
  'data.gov.in': {
    sourceId: 'data.gov.in',
    enabled: true,
    defaultIntervalHours: 6,
    effectiveDatePolicy: 'arrival_date',
  },
  necc_egg: {
    sourceId: 'necc_egg',
    enabled: false,
    defaultIntervalHours: 24,
    effectiveDatePolicy: 'quote_date',
  },
  broiler_live: {
    sourceId: 'broiler_live',
    enabled: false,
    defaultIntervalHours: 24,
    effectiveDatePolicy: 'quote_date',
  },
  aavin_milk: {
    sourceId: 'aavin_milk',
    enabled: false,
    defaultIntervalHours: 168,
    effectiveDatePolicy: 'effective_date',
  },
  livestock_market: {
    sourceId: 'livestock_market',
    enabled: false,
    defaultIntervalHours: 168,
    effectiveDatePolicy: 'market_day',
  },
});

function parseMarketSyncConfig(env = process.env) {
  const errors = [];

  const rawEnabled = String(env.MARKET_SYNC_ENABLED ?? 'false').trim().toLowerCase();
  const enabled = rawEnabled === 'true';
  if (rawEnabled !== 'true' && rawEnabled !== 'false') {
    errors.push('MARKET_SYNC_ENABLED must be "true" or "false"');
  }

  const intervalHours = Number(env.MARKET_SYNC_INTERVAL_HOURS ?? 1);
  if (!Number.isFinite(intervalHours) || intervalHours < 1 || intervalHours > 168) {
    errors.push('MARKET_SYNC_INTERVAL_HOURS must be a finite number between 1 and 168');
  }

  const minIntervalMinutes = Number(env.MARKET_SYNC_MIN_INTERVAL_MINUTES ?? 30);
  if (!Number.isFinite(minIntervalMinutes) || minIntervalMinutes < 0 || minIntervalMinutes > 1440) {
    errors.push('MARKET_SYNC_MIN_INTERVAL_MINUTES must be between 0 and 1440');
  }

  const rawOnStartup = String(env.MARKET_SYNC_ON_STARTUP ?? 'true').trim().toLowerCase();
  const onStartup = rawOnStartup === 'true';
  if (rawOnStartup !== 'true' && rawOnStartup !== 'false') {
    errors.push('MARKET_SYNC_ON_STARTUP must be "true" or "false"');
  }

  const state = String(env.MARKET_SYNC_STATE ?? 'Tamil Nadu').trim();
  if (!state) {
    errors.push('MARKET_SYNC_STATE must not be empty');
  }

  const timezone = String(env.MARKET_SYNC_TIMEZONE ?? 'Asia/Kolkata').trim();
  if (!timezone) {
    errors.push('MARKET_SYNC_TIMEZONE must not be empty');
  }

  const pageSize = Math.max(1, Math.min(Number(env.MARKET_SYNC_PAGE_SIZE ?? 100) || 100, 1000));
  const maxPages = Math.max(1, Number(env.MARKET_SYNC_MAX_PAGES ?? 100) || 100);
  const maxRequests = Math.max(1, Number(env.MARKET_SYNC_MAX_REQUESTS ?? 120) || 120);

  return {
    valid: errors.length === 0,
    errors,
    enabled,
    intervalHours: Number.isFinite(intervalHours) ? intervalHours : 1,
    minIntervalMinutes: Number.isFinite(minIntervalMinutes) ? minIntervalMinutes : 30,
    onStartup,
    state,
    timezone,
    pageSize,
    maxPages,
    maxRequests,
  };
}

function buildOwnerId() {
  return `pid-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
}

async function acquireMarketSyncLock({
  lockKey = DEFAULT_LOCK_KEY,
  ownerId = buildOwnerId(),
  leaseDurationMs = DEFAULT_LEASE_MS,
  now = new Date(),
  LockModel = MarketSyncLock,
} = {}) {
  const expiresAt = new Date(now.getTime() + leaseDurationMs);
  try {
    const doc = await LockModel.findOneAndUpdate(
      {
        lockKey,
        $or: [{ expiresAt: { $lte: now } }, { ownerId }],
      },
      {
        $set: {
          ownerId,
          acquiredAt: now,
          heartbeatAt: now,
          expiresAt,
        },
        $inc: { fencingToken: 1 },
      },
      { upsert: true, new: true }
    ).lean();

    if (!doc || doc.ownerId !== ownerId) {
      return { acquired: false, ownerId, lock: doc || null };
    }
    return {
      acquired: true,
      ownerId,
      fencingToken: doc.fencingToken,
      expiresAt: doc.expiresAt,
    };
  } catch (err) {
    if (err && err.code === 11000) {
      return { acquired: false, ownerId, lock: null };
    }
    throw err;
  }
}

async function renewMarketSyncLease({
  lockKey = DEFAULT_LOCK_KEY,
  ownerId,
  fencingToken,
  leaseDurationMs = DEFAULT_LEASE_MS,
  now = new Date(),
  LockModel = MarketSyncLock,
} = {}) {
  const expiresAt = new Date(now.getTime() + leaseDurationMs);
  const updated = await LockModel.findOneAndUpdate(
    { lockKey, ownerId, fencingToken },
    { $set: { heartbeatAt: now, expiresAt } },
    { new: true }
  ).lean();
  return Boolean(updated);
}

async function verifyMarketSyncOwnership({
  lockKey = DEFAULT_LOCK_KEY,
  ownerId,
  fencingToken,
  now = new Date(),
  LockModel = MarketSyncLock,
} = {}) {
  const doc = await LockModel.findOne({
    lockKey,
    ownerId,
    fencingToken,
    expiresAt: { $gt: now },
  }).lean();
  return Boolean(doc);
}

async function releaseMarketSyncLock({
  lockKey = DEFAULT_LOCK_KEY,
  ownerId,
  fencingToken,
  LockModel = MarketSyncLock,
} = {}) {
  const res = await LockModel.deleteOne({ lockKey, ownerId, fencingToken });
  return Boolean(res && res.deletedCount > 0);
}

async function recoverOrphanedRuns({
  sourceId = 'data.gov.in',
  RunModel = MarketCollectionRun,
} = {}) {
  const res = await RunModel.updateMany(
    { sourceId, status: 'running' },
    {
      $set: {
        status: 'interrupted',
        finishedAt: new Date(),
        isPublishedSnapshot: false,
        failureReason: 'recovered_after_server_restart_or_crash',
      },
    }
  );
  return res?.modifiedCount || 0;
}

function getKolkataDateKey(dateInput = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateInput);
  } catch {
    return new Date(dateInput).toISOString().slice(0, 10);
  }
}

async function shouldTriggerRefresh({
  sourceId = 'data.gov.in',
  config,
  trigger = 'scheduled',
  force = false,
  now = new Date(),
  RunModel = MarketCollectionRun,
} = {}) {
  const lastPublished = await RunModel.findOne({
    sourceId,
    status: 'complete',
    isPublishedSnapshot: true,
  })
    .sort({ publishedAt: -1 })
    .lean();

  const lastAttempt = await RunModel.findOne({ sourceId })
    .sort({ startedAt: -1 })
    .lean();

  if (lastAttempt && lastAttempt.startedAt) {
    if (force && trigger === 'manual_refresh') {
      const manualCooldownSec = Math.max(0, Number(process.env.MARKET_SYNC_MANUAL_MIN_SECONDS ?? 60));
      const secsSinceAttempt = (now.getTime() - new Date(lastAttempt.startedAt).getTime()) / 1000;
      if (secsSinceAttempt < manualCooldownSec && lastAttempt.status !== 'running') {
        return {
          shouldRun: false,
          reason: 'manual_rate_limited',
          lastPublished,
          lastAttempt,
        };
      }
    } else if (!force) {
      const minsSinceAttempt = (now.getTime() - new Date(lastAttempt.startedAt).getTime()) / 60000;
      if (minsSinceAttempt < config.minIntervalMinutes && lastAttempt.status !== 'running') {
        return {
          shouldRun: false,
          reason: 'min_interval_cooldown',
          lastPublished,
          lastAttempt,
        };
      }
    }
  }

  if (force) {
    return { shouldRun: true, reason: 'forced', lastPublished, lastAttempt };
  }

  if (!lastPublished || !lastPublished.publishedAt) {
    return { shouldRun: true, reason: 'no_published_snapshot', lastPublished, lastAttempt };
  }

  const ageHours = (now.getTime() - new Date(lastPublished.publishedAt).getTime()) / 3600000;
  if (ageHours >= config.intervalHours) {
    return { shouldRun: true, reason: 'snapshot_overdue', lastPublished, lastAttempt };
  }

  const todayKolkata = getKolkataDateKey(now);
  if (
    lastPublished.latestSourceArrivalDate &&
    lastPublished.latestSourceArrivalDate < todayKolkata
  ) {
    return { shouldRun: true, reason: 'market_date_behind_today', lastPublished, lastAttempt };
  }

  return { shouldRun: false, reason: 'snapshot_fresh', lastPublished, lastAttempt };
}

async function runMarketSyncOnce({
  sourceId = 'data.gov.in',
  trigger = 'scheduled',
  force = false,
  configOverride = null,
  leaseDurationMs = DEFAULT_LEASE_MS,
  collector = govPriceService,
  models = {},
} = {}) {
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;
  const LockModel = models.MarketSyncLock || MarketSyncLock;
  const PriceModel = models.MarketPrice || MarketPrice;
  const ConflictModel = models.MarketPriceConflict || MarketPriceConflict;

  const config = configOverride || parseMarketSyncConfig(process.env);
  if (!config.valid) {
    return {
      success: false,
      skipped: true,
      code: 'INVALID_CONFIG',
      errors: config.errors,
    };
  }

  const isDefaultRuntime = !models.MarketCollectionRun && !models.MarketSyncLock;
  if (isDefaultRuntime && inFlightSyncs.has(sourceId)) {
    return {
      success: true,
      skipped: true,
      inProgress: true,
      alreadyRunning: true,
      reason: 'refresh_already_running',
    };
  }

  const refreshDecision = await shouldTriggerRefresh({
    sourceId,
    config,
    trigger,
    force,
    RunModel,
  });

  if (!refreshDecision.shouldRun) {
    return {
      success: true,
      skipped: true,
      inProgress: false,
      alreadyRunning: false,
      reason: refreshDecision.reason,
    };
  }

  const ownerId = buildOwnerId();
  const lockRes = await acquireMarketSyncLock({
    lockKey: `market_sync:${sourceId}`,
    ownerId,
    leaseDurationMs,
    LockModel,
  });

  if (!lockRes.acquired) {
    return {
      success: true,
      skipped: true,
      inProgress: true,
      alreadyRunning: true,
      reason: 'lock_held',
    };
  }

  let resolveInFlight;
  if (isDefaultRuntime) {
    inFlightSyncs.set(
      sourceId,
      new Promise((res) => {
        resolveInFlight = res;
      })
    );
  }

  let heartbeatTimer = null;
  const heartbeatIntervalMs = Math.max(1000, Math.floor(leaseDurationMs / 3));
  if (typeof setInterval === 'function' && leaseDurationMs >= 3000) {
    heartbeatTimer = setInterval(() => {
      renewMarketSyncLease({
        lockKey: `market_sync:${sourceId}`,
        ownerId,
        fencingToken: lockRes.fencingToken,
        leaseDurationMs,
        LockModel,
      }).catch(() => {});
    }, heartbeatIntervalMs);
    if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref();
  }

  try {
    await recoverOrphanedRuns({ sourceId, RunModel });

    const apiRes = await collector.fetchAgmarknetRecords({
      state: config.state,
      limit: config.pageSize,
      maxPages: config.maxPages,
      maxRequests: config.maxRequests,
    });

    if (!apiRes.success) {
      const failRunId = generateRunId(sourceId);
      const now = new Date();
      await RunModel.create({
        runId: failRunId,
        sourceId,
        filters: { state: config.state, trigger },
        startedAt: now,
        finishedAt: now,
        reportedSourceTotal: apiRes.totalReported ?? null,
        pagesFetched: apiRes.pagesFetched || 0,
        rawRecordsReceived: apiRes.records?.length || 0,
        lockOwnerId: ownerId,
        fencingToken: lockRes.fencingToken,
        status: 'failed',
        isPublishedSnapshot: false,
        failureReason: apiRes.message || apiRes.code || 'collector_failed',
      });

      return {
        success: false,
        skipped: false,
        runId: failRunId,
        status: 'failed',
        code: apiRes.code || 'API_ERROR',
        message: apiRes.message,
        isPublishedSnapshot: false,
      };
    }

    const ingestionRes = await ingestNormalizedMarketData({
      rawRecords: apiRes.records,
      sourceId,
      filters: { state: config.state, trigger },
      reportedSourceTotal: apiRes.totalReported,
      pagesFetched: apiRes.pagesFetched,
      isCompleteCollection: Boolean(apiRes.isComplete),
      incompleteReason: apiRes.incompleteReason,
      lockOwnerId: ownerId,
      fencingToken: lockRes.fencingToken,
      verifyLockFn: () =>
        verifyMarketSyncOwnership({
          lockKey: `market_sync:${sourceId}`,
          ownerId,
          fencingToken: lockRes.fencingToken,
          LockModel,
        }),
      models: {
        MarketPrice: PriceModel,
        MarketPriceConflict: ConflictModel,
        MarketCollectionRun: RunModel,
      },
    });

    return {
      ...ingestionRes,
      skipped: false,
      inProgress: false,
      alreadyRunning: false,
      trigger,
    };
  } catch (err) {
    const failRunId = generateRunId(sourceId);
    const now = new Date();
    await RunModel.create({
      runId: failRunId,
      sourceId,
      filters: { state: config.state, trigger },
      startedAt: now,
      finishedAt: now,
      reportedSourceTotal: null,
      pagesFetched: 0,
      rawRecordsReceived: 0,
      lockOwnerId: ownerId,
      fencingToken: lockRes.fencingToken,
      status: 'failed',
      isPublishedSnapshot: false,
      failureReason: err?.message || err?.code || 'sync_exception',
    }).catch(() => {});

    return {
      success: false,
      skipped: false,
      inProgress: false,
      alreadyRunning: false,
      runId: failRunId,
      status: 'failed',
      code: err?.code || 'SYNC_FAILED',
      message: 'Unable to refresh market prices. Showing latest published data.',
      isPublishedSnapshot: false,
    };
  } finally {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (isDefaultRuntime) {
      inFlightSyncs.delete(sourceId);
      if (resolveInFlight) resolveInFlight();
    }
    await releaseMarketSyncLock({
      lockKey: `market_sync:${sourceId}`,
      ownerId,
      fencingToken: lockRes.fencingToken,
      LockModel,
    }).catch(() => {});
  }
}

async function getMarketSyncStatus({
  sourceId = 'data.gov.in',
  configOverride = null,
  RunModel = MarketCollectionRun,
  LockModel = MarketSyncLock,
} = {}) {
  const config = configOverride || parseMarketSyncConfig(process.env);
  const [lastAttempt, lastPublished, activeLock, recentRuns] = await Promise.all([
    RunModel.findOne({ sourceId }).sort({ startedAt: -1 }).lean(),
    RunModel.findOne({ sourceId, status: 'complete', isPublishedSnapshot: true })
      .sort({ publishedAt: -1 })
      .lean(),
    LockModel.findOne({ lockKey: `market_sync:${sourceId}`, expiresAt: { $gt: new Date() } }).lean(),
    RunModel.find({ sourceId }).sort({ startedAt: -1 }).limit(10).lean(),
  ]);

  let consecutiveFailures = 0;
  for (const r of recentRuns) {
    if (r.status === 'failed' || r.status === 'interrupted' || r.status === 'partial') {
      consecutiveFailures += 1;
    } else if (r.status === 'complete') {
      break;
    }
  }

  let freshnessStatus = 'missing';
  if (lastPublished && lastPublished.publishedAt) {
    const ageHours = (Date.now() - new Date(lastPublished.publishedAt).getTime()) / 3600000;
    freshnessStatus = ageHours < config.intervalHours ? 'fresh' : 'stale';
  }

  return {
    sourceId,
    schedulerEnabled: config.enabled,
    intervalHours: config.intervalHours,
    isRunning: Boolean(activeLock) || (lastAttempt?.status === 'running'),
    lastAttemptedAt: lastAttempt?.startedAt || null,
    lastCheckedAt: lastAttempt?.finishedAt || lastAttempt?.startedAt || lastPublished?.publishedAt || null,
    lastAttemptStatus: lastAttempt?.status || null,
    lastFailureReason: lastAttempt?.status === 'failed' ? lastAttempt?.failureReason || null : null,
    lastSuccessfulAt: lastPublished?.publishedAt || null,
    latestSourceMarketDate: lastPublished?.latestSourceArrivalDate || null,
    latestPublishedSnapshotId: lastPublished?.runId || null,
    freshnessStatus,
    consecutiveFailures,
    nextScheduledAt: activeJob && typeof activeJob.nextInvocation === 'function'
      ? activeJob.nextInvocation()
      : null,
    stats: lastPublished
      ? {
          rawRecordsReceived: lastPublished.rawRecordsReceived,
          uniqueRecords: lastPublished.insertedRecords + lastPublished.unchangedRecords,
          insertedRecords: lastPublished.insertedRecords,
          unchangedRecords: lastPublished.unchangedRecords,
          conflicts: lastPublished.conflicts,
          rejectedRecords: lastPublished.rejectedRecords,
        }
      : null,
  };
}

let activeJob = null;

function buildScheduleRule(intervalHours, timezone) {
  if (intervalHours >= 24) {
    return { hour: 6, minute: 0, tz: timezone };
  }
  return { hour: new schedule.Range(0, 23, Math.max(1, Math.floor(intervalHours))), minute: 15, tz: timezone };
}

function startMarketScheduler({
  readyState = mongoose.connection.readyState,
  env = process.env,
  scheduleImpl = schedule,
  syncFn = runMarketSyncOnce,
} = {}) {
  if (readyState !== 1) {
    return { started: false, reason: 'mongodb_not_connected' };
  }

  const config = parseMarketSyncConfig(env);
  if (!config.valid) {
    console.error('❌ Invalid market sync configuration:', config.errors.join('; '));
    return { started: false, reason: 'invalid_config', errors: config.errors };
  }

  if (!config.enabled) {
    console.log('ℹ️ Scheduled market sync is disabled (MARKET_SYNC_ENABLED=false)');
    return { started: false, reason: 'disabled_by_config' };
  }

  stopMarketScheduler();

  const rule = buildScheduleRule(config.intervalHours, config.timezone);
  activeJob = scheduleImpl.scheduleJob(rule, () => {
    syncFn({ trigger: 'scheduled', configOverride: config }).catch((err) => {
      console.error('❌ Scheduled market sync error:', err.message);
    });
  });

  if (config.onStartup) {
    const timer = setTimeout(() => {
      syncFn({ trigger: 'startup_catchup', configOverride: config }).catch((err) => {
        console.error('❌ Startup market sync catch-up error:', err.message);
      });
    }, 1500);
    if (typeof timer.unref === 'function') timer.unref();
  }

  return { started: true, config };
}

function stopMarketScheduler() {
  if (activeJob && typeof activeJob.cancel === 'function') {
    activeJob.cancel();
  }
  activeJob = null;
}

function triggerBackgroundMarketRefreshIfStale(trigger = 'stale_on_request') {
  try {
    if (mongoose.connection.readyState !== 1) return false;
    const config = parseMarketSyncConfig(process.env);
    if (!config.valid || !config.enabled) return false;
    runMarketSyncOnce({ trigger, force: false, configOverride: config }).catch((err) => {
      console.warn('Background market refresh warning:', err?.message || err);
    });
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  SOURCE_POLICIES,
  getKolkataDateKey,
  parseMarketSyncConfig,
  acquireMarketSyncLock,
  renewMarketSyncLease,
  verifyMarketSyncOwnership,
  releaseMarketSyncLock,
  recoverOrphanedRuns,
  shouldTriggerRefresh,
  runMarketSyncOnce,
  getMarketSyncStatus,
  startMarketScheduler,
  stopMarketScheduler,
  triggerBackgroundMarketRefreshIfStale,
};
