const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');

const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const MarketSyncLock = require('../models/MarketSyncLock');
const { getIncrementalMarketChanges } = require('../services/marketIngestionService');
const {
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
} = require('../services/marketSchedulerService');

const ISOLATED_TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_market_phase95_test';

let conn = null;
let TestPrice = null;
let TestConflict = null;
let TestRun = null;
let TestLock = null;
let fixtureSample = [];

test.before(async () => {
  conn = await mongoose.createConnection(ISOLATED_TEST_URI, {
    serverSelectionTimeoutMS: 3000,
  }).asPromise();
  await conn.dropDatabase();

  TestPrice = conn.model('MarketPrice', MarketPrice.schema);
  TestConflict = conn.model('MarketPriceConflict', MarketPriceConflict.schema);
  TestRun = conn.model('MarketCollectionRun', MarketCollectionRun.schema);
  TestLock = conn.model('MarketSyncLock', MarketSyncLock.schema);

  await TestPrice.createIndexes();
  await TestConflict.createIndexes();
  await TestRun.createIndexes();
  await TestLock.createIndexes();

  const fixturePath = path.join(__dirname, 'fixtures', 'market', 'tamilnadu_market_prices.json');
  const rawText = fs.readFileSync(fixturePath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(rawText);
  fixtureSample = (Array.isArray(parsed) ? parsed : parsed.records || []).slice(0, 25);
});

test.after(async () => {
  stopMarketScheduler();
  if (conn) {
    await conn.dropDatabase();
    await conn.close();
  }
});

test('1 & 2. Scheduler disabled by default and configuration validation', () => {
  const def = parseMarketSyncConfig({});
  assert.equal(def.valid, true);
  assert.equal(def.enabled, false);
  assert.equal(def.intervalHours, 1);
  assert.equal(def.state, 'Tamil Nadu');
  assert.equal(def.timezone, 'Asia/Kolkata');

  const invalid = parseMarketSyncConfig({
    MARKET_SYNC_ENABLED: 'maybe',
    MARKET_SYNC_INTERVAL_HOURS: '0',
    MARKET_SYNC_STATE: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 3);
});

test('3 & 17. MongoDB readiness requirement and graceful scheduler shutdown', () => {
  const notReady = startMarketScheduler({ readyState: 0, env: { MARKET_SYNC_ENABLED: 'true' } });
  assert.equal(notReady.started, false);
  assert.equal(notReady.reason, 'mongodb_not_connected');

  const disabled = startMarketScheduler({ readyState: 1, env: { MARKET_SYNC_ENABLED: 'false' } });
  assert.equal(disabled.started, false);
  assert.equal(disabled.reason, 'disabled_by_config');

  let cancelled = false;
  const fakeSchedule = {
    Range: require('node-schedule').Range,
    scheduleJob: () => ({
      nextInvocation: () => new Date(),
      cancel: () => {
        cancelled = true;
      },
    }),
  };
  const started = startMarketScheduler({
    readyState: 1,
    env: { MARKET_SYNC_ENABLED: 'true', MARKET_SYNC_ON_STARTUP: 'false' },
    scheduleImpl: fakeSchedule,
  });
  assert.equal(started.started, true);
  stopMarketScheduler();
  assert.equal(cancelled, true);
});

test('4, 5 & 6. Startup refresh policy: initial, fresh skip, overdue trigger', async () => {
  await TestRun.deleteMany({});
  const cfg = parseMarketSyncConfig({
    MARKET_SYNC_ENABLED: 'true',
    MARKET_SYNC_INTERVAL_HOURS: '6',
    MARKET_SYNC_MIN_INTERVAL_MINUTES: '0',
  });

  // 4. No snapshot exists -> trigger
  const initial = await shouldTriggerRefresh({ config: cfg, RunModel: TestRun });
  assert.equal(initial.shouldRun, true);
  assert.equal(initial.reason, 'no_published_snapshot');

  // 5. Fresh snapshot -> skip
  await TestRun.create({
    runId: 'run-fresh',
    sourceId: 'data.gov.in',
    startedAt: new Date(Date.now() - 30 * 60 * 1000),
    finishedAt: new Date(Date.now() - 29 * 60 * 1000),
    publishedAt: new Date(Date.now() - 29 * 60 * 1000),
    status: 'complete',
    isPublishedSnapshot: true,
  });
  const fresh = await shouldTriggerRefresh({ config: cfg, RunModel: TestRun });
  assert.equal(fresh.shouldRun, false);
  assert.equal(fresh.reason, 'snapshot_fresh');

  // 6. Overdue snapshot -> trigger
  await TestRun.updateOne(
    { runId: 'run-fresh' },
    { $set: { publishedAt: new Date(Date.now() - 7 * 3600 * 1000) } }
  );
  const overdue = await shouldTriggerRefresh({ config: cfg, RunModel: TestRun });
  assert.equal(overdue.shouldRun, true);
  assert.equal(overdue.reason, 'snapshot_overdue');
});

test('7, 8, 9 & 10. Durable MongoDB lock: concurrent acquisition, expired lock recovery, heartbeat, owner release', async () => {
  await TestLock.deleteMany({});

  // Concurrent acquisition: only 1 succeeds
  const [l1, l2] = await Promise.all([
    acquireMarketSyncLock({ lockKey: 'k1', ownerId: 'w1', leaseDurationMs: 60000, LockModel: TestLock }),
    acquireMarketSyncLock({ lockKey: 'k1', ownerId: 'w2', leaseDurationMs: 60000, LockModel: TestLock }),
  ]);
  assert.equal(Number(l1.acquired) + Number(l2.acquired), 1);

  const winner = l1.acquired ? l1 : l2;
  const loserOwner = l1.acquired ? 'w2' : 'w1';

  // Wrong owner cannot renew or release
  assert.equal(
    await renewMarketSyncLease({ lockKey: 'k1', ownerId: loserOwner, fencingToken: winner.fencingToken, LockModel: TestLock }),
    false
  );
  assert.equal(
    await releaseMarketSyncLock({ lockKey: 'k1', ownerId: loserOwner, fencingToken: winner.fencingToken, LockModel: TestLock }),
    false
  );

  // Winner can renew & verify ownership
  assert.equal(
    await renewMarketSyncLease({ lockKey: 'k1', ownerId: winner.ownerId, fencingToken: winner.fencingToken, LockModel: TestLock }),
    true
  );
  assert.equal(
    await verifyMarketSyncOwnership({ lockKey: 'k1', ownerId: winner.ownerId, fencingToken: winner.fencingToken, LockModel: TestLock }),
    true
  );

  // Expired lock recovery with incremented fencingToken
  await TestLock.updateOne({ lockKey: 'k1' }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  const recovered = await acquireMarketSyncLock({
    lockKey: 'k1',
    ownerId: 'w3',
    leaseDurationMs: 60000,
    LockModel: TestLock,
  });
  assert.equal(recovered.acquired, true);
  assert.ok(recovered.fencingToken > winner.fencingToken);
  assert.equal(
    await verifyMarketSyncOwnership({ lockKey: 'k1', ownerId: winner.ownerId, fencingToken: winner.fencingToken, LockModel: TestLock }),
    false
  );

  assert.equal(
    await releaseMarketSyncLock({ lockKey: 'k1', ownerId: 'w3', fencingToken: recovered.fencingToken, LockModel: TestLock }),
    true
  );
});

test('11, 12, 13, 14, 15, 16, 18, 19 & 20. Full pipeline: TN fixture ingestion, 429/failure/partial safety, published-only sync, interrupted recovery, manual lock', async () => {
  await TestPrice.deleteMany({});
  await TestConflict.deleteMany({});
  await TestRun.deleteMany({});
  await TestLock.deleteMany({});

  const models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
    MarketSyncLock: TestLock,
  };
  const cfg = parseMarketSyncConfig({
    MARKET_SYNC_ENABLED: 'true',
    MARKET_SYNC_MIN_INTERVAL_MINUTES: '0',
  });

  // 18. Orphaned 'running' run recovered as 'interrupted'
  await TestRun.create({
    runId: 'crashed-run',
    sourceId: 'data.gov.in',
    startedAt: new Date(Date.now() - 3600 * 1000),
    status: 'running',
    isPublishedSnapshot: false,
  });

  // Successful complete collection with TN fixture subset
  const okCollector = {
    fetchAgmarknetRecords: async () => ({
      success: true,
      isComplete: true,
      totalReported: fixtureSample.length,
      pagesFetched: 1,
      records: fixtureSample,
    }),
  };

  const run1 = await runMarketSyncOnce({
    trigger: 'manual_cli',
    force: true,
    configOverride: cfg,
    collector: okCollector,
    models,
  });
  assert.equal(run1.success, true);
  assert.equal(run1.status, 'complete');
  assert.equal(run1.isPublishedSnapshot, true);

  const recoveredDoc = await TestRun.findOne({ runId: 'crashed-run' }).lean();
  assert.equal(recoveredDoc.status, 'interrupted');

  // 16. Repeated unchanged ingestion -> 0 inserted, 0 incremental changes after cursor
  const cursorAfter1 = await getIncrementalMarketChanges({ PriceModel: TestPrice, RunModel: TestRun });
  assert.ok(cursorAfter1.records.length > 0);

  const run2 = await runMarketSyncOnce({
    trigger: 'scheduled',
    force: true,
    configOverride: cfg,
    collector: okCollector,
    models,
  });
  assert.equal(run2.stats.insertedRecords, 0);
  const deltaAfter2 = await getIncrementalMarketChanges({
    cursor: cursorAfter1.nextCursor,
    PriceModel: TestPrice,
    RunModel: TestRun,
  });
  assert.equal(deltaAfter2.records.length, 0);

  // 13 & 20. Partial collection must NOT publish or leak into incremental changes
  const partialRun = await runMarketSyncOnce({
    trigger: 'scheduled',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => ({
        success: true,
        isComplete: false,
        incompleteReason: 'max_pages_reached',
        totalReported: 100,
        pagesFetched: 1,
        records: [
          {
            state: 'Tamil Nadu',
            district: 'Erode',
            market: 'PartialTestMarket',
            commodity: 'Turmeric',
            variety: 'Finger',
            grade: 'FAQ',
            arrival_date: '23/12/2026',
            min_price: '10000',
            max_price: '12000',
            modal_price: '11000',
          },
        ],
      }),
    },
    models,
  });
  assert.equal(partialRun.status, 'partial');
  assert.equal(partialRun.isPublishedSnapshot, false);

  const deltaAfterPartial = await getIncrementalMarketChanges({
    cursor: cursorAfter1.nextCursor,
    PriceModel: TestPrice,
    RunModel: TestRun,
  });
  assert.equal(deltaAfterPartial.records.length, 0);

  // 11, 12 & 14. HTTP 429 / Network failure preserves last successful snapshot
  const failRun = await runMarketSyncOnce({
    trigger: 'scheduled',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => ({
        success: false,
        code: 'RATE_LIMITED',
        message: 'HTTP 429 Too Many Requests',
        records: [],
      }),
    },
    models,
  });
  assert.equal(failRun.success, false);
  assert.equal(failRun.status, 'failed');

  const status = await getMarketSyncStatus({
    configOverride: cfg,
    RunModel: TestRun,
    LockModel: TestLock,
  });
  assert.equal(status.latestPublishedSnapshotId, run2.runId);
  assert.equal(status.consecutiveFailures, 2);
  assert.equal(status.freshnessStatus, 'fresh');
  assert.equal(status.latestSourceMarketDate, '2026-12-23');

  // 15 & 19. Manual sync respects lock when held
  await acquireMarketSyncLock({
    lockKey: 'market_sync:data.gov.in',
    ownerId: 'other-worker',
    leaseDurationMs: 60000,
    LockModel: TestLock,
  });
  const blockedManual = await runMarketSyncOnce({
    trigger: 'manual_cli',
    force: true,
    configOverride: cfg,
    collector: okCollector,
    models,
  });
  assert.equal(blockedManual.skipped, true);
  assert.equal(blockedManual.reason, 'lock_held');
});
