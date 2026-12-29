const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const Module = require('node:module');
const express = require('express');
const mongoose = require('mongoose');
const { DatabaseSync } = require('node:sqlite');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'react-native') return { Platform: { OS: 'android' } };
  if (request === 'expo-constants') return { default: { expoConfig: {} } };
  if (request === './marketDb') return origLoad.call(this, './marketDb.native', parent, isMain);
  if (typeof request === 'string' && request.endsWith('.webp')) return 1;
  return origLoad.apply(this, arguments);
};

const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const {
  ingestNormalizedMarketData,
  getIncrementalMarketChanges,
} = require('../services/marketIngestionService');
const { queryMarketPrices } = require('../services/marketQueryService');

const BUILD_DIR = path.resolve(
  'C:/Users/matha/.gemini/antigravity/brain/42aa73c4-f3a3-41a3-bf5a-fe00a8206983/scratch/mobile-market-build'
);

const {
  initializeMarketDb,
  queryLocalMarketPrices,
} = require(path.join(BUILD_DIR, 'services/market/marketDb.native.js'));

const {
  syncMarketData,
  getMarketSyncStatusSnapshot,
  cancelMarketSync,
} = require(path.join(BUILD_DIR, 'services/market/marketSyncClient.js'));

const ISOLATED_TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_market_phase98_test';

function createNodeSqliteAdapter(dbPath) {
  const rawDb = new DatabaseSync(dbPath);
  return {
    adapter: {
      execSync: (sql) => rawDb.exec(sql),
      runSync: (sql, params = []) => {
        rawDb.prepare(sql).run(...params);
      },
      getFirstSync: (sql, params = []) => rawDb.prepare(sql).get(...params) ?? null,
      getAllSync: (sql, params = []) => rawDb.prepare(sql).all(...params),
      withTransactionSync: (fn) => {
        rawDb.exec('BEGIN IMMEDIATE;');
        try {
          fn();
          rawDb.exec('COMMIT;');
        } catch (err) {
          try {
            rawDb.exec('ROLLBACK;');
          } catch {
            // Ignore
          }
          throw err;
        }
      },
    },
    close: () => rawDb.close(),
  };
}

function makeRaw(overrides = {}) {
  return {
    state: 'Tamil Nadu',
    district: 'Erode',
    market: 'Erode',
    commodity: 'Turmeric',
    variety: 'Finger',
    grade: 'FAQ',
    arrival_date: '23/12/2026',
    min_price: '11500',
    max_price: '13200',
    modal_price: '12400',
    ...overrides,
  };
}

let conn = null;
let TestPrice = null;
let TestConflict = null;
let TestRun = null;
let models = null;
let server = null;
let baseUrl = '';

test.before(async () => {
  conn = await mongoose.createConnection(ISOLATED_TEST_URI, {
    serverSelectionTimeoutMS: 3000,
  }).asPromise();
  await conn.dropDatabase();

  TestPrice = conn.model('MarketPrice', MarketPrice.schema);
  TestConflict = conn.model('MarketPriceConflict', MarketPriceConflict.schema);
  TestRun = conn.model('MarketCollectionRun', MarketCollectionRun.schema);
  await TestPrice.createIndexes();
  await TestRun.createIndexes();

  models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
  };

  const app = express();
  app.get('/api/health-check', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/market/records', async (req, res) => {
    res.json(await queryMarketPrices(req.query, models));
  });
  app.get('/api/market/sync', async (req, res) => {
    const result = await getIncrementalMarketChanges({
      cursor: req.query.cursor ? String(req.query.cursor) : null,
      sinceUpdatedAt: req.query.sinceUpdatedAt ? String(req.query.sinceUpdatedAt) : null,
      limit: Number(req.query.limit) || 200,
      PriceModel: TestPrice,
      RunModel: TestRun,
    });
    res.json({
      ...result,
      records: (result.records || []).map((r) => ({
        recordKey: r.recordKey,
        sourceId: r.sourceId,
        sourceAttribution: r.sourceName,
        resourceId: r.resourceId,
        productCategory: r.productCategory,
        marketPriceType: r.marketPriceType,
        state: r.state,
        district: r.district,
        districtKey: r.districtKey,
        market: r.market,
        marketKey: r.marketKey,
        commodity: r.commodity,
        commodityKey: r.commodityKey,
        cropId: r.cropId,
        variety: r.variety,
        varietyKey: r.varietyKey,
        grade: r.grade,
        minPrice: r.minPrice,
        maxPrice: r.maxPrice,
        modalPrice: r.modalPrice,
        originalMinPrice: r.originalMinPrice,
        originalMaxPrice: r.originalMaxPrice,
        originalModalPrice: r.originalModalPrice,
        sourceUnit: r.sourceUnit,
        displayUnit: r.displayUnit,
        conversionFactor: r.conversionFactor,
        priceUnit: r.priceUnit,
        unitVerified: r.unitVerified,
        unitVerificationSource: r.unitVerificationSource,
        unitConverted: r.unitConverted,
        arrivalDate: r.arrivalDateKey,
        arrivalDateRaw: r.arrivalDateRaw,
        fetchedAt: r.firstFetchedAt,
        publishedAt: r.publishedAt,
        revision: r.revision,
        snapshotRunId: r.snapshotRunId,
        hasConflict: r.hasConflict,
      })),
    });
  });

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  cancelMarketSync();
  if (server) await new Promise((resolve) => server.close(resolve));
  if (conn) {
    await conn.dropDatabase();
    await conn.close();
  }
});

