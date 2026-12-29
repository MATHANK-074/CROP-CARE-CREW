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
const {
  queryMarketPrices,
  getMarketOverview,
} = require('../services/marketQueryService');

const BUILD_DIR = path.resolve(
  'C:/Users/matha/.gemini/antigravity/brain/42aa73c4-f3a3-41a3-bf5a-fe00a8206983/scratch/mobile-market-build'
);

const {
  initializeMarketDb,
  queryLocalMarketPrices,
  upsertStagedMarketPrices,
} = require(path.join(BUILD_DIR, 'services/market/marketDb.native.js'));

const {
  syncMarketData,
  getMarketSyncStatusSnapshot,
} = require(path.join(BUILD_DIR, 'services/market/marketSyncClient.js'));

const ISOLATED_TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_market_phase99_test';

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

let conn = null;
let TestPrice = null;
let TestConflict = null;
let TestRun = null;
let models = null;
let server = null;
let baseUrl = '';
let totalBytesTransferred = 0;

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
  app.get('/api/market/overview', async (_req, res) => {
    res.json(await getMarketOverview(models));
  });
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
        priceUnit: r.priceUnit,
        unitVerified: r.unitVerified,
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
  if (server) await new Promise((resolve) => server.close(resolve));
  if (conn) {
    await conn.dropDatabase();
    await conn.close();
  }
});

async function measuredHttpApi(reqPath) {
  const r = await fetch(`${baseUrl}${reqPath}`);
  const text = await r.text();
  totalBytesTransferred += Buffer.byteLength(text, 'utf8');
  return { ok: r.ok, status: r.status, data: JSON.parse(text) };
}

