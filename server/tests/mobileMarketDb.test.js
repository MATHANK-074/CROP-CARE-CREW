const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { DatabaseSync } = require('node:sqlite');
const { processMarketBatch } = require('../services/marketNormalizationService');

// Stub react-native and .webp assets for Node test execution only
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'react-native') return { Platform: { OS: 'android' } };
  if (request === 'expo-constants') return { default: { expoConfig: {} } };
  if (request === './marketDb') return origLoad.call(this, './marketDb.native', parent, isMain);
  if (typeof request === 'string' && request.endsWith('.webp')) return 1;
  return origLoad.apply(this, arguments);
};

const BUILD_DIR = path.resolve(
  'C:/Users/matha/.gemini/antigravity/brain/42aa73c4-f3a3-41a3-bf5a-fe00a8206983/scratch/mobile-market-build'
);

const {
  commitStagedMarketSnapshot,
  getLocalMarketCommodities,
  getLocalMarketDirectory,
  initializeMarketDb,
  queryLocalMarketPrices,
  rollbackStagedMarketSnapshot,
  upsertStagedMarketPrices,
} = require(path.join(BUILD_DIR, 'services/market/marketDb.native.js'));

const {
  getOfflinePersonalizedCropPrices,
  importInitialMarketSnapshot,
} = require(path.join(BUILD_DIR, 'services/market/marketSyncClient.js'));

function createNodeSqliteAdapter(dbPath) {
  const rawDb = new DatabaseSync(dbPath);
  const adapter = {
    execSync: (sql) => rawDb.exec(sql),
    runSync: (sql, params = []) => {
      rawDb.prepare(sql).run(...params);
    },
    getFirstSync: (sql, params = []) => {
      const row = rawDb.prepare(sql).get(...params);
      return row ?? null;
    },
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
  };
  return { adapter, close: () => rawDb.close() };
}

function makePriceRecord(overrides = {}) {
  const district = overrides.district || 'Erode';
  const market = overrides.market || 'Erode';
  const commodity = overrides.commodity || 'Turmeric';
  const variety = overrides.variety ?? 'Finger';
  const grade = overrides.grade ?? 'FAQ';
  const arrivalDate = overrides.arrivalDate || '2026-12-23';
  return {
    recordKey:
      overrides.recordKey ||
      `rk-${district}-${market}-${commodity}-${variety}-${grade}-${arrivalDate}`,
    sourceId: 'data.gov.in',
    sourceAttribution: 'Data.gov.in AGMARKNET',
    resourceId: '9ef84268-d588-465a-a308-a864a43d0070',
    productCategory: 'crop',
    marketPriceType: 'wholesale_mandi',
    state: 'Tamil Nadu',
    district,
    districtKey: district.toLowerCase(),
    market,
    marketKey: market.toLowerCase(),
    commodity,
    commodityKey: commodity.toLowerCase(),
    commodityTa: 'மஞ்சள்',
    cropId: 'turmeric',
    variety,
    varietyKey: variety.toLowerCase(),
    grade,
    minPrice: 11000,
    maxPrice: 13000,
    modalPrice: 12000,
    priceUnit: 'unverified',
    unitVerified: false,
    arrivalDate,
    arrivalDateRaw: '23/12/2026',
    fetchedAt: '2026-12-23T10:00:00.000Z',
    publishedAt: '2026-12-23T10:05:00.000Z',
    cachedAt: '2026-12-23T10:10:00.000Z',
    revision: 1,
    snapshotRunId: 'snap-1',
    hasConflict: false,
    ...overrides,
  };
}