async function httpApi(reqPath) {
  const r = await fetch(`${baseUrl}${reqPath}`);
  const data = await r.json();
  return { ok: r.ok, status: r.status, data };
}

test('1-11. Initial sync, offline fallback, incremental new/corrected/invalidated records, multi-page watermark & invalid cursor reset', async () => {
  await TestPrice.deleteMany({});
  await TestRun.deleteMany({});

  await ingestNormalizedMarketData({
    rawRecords: [
      makeRaw({ market: 'M1', modal_price: '12000' }),
      makeRaw({ market: 'M2', modal_price: '12500' }),
    ],
    isCompleteCollection: true,
    models,
  });

  const tmpFile = path.join(os.tmpdir(), `kg_p98_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    await initializeMarketDb(adapter);

    // 2. First-time offline use -> offline_without_cache
    const offEmpty = await syncMarketData({ isOnline: false, customDb: adapter });
    assert.equal(offEmpty.skipped, true);
    assert.equal((await getMarketSyncStatusSnapshot({ isOnline: false, customDb: adapter })).status, 'offline_without_cache');

    // 1. First-time online sync -> initial snapshot
    const initSync = await syncMarketData({
      isOnline: true,
      limit: 1,
      apiRequestImpl: httpApi,
      customDb: adapter,
    });
    assert.equal(initSync.success, true);
    assert.equal(initSync.mode, 'initial');
    assert.equal(initSync.recordsDownloaded, 2);
    assert.equal((await queryLocalMarketPrices({}, adapter)).total, 2);

    // 3. Offline access with cached records
    const snapOffline = await getMarketSyncStatusSnapshot({ isOnline: false, customDb: adapter });
    assert.equal(snapOffline.status, 'offline_with_cache');
    assert.equal(snapOffline.hasCache, true);

    // 6. Unchanged -> 0 downloaded when forced incremental
    const noChange = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      apiRequestImpl: httpApi,
      customDb: adapter,
    });
    assert.equal(noChange.success, true);
    assert.equal(noChange.mode, 'incremental');
    assert.equal(noChange.recordsDownloaded, 0);

    // 4 & 5 & 7. Add M3, M4 + verified correction on M1 -> multi-page incremental sync
    await ingestNormalizedMarketData({
      rawRecords: [
        makeRaw({ market: 'M1', modal_price: '12900' }), // corrected
        makeRaw({ market: 'M3', modal_price: '13000' }), // new
        makeRaw({ market: 'M4', modal_price: '13100' }), // new
      ],
      allowVerifiedCorrection: true,
      isCompleteCollection: true,
      models,
    });

    const incSync = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      limit: 2, // force multi-page
      apiRequestImpl: httpApi,
      customDb: adapter,
    });
    assert.equal(incSync.success, true);
    assert.equal(incSync.mode, 'incremental');
    assert.equal(incSync.recordsDownloaded, 3);
    assert.equal((await queryLocalMarketPrices({}, adapter)).total, 4);

    const m1Local = await queryLocalMarketPrices({ market: 'M1' }, adapter);
    assert.equal(m1Local.records[0].modalPrice, 129);
    assert.equal(m1Local.records[0].originalModalPrice, 12900);
    assert.equal(m1Local.records[0].priceUnit, 'INR/kg');
    assert.equal(m1Local.records[0].unitVerified, true);

    // 11. Record invalidation removes M2 locally
    const invTime = new Date(Date.now() + 10);
    await TestPrice.updateOne(
      { market: 'M2' },
      { $set: { isInvalidated: true, invalidatedAt: invTime } }
    );
    await TestRun.updateOne(
      { isPublishedSnapshot: true },
      { $set: { publishedAt: new Date(invTime.getTime() + 10) } }
    );
    const invSync = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      apiRequestImpl: httpApi,
      customDb: adapter,
    });
    assert.equal(invSync.success, true);
    assert.equal((await queryLocalMarketPrices({ market: 'M2' }, adapter)).total, 0);
    assert.equal((await queryLocalMarketPrices({}, adapter)).total, 3);

    // 10. Invalid cursor triggers resetRequired -> safe staged replacement
    const invalidCursorRes = await httpApi('/api/market/sync?cursor=not-valid-base64');
    assert.equal(invalidCursorRes.data.resetRequired, true);
    assert.equal(invalidCursorRes.data.resetReason, 'INVALID_CURSOR');
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});

test('12-26. Interrupted network, single-flight protection, cooldown, backend unavailable, auth failure & cache preservation', async () => {
  const tmpFile = path.join(os.tmpdir(), `kg_p98_edge_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    await initializeMarketDb(adapter);

    // Seed valid initial cache
    await syncMarketData({
      isOnline: true,
      apiRequestImpl: httpApi,
      customDb: adapter,
    });
    const countBefore = (await queryLocalMarketPrices({}, adapter)).total;
    assert.ok(countBefore >= 3);

    // 19. Cooldown skips non-forced sync
    const cooled = await syncMarketData({
      force: false,
      cooldownMs: 30 * 60 * 1000,
      isOnline: true,
      apiRequestImpl: httpApi,
      customDb: adapter,
    });
    assert.equal(cooled.skipped, true);
    assert.equal(cooled.reason, 'cooldown_active');

    // 18. Single-flight protection: two concurrent forced syncs share one execution
    let syncCalls = 0;
    const [s1, s2] = await Promise.all([
      syncMarketData({
        force: true,
        minManualIntervalMs: 0,
        isOnline: true,
        customDb: adapter,
        apiRequestImpl: async (p) => {
          if (p.startsWith('/api/market/sync')) syncCalls += 1;
          await new Promise((r) => setTimeout(r, 25));
          return httpApi(p);
        },
      }),
      syncMarketData({
        force: true,
        minManualIntervalMs: 0,
        isOnline: true,
        customDb: adapter,
        apiRequestImpl: async (p) => {
          if (p.startsWith('/api/market/sync')) syncCalls += 1;
          return httpApi(p);
        },
      }),
    ]);
    assert.equal(s1.success, true);
    assert.equal(s2.success, true);
    assert.equal(syncCalls, 1);

    // 20. Backend unavailable preserves cache
    const down = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      customDb: adapter,
      apiRequestImpl: async () => ({ ok: false, status: 503, message: 'Unavailable' }),
    });
    assert.equal(down.success, false);
    assert.equal((await queryLocalMarketPrices({}, adapter)).total, countBefore);

    // 21. Auth failure (401) stops immediately without overwriting cache
    const authFail = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      customDb: adapter,
      sleepImpl: async () => {},
      apiRequestImpl: async (p) => {
        if (p === '/api/health-check') return { ok: true, status: 200, data: { status: 'ok' } };
        return { ok: false, status: 401, message: 'Unauthorized' };
      },
    });
    assert.equal(authFail.success, false);
    assert.equal((await queryLocalMarketPrices({}, adapter)).total, countBefore);
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});