test('End-to-End 7,197-record pipeline, farm_outbox coexistence, staging cleanup & measured payloads', async () => {
  const fixturePath = path.join(__dirname, 'fixtures', 'market', 'tamilnadu_market_prices.json');
  const rawText = fs.readFileSync(fixturePath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(rawText);
  const rawRecords = Array.isArray(parsed) ? parsed : parsed.records || [];
  assert.equal(rawRecords.length, 7197);

  // 1. Ingest full 7,197-record TN fixture into MongoDB
  const ingestRes = await ingestNormalizedMarketData({
    rawRecords,
    reportedSourceTotal: rawRecords.length,
    isCompleteCollection: true,
    models,
  });
  assert.equal(ingestRes.success, true);
  assert.equal(ingestRes.stats.insertedRecords, 6476);
  assert.equal(ingestRes.stats.exactDuplicatesRemoved, 721);

  // Measure backend query latency
  const tOverview = performance.now();
  const ov = await measuredHttpApi('/api/market/overview');
  const overviewMs = Math.round((performance.now() - tOverview) * 100) / 100;
  assert.equal(ov.data.availableDistricts.length, 37);
  assert.equal(ov.data.availableMarketsCount, 200);
  assert.equal(ov.data.availableCommoditiesCount, 84);

  const tmpFile = path.join(os.tmpdir(), `kg_e2e_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    // Seed existing farm_records & farm_outbox tables to prove coexistence
    adapter.execSync(`
      CREATE TABLE farm_records (userId TEXT, farmId TEXT, payload TEXT, updatedAt TEXT, isPending INTEGER, PRIMARY KEY (userId, farmId));
      CREATE TABLE farm_outbox (opId TEXT PRIMARY KEY, userId TEXT, farmId TEXT, opType TEXT, payload TEXT, status TEXT);
      INSERT INTO farm_records VALUES ('u1', 'f1', '{"name":"Erode Farm"}', '2026-12-23T00:00:00Z', 0);
      INSERT INTO farm_outbox VALUES ('op1', 'u1', 'f1', 'update_farm', '{}', 'pending');
    `);

    await initializeMarketDb(adapter);

    // Simulate orphaned staged rows from a terminated process
    await upsertStagedMarketPrices(
      [
        {
          recordKey: 'orphaned-row',
          sourceId: 'data.gov.in',
          sourceAttribution: 'Data.gov.in AGMARKNET',
          resourceId: '9ef84268-d588-465a-a308-a864a43d0070',
          productCategory: 'crop',
          marketPriceType: 'wholesale_mandi',
          state: 'Tamil Nadu',
          district: 'Erode',
          districtKey: 'erode',
          market: 'Orphan',
          marketKey: 'orphan',
          commodity: 'Turmeric',
          commodityKey: 'turmeric',
          variety: 'Finger',
          varietyKey: 'finger',
          grade: 'FAQ',
          minPrice: 1000,
          maxPrice: 2000,
          modalPrice: 1500,
          priceUnit: 'unverified',
          unitVerified: false,
          arrivalDate: '2026-12-23',
          arrivalDateRaw: '23/12/2026',
          cachedAt: '2026-12-23T00:00:00Z',
          revision: 1,
          snapshotRunId: 'crashed-snap',
        },
      ],
      'crashed-snap',
      adapter
    );

    // 2. Mobile initial sync (6,476 records)
    totalBytesTransferred = 0;
    const tInitSync = performance.now();
    const initSync = await syncMarketData({
      isOnline: true,
      limit: 100,
      maxPages: 100,
      apiRequestImpl: measuredHttpApi,
      customDb: adapter,
    });
    const initSyncMs = Math.round(performance.now() - tInitSync);
    const initialPayloadKB = Math.round(totalBytesTransferred / 1024);

    assert.equal(initSync.success, true);
    assert.equal(initSync.mode, 'initial');
    assert.equal(initSync.recordsDownloaded, 6476);

    // Verify orphaned staging table was cleaned up completely
    const stagedCount = adapter.getFirstSync('SELECT COUNT(*) as cnt FROM market_prices_staged;');
    assert.equal(stagedCount.cnt, 0);

    // Verify existing farm & outbox data untouched
    assert.equal(
      adapter.getFirstSync('SELECT COUNT(*) as cnt FROM farm_outbox WHERE status = ?;', ['pending']).cnt,
      1
    );

    // Verify offline query across all 6,476 records
    const offlineAll = await queryLocalMarketPrices({ limit: 25 }, adapter);
    assert.equal(offlineAll.total, 6476);

    const dbSizeAfterInitialKB = Math.round(fs.statSync(tmpFile).size / 1024);

    // 3. Controlled incremental update (5 new/changed records)
    await ingestNormalizedMarketData({
      rawRecords: Array.from({ length: 5 }, (_, idx) => ({
        state: 'Tamil Nadu',
        district: 'Erode',
        market: `IncTestMandi${idx + 1}`,
        commodity: 'Turmeric',
        variety: 'Finger',
        grade: 'FAQ',
        arrival_date: '23/12/2026',
        min_price: '11000',
        max_price: '13000',
        modal_price: '12500',
      })),
      isCompleteCollection: true,
      models,
    });

    totalBytesTransferred = 0;
    const incSync = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      apiRequestImpl: measuredHttpApi,
      customDb: adapter,
    });
    const incrementalPayloadKB = Math.round((totalBytesTransferred / 1024) * 100) / 100;
    assert.equal(incSync.success, true);
    assert.equal(incSync.mode, 'incremental');
    assert.equal(incSync.recordsDownloaded, 5);
    assert.equal((await queryLocalMarketPrices({}, adapter)).total, 6481);

    // 4. Repeated sync with no changes -> 0 records downloaded, stable DB size
    const dbSizeBeforeRepeatKB = Math.round(fs.statSync(tmpFile).size / 1024);
    totalBytesTransferred = 0;
    const repeatSync = await syncMarketData({
      force: true,
      minManualIntervalMs: 0,
      isOnline: true,
      apiRequestImpl: measuredHttpApi,
      customDb: adapter,
    });
    assert.equal(repeatSync.recordsDownloaded, 0);
    const dbSizeAfterRepeatKB = Math.round(fs.statSync(tmpFile).size / 1024);

    const status = await getMarketSyncStatusSnapshot({ isOnline: false, customDb: adapter });
    assert.equal(status.status, 'offline_with_cache');
    assert.equal(status.latestSourceMarketDate, '2026-12-23');

    console.log(
      `E2E_METRICS: ${JSON.stringify({
        overviewMs,
        initSyncMs,
        initialPayloadKB,
        incrementalPayloadKB,
        dbSizeAfterInitialKB,
        dbSizeBeforeRepeatKB,
        dbSizeAfterRepeatKB,
      })}`
    );
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});