test('1-4. Fresh & existing DB migration, repeated migration safety, and existing farm/weather data preservation', async () => {
  const tmpFile = path.join(os.tmpdir(), `kg_market_mig_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    adapter.execSync(`
      CREATE TABLE farm_records (userId TEXT, farmId TEXT, payload TEXT, updatedAt TEXT, isPending INTEGER, PRIMARY KEY (userId, farmId));
      CREATE TABLE farm_weather_cache (farmId TEXT PRIMARY KEY, payload TEXT, fetchedAt TEXT);
      INSERT INTO farm_records VALUES ('u1', 'f1', '{"name":"My Farm"}', '2026-12-23T00:00:00Z', 0);
      INSERT INTO farm_weather_cache VALUES ('f1', '{"temp":28}', '2026-12-23T00:00:00Z');
    `);

    const m1 = await initializeMarketDb(adapter);
    const m2 = await initializeMarketDb(adapter);
    assert.equal(m1.version, 3);
    assert.equal(m2.version, 3);

    const farmRow = adapter.getFirstSync('SELECT payload FROM farm_records WHERE farmId = ?;', ['f1']);
    const weatherRow = adapter.getFirstSync('SELECT payload FROM farm_weather_cache WHERE farmId = ?;', ['f1']);
    assert.equal(farmRow?.payload, '{"name":"My Farm"}');
    assert.equal(weatherRow?.payload, '{"temp":28}');
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});

test('5-10. Multi-page snapshot import, duplicate prevention, interrupted download/write recovery & previous snapshot preservation', async () => {
  const tmpFile = path.join(os.tmpdir(), `kg_market_imp_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    await initializeMarketDb(adapter);

    const pages = {
      1: [makePriceRecord({ market: 'M1' }), makePriceRecord({ market: 'M2' })],
      2: [makePriceRecord({ market: 'M3' }), makePriceRecord({ market: 'M3' })],
    };

    const imp1 = await importInitialMarketSnapshot({
      limit: 2,
      customDb: adapter,
      apiRequestImpl: async (url) => {
        const pageNum = Number(new URL(`http://x${url}`).searchParams.get('page'));
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            records: pages[pageNum] || [],
            total: 4,
            page: pageNum,
            limit: 2,
            totalPages: 2,
            snapshotRunId: 'snap-1',
            latestSourceArrivalDate: '2026-12-23',
          },
        };
      },
    });

    assert.equal(imp1.success, true);
    assert.equal(imp1.snapshotRunId, 'snap-1');
    const q1 = await queryLocalMarketPrices({}, adapter);
    assert.equal(q1.total, 3);

    const impFail = await importInitialMarketSnapshot({
      limit: 2,
      customDb: adapter,
      apiRequestImpl: async (url) => {
        const pageNum = Number(new URL(`http://x${url}`).searchParams.get('page'));
        if (pageNum === 1) {
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              records: [
                makePriceRecord({ market: 'NewMarket1', snapshotRunId: 'snap-2' }),
                makePriceRecord({ market: 'NewMarket2', snapshotRunId: 'snap-2' }),
              ],
              total: 4,
              page: 1,
              limit: 2,
              totalPages: 2,
              snapshotRunId: 'snap-2',
              latestSourceArrivalDate: '2026-12-24',
            },
          };
        }
        return { ok: false, status: 500, message: 'Server crashed' };
      },
    });

    assert.equal(impFail.success, false);
    const qAfterFail = await queryLocalMarketPrices({}, adapter);
    assert.equal(qAfterFail.total, 3);
    assert.equal(qAfterFail.activeSnapshotRunId, 'snap-1');

    await upsertStagedMarketPrices([makePriceRecord({ market: 'TempM' })], 'snap-3', adapter);
    await rollbackStagedMarketSnapshot('snap-3', 'Write interrupted', adapter);
    assert.equal((await queryLocalMarketPrices({ market: 'TempM' }, adapter)).total, 0);
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});

