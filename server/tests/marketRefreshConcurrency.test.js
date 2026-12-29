const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const MarketSyncLock = require('../models/MarketSyncLock');
const {
  runMarketSyncOnce,
  acquireMarketSyncLock,
  releaseMarketSyncLock,
} = require('../services/marketSchedulerService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_fp3_1_market_conc_test';

let models;
const cfg = {
  valid: true,
  enabled: true,
  state: 'Tamil Nadu',
  pageSize: 100,
  maxPages: 2,
  maxRequests: 5,
  intervalHours: 6,
};

function sampleRecord(modal = '4200') {
  return {
    state: 'Tamil Nadu',
    district: 'Erode',
    market: 'Erode',
    commodity: 'Onion',
    variety: 'Bellary',
    grade: 'FAQ',
    arrival_date: '28/12/2026',
    min_price: '3800',
    max_price: '4500',
    modal_price: modal,
  };
}

test.before(async () => {
  await mongoose.connect(TEST_URI);
  models = {
    MarketPrice,
    MarketPriceConflict,
    MarketCollectionRun,
    MarketSyncLock,
  };
  await Promise.all([
    MarketPrice.deleteMany({}),
    MarketPriceConflict.deleteMany({}),
    MarketCollectionRun.deleteMany({}),
    MarketSyncLock.deleteMany({}),
  ]);
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. Background refresh + concurrent manual refresh returns alreadyRunning without duplicate API/DB writes', async () => {
  let collectorCalls = 0;
  let releaseCollector;
  const slowCollector = {
    fetchAgmarknetRecords: async () => {
      collectorCalls += 1;
      await new Promise((r) => {
        releaseCollector = r;
      });
      return {
        success: true,
        isComplete: true,
        totalReported: 1,
        pagesFetched: 1,
        records: [sampleRecord('4200')],
      };
    },
  };

  const bgPromise = runMarketSyncOnce({
    trigger: 'scheduled',
    force: true,
    configOverride: cfg,
    collector: slowCollector,
    models,
  });

  // Wait until lock is acquired and collector is in-flight
  while (collectorCalls === 0) {
    await new Promise((r) => setTimeout(r, 15));
  }

  // Two simultaneous manual refresh calls while background is running
  const [m1, m2] = await Promise.all([
    runMarketSyncOnce({ trigger: 'manual_refresh', force: true, configOverride: cfg, collector: slowCollector, models }),
    runMarketSyncOnce({ trigger: 'manual_refresh', force: true, configOverride: cfg, collector: slowCollector, models }),
  ]);

  assert.equal(m1.skipped, true);
  assert.equal(m1.inProgress, true);
  assert.equal(m1.alreadyRunning, true);
  assert.equal(m2.skipped, true);
  assert.equal(m2.inProgress, true);
  assert.equal(m2.alreadyRunning, true);
  assert.equal(collectorCalls, 1);

  releaseCollector();
  const bgRes = await bgPromise;
  assert.equal(bgRes.success, true);
  assert.equal(bgRes.isPublishedSnapshot, true);
  assert.equal(await MarketPrice.countDocuments({ district: 'Erode', cropId: 'onion' }), 1);
});

test('2. Provider timeout, provider error, DB error release lock and allow immediate retry', async () => {
  await MarketCollectionRun.deleteMany({});
  // Provider timeout (throws AbortError)
  const timeoutRes = await runMarketSyncOnce({
    trigger: 'manual_refresh',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => {
        const e = new Error('The operation was aborted due to timeout');
        e.name = 'AbortError';
        e.code = 'ETIMEDOUT';
        throw e;
      },
    },
    models,
  });
  assert.equal(timeoutRes.success, false);
  assert.equal(timeoutRes.isPublishedSnapshot, false);

  // Lock must be released after timeout
  const lockAfterTimeout = await acquireMarketSyncLock({ lockKey: 'market_sync:data.gov.in', ownerId: 'probe_1', LockModel: MarketSyncLock });
  assert.equal(lockAfterTimeout.acquired, true);
  await releaseMarketSyncLock({ lockKey: 'market_sync:data.gov.in', ownerId: 'probe_1', fencingToken: lockAfterTimeout.fencingToken, LockModel: MarketSyncLock });

  // Provider 503 failure preserves cached Erode onion record
  await MarketCollectionRun.deleteMany({});
  const failRes = await runMarketSyncOnce({
    trigger: 'manual_refresh',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => ({
        success: false,
        code: 'UPSTREAM_503',
        message: 'data.gov.in unavailable',
        records: [],
      }),
    },
    models,
  });
  assert.equal(failRes.success, false);
  const cached = await MarketPrice.findOne({ district: 'Erode', cropId: 'onion' }).lean();
  assert.ok(cached);
  assert.equal(cached.modalPrice, 42);
  assert.equal(cached.priceUnit, 'INR/kg');

  // DB failure during ingestion releases lock cleanly
  await MarketCollectionRun.deleteMany({});
  const dbFailModels = {
    ...models,
    MarketPrice: {
      find: () => ({ lean: async () => [] }),
      bulkWrite: async () => {
        throw new Error('Simulated Mongo write failure');
      },
    },
  };
  const dbFailRes = await runMarketSyncOnce({
    trigger: 'manual_refresh',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => ({
        success: true,
        isComplete: true,
        totalReported: 1,
        pagesFetched: 1,
        records: [sampleRecord('4300')],
      }),
    },
    models: dbFailModels,
  });
  assert.equal(dbFailRes.success, false);

  // Retry after failure succeeds cleanly
  await MarketCollectionRun.deleteMany({});
  const retryRes = await runMarketSyncOnce({
    trigger: 'manual_refresh',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => ({
        success: true,
        isComplete: true,
        totalReported: 1,
        pagesFetched: 1,
        records: [sampleRecord('4200')],
      }),
    },
    models,
  });
  assert.equal(retryRes.success, true);
  assert.equal(retryRes.isPublishedSnapshot, true);
});