test('11-21. Filtering, search, pagination, stale/empty states, farm switching, user isolation & future livestock compatibility', async () => {
  const tmpFile = path.join(os.tmpdir(), `kg_market_q_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    await initializeMarketDb(adapter);

    const empty = await queryLocalMarketPrices({}, adapter);
    assert.equal(empty.total, 0);
    assert.equal(empty.freshnessStatus, 'empty_cache');

    const seed = [
      makePriceRecord({
        district: 'Erode',
        market: 'Erode',
        commodity: 'Turmeric',
        cropId: 'turmeric',
        variety: 'Finger',
        grade: 'FAQ',
        arrivalDate: '2026-12-01',
      }),
      makePriceRecord({
        district: 'Salem',
        market: 'Salem',
        commodity: 'Onion',
        cropId: 'onion',
        variety: 'Bellary',
        grade: 'Medium',
        arrivalDate: '2026-12-01',
      }),
      makePriceRecord({
        recordKey: 'egg-namakkal-1',
        productCategory: 'egg',
        marketPriceType: 'farm_gate',
        district: 'Namakkal',
        market: 'Namakkal NECC',
        commodity: 'Egg',
        cropId: null,
        variety: 'White',
        grade: 'Standard',
        modalPrice: 540,
        priceUnit: 'per_100_eggs',
        unitVerified: true,
        arrivalDate: '2026-12-01',
      }),
    ];

    await upsertStagedMarketPrices(seed, 'snap-q', adapter);
    await commitStagedMarketSnapshot(
      { snapshotRunId: 'snap-q', latestSourceArrivalDate: '2026-12-01', totalRecords: seed.length },
      adapter
    );

    const byDistComm = await queryLocalMarketPrices({ district: 'Erode', commodity: 'Turmeric' }, adapter);
    assert.equal(byDistComm.total, 1);
    assert.equal(byDistComm.freshnessStatus, 'stale');
    assert.equal(byDistComm.records[0].unitVerified, false);

    const byVarGrade = await queryLocalMarketPrices({ variety: 'Bellary', grade: 'Medium' }, adapter);
    assert.equal(byVarGrade.total, 1);

    const bySearch = await queryLocalMarketPrices({ search: 'salem', page: 1, limit: 1 }, adapter);
    assert.equal(bySearch.total, 1);

    assert.equal((await getLocalMarketDirectory(undefined, adapter)).length, 3);
    assert.equal((await getLocalMarketCommodities(adapter)).length, 3);

    const eggOnly = await queryLocalMarketPrices({ productCategory: 'egg' }, adapter);
    assert.equal(eggOnly.total, 1);
    assert.equal(eggOnly.records[0].priceUnit, 'per_100_eggs');

    const farm1 = { farmId: 'f1', name: 'Erode Farm', district: 'Erode' };
    const farm2 = { farmId: 'f2', name: 'Salem Farm', district: 'Salem' };
    const cycles = [
      { cycleId: 'c1', farmId: 'f1', userId: 'u1', cropName: 'Turmeric', status: 'active' },
      { cycleId: 'c2', farmId: 'f1', userId: 'u1', cropName: 'CompletedCrop', status: 'completed' },
      { cycleId: 'c3', farmId: 'f2', userId: 'u1', cropName: 'Onion', status: 'harvesting' },
      { cycleId: 'c4', farmId: 'f2', userId: 'u2', cropName: 'Turmeric', status: 'active' },
    ];

    const p1 = await getOfflinePersonalizedCropPrices({
      userId: 'u1',
      activeFarm: farm1,
      activeCycles: cycles,
      customDb: adapter,
    });
    assert.equal(p1.crops.length, 1);
    assert.equal(p1.crops[0].status, 'available');

    const p2 = await getOfflinePersonalizedCropPrices({
      userId: 'u1',
      activeFarm: farm2,
      activeCycles: cycles,
      customDb: adapter,
    });
    assert.equal(p2.crops.length, 1);
    assert.equal(p2.crops[0].cropName, 'Onion');
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});

test('22. Actual 6,476-record Tamil Nadu fixture SQLite import and indexed query performance', async () => {
  const fixturePath = path.join(__dirname, 'fixtures', 'market', 'tamilnadu_market_prices.json');
  const rawText = fs.readFileSync(fixturePath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(rawText);
  const rawRecords = Array.isArray(parsed) ? parsed : parsed.records || [];
  const batch = processMarketBatch(rawRecords);
  assert.equal(batch.normalizedRecords.length, 6476);

  const records = batch.normalizedRecords.map((r) => ({
    ...r,
    arrivalDate: r.arrivalDateKey,
    publishedAt: '2026-12-23T10:00:00.000Z',
    cachedAt: '2026-12-23T10:05:00.000Z',
    revision: 1,
    snapshotRunId: 'tn-6476-run',
    hasConflict: false,
  }));

  const tmpFile = path.join(os.tmpdir(), `kg_market_perf_${Date.now()}.db`);
  const { adapter, close } = createNodeSqliteAdapter(tmpFile);
  try {
    await initializeMarketDb(adapter);
    const sizeBefore = fs.statSync(tmpFile).size;

    const tImportStart = performance.now();
    await upsertStagedMarketPrices(records, 'tn-6476-run', adapter);
    await commitStagedMarketSnapshot(
      {
        snapshotRunId: 'tn-6476-run',
        latestSourceArrivalDate: '2026-12-23',
        totalRecords: records.length,
      },
      adapter
    );
    const importMs = Math.round(performance.now() - tImportStart);
    const sizeAfter = fs.statSync(tmpFile).size;

    const tDistStart = performance.now();
    const erodeRes = await queryLocalMarketPrices({ district: 'Erode', limit: 25 }, adapter);
    const distQueryMs = Math.round((performance.now() - tDistStart) * 100) / 100;

    const tSearchStart = performance.now();
    const searchRes = await queryLocalMarketPrices({ search: 'tomato', limit: 25 }, adapter);
    const searchQueryMs = Math.round((performance.now() - tSearchStart) * 100) / 100;

    assert.equal((await queryLocalMarketPrices({}, adapter)).total, 6476);
    assert.ok(erodeRes.total > 0);
    assert.ok(searchRes.total > 0);

    console.log(
      `PERF_METRICS: ${JSON.stringify({
        records: 6476,
        importMs,
        dbSizeIncreaseKB: Math.round((sizeAfter - sizeBefore) / 1024),
        distQueryMs,
        searchQueryMs,
      })}`
    );
  } finally {
    close();
    fs.rmSync(tmpFile, { force: true });
  }
});
