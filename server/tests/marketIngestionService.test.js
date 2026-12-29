const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');

const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const CropPrice = require('../models/CropPrice');
const {
  ingestNormalizedMarketData,
  getIncrementalMarketChanges,
} = require('../services/marketIngestionService');

const ISOLATED_TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_market_phase94_test';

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

test.before(async () => {
  conn = await mongoose.createConnection(ISOLATED_TEST_URI, {
    serverSelectionTimeoutMS: 3000,
  }).asPromise();
  await conn.dropDatabase();

  TestPrice = conn.model('MarketPrice', MarketPrice.schema);
  TestConflict = conn.model('MarketPriceConflict', MarketPriceConflict.schema);
  TestRun = conn.model('MarketCollectionRun', MarketCollectionRun.schema);
  await TestPrice.createIndexes();
  await TestConflict.createIndexes();
  await TestRun.createIndexes();
});

test.after(async () => {
  if (conn) {
    await conn.dropDatabase();
    await conn.close();
  }
});

test('1-6. Live MongoDB: First ingestion, repeated identical, concurrent dedup, multiple markets/varieties/grades, historical dates', async () => {
  await TestPrice.deleteMany({});
  await TestConflict.deleteMany({});
  await TestRun.deleteMany({});

  const models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
  };

  // 1. First ingestion
  const first = await ingestNormalizedMarketData({
    rawRecords: [
      makeRaw({ market: 'Erode', variety: 'Finger', grade: 'FAQ', arrival_date: '22/12/2026' }),
      makeRaw({ market: 'Gobichettipalayam', variety: 'Finger', grade: 'FAQ', arrival_date: '23/12/2026' }),
      makeRaw({ market: 'Erode', variety: 'Bulb', grade: 'Medium', arrival_date: '23/12/2026' }),
      makeRaw({ market: 'Erode', variety: 'Finger', grade: 'FAQ', arrival_date: '23/12/2026' }),
    ],
    models,
  });

  assert.equal(first.success, true);
  assert.equal(first.status, 'complete');
  assert.equal(first.isPublishedSnapshot, true);
  assert.equal(first.stats.insertedRecords, 4);
  assert.equal(await TestPrice.countDocuments({}), 4);

  // 2. Repeated identical ingestion -> 0 inserted, 4 unchanged
  const repeat = await ingestNormalizedMarketData({
    rawRecords: [
      makeRaw({ market: 'Erode', variety: 'Finger', grade: 'FAQ', arrival_date: '22/12/2026' }),
      makeRaw({ market: 'Gobichettipalayam', variety: 'Finger', grade: 'FAQ', arrival_date: '23/12/2026' }),
      makeRaw({ market: 'Erode', variety: 'Bulb', grade: 'Medium', arrival_date: '23/12/2026' }),
      makeRaw({ market: 'Erode', variety: 'Finger', grade: 'FAQ', arrival_date: '23/12/2026' }),
    ],
    models,
  });

  assert.equal(repeat.success, true);
  assert.equal(repeat.stats.insertedRecords, 0);
  assert.equal(repeat.stats.unchangedRecords, 4);
  assert.equal(await TestPrice.countDocuments({}), 4);

  // 3. Concurrent duplicate ingestion -> no duplicate key failure or duplicate docs
  const [c1, c2] = await Promise.all([
    ingestNormalizedMarketData({
      rawRecords: [makeRaw({ market: 'Sathyamangalam', arrival_date: '23/12/2026' })],
      models,
    }),
    ingestNormalizedMarketData({
      rawRecords: [makeRaw({ market: 'Sathyamangalam', arrival_date: '23/12/2026' })],
      models,
    }),
  ]);
  assert.equal(c1.success, true);
  assert.equal(c2.success, true);
  assert.equal(await TestPrice.countDocuments({ market: 'Sathyamangalam' }), 1);
});

test('7 & 8. Live MongoDB: Conflicting price preservation and verified correction revision', async () => {
  await TestPrice.deleteMany({});
  await TestConflict.deleteMany({});
  await TestRun.deleteMany({});

  const models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
  };

  await ingestNormalizedMarketData({
    rawRecords: [makeRaw({ modal_price: '12400' })],
    models,
  });

  // 7. Conflicting price without verified correction -> preserved, conflict logged
  const conflictRun = await ingestNormalizedMarketData({
    rawRecords: [makeRaw({ modal_price: '12900' })],
    allowVerifiedCorrection: false,
    models,
  });
  assert.equal(conflictRun.stats.conflicts, 1);
  assert.equal(conflictRun.stats.revisedRecords, 0);
  const docAfterConflict = await TestPrice.findOne({}).lean();
  assert.equal(docAfterConflict.modalPrice, 124);
  assert.equal(docAfterConflict.hasConflict, true);
  assert.equal(await TestConflict.countDocuments({}), 1);

  // 8. Verified correction revision -> revision incremented, history retained
  const revRun = await ingestNormalizedMarketData({
    rawRecords: [makeRaw({ modal_price: '12600' })],
    allowVerifiedCorrection: true,
    models,
  });
  assert.equal(revRun.stats.revisedRecords, 1);
  const docAfterRev = await TestPrice.findOne({}).lean();
  assert.equal(docAfterRev.modalPrice, 126);
  assert.equal(docAfterRev.revision, 2);
  assert.equal(docAfterRev.revisionHistory.length, 1);
  assert.equal(docAfterRev.revisionHistory[0].modalPrice, 124);
});

test('9, 10, 11, 13, 15, 16 & 17. Live MongoDB: Invalid isolation, partial/failed snapshot safety, incremental cursor, raw & unit preservation', async () => {
  await TestPrice.deleteMany({});
  await TestConflict.deleteMany({});
  await TestRun.deleteMany({});

  const models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
  };

  // Complete snapshot #1
  const pub1 = await ingestNormalizedMarketData({
    rawRecords: [
      makeRaw({ market: 'M1' }),
      makeRaw({ market: 'M2' }),
      makeRaw({ modal_price: 'invalid' }), // invalid isolated
    ],
    isCompleteCollection: true,
    models,
  });
  assert.equal(pub1.stats.rejectedCount, 1);
  assert.equal(pub1.stats.insertedRecords, 2);
  assert.equal(pub1.isPublishedSnapshot, true);

  // Partial collection must NOT become published snapshot
  const partial = await ingestNormalizedMarketData({
    rawRecords: [makeRaw({ market: 'M3' })],
    isCompleteCollection: false,
    incompleteReason: 'max_pages_reached',
    models,
  });
  assert.equal(partial.status, 'partial');
  assert.equal(partial.isPublishedSnapshot, false);

  const activePublished = await TestRun.findOne({ isPublishedSnapshot: true }).lean();
  assert.equal(activePublished.runId, pub1.runId);

  // Partial run must NOT leak into incremental changes
  const beforePub2 = await getIncrementalMarketChanges({ limit: 2, PriceModel: TestPrice, RunModel: TestRun });
  assert.equal(beforePub2.records.length, 2);
  assert.equal(beforePub2.hasMore, false);

  // Complete snapshot #2 publishes M3
  const pub2 = await ingestNormalizedMarketData({
    rawRecords: [makeRaw({ market: 'M3' })],
    isCompleteCollection: true,
    models,
  });
  assert.equal(pub2.isPublishedSnapshot, true);

  // Incremental cursor pagination with tie-breaking
  const page1 = await getIncrementalMarketChanges({ limit: 2, PriceModel: TestPrice, RunModel: TestRun });
  assert.equal(page1.records.length, 2);
  assert.equal(page1.hasMore, true);
  const page2 = await getIncrementalMarketChanges({
    cursor: page1.nextCursor,
    limit: 2,
    PriceModel: TestPrice,
    RunModel: TestRun,
  });
  assert.equal(page2.records.length, 1);
  assert.equal(page2.hasMore, false);

  // Verify raw preservation and verified AGMARKNET unit normalization (INR/quintal -> INR/kg)
  const stored = page1.records[0];
  assert.equal(stored.priceUnit, 'INR/kg');
  assert.equal(stored.unitVerified, true);
  assert.equal(stored.raw.arrival_date, '23/12/2026');
  assert.equal(stored.raw.modal_price, '12400');
});

test('12. Mocked DB write interruption sets interrupted status and never publishes snapshot', async () => {
  const runs = [];
  const fakeModels = {
    MarketPrice: {
      find: () => ({ lean: async () => [] }),
      bulkWrite: async () => {
        throw new Error('Simulated disk write interruption');
      },
    },
    MarketPriceConflict: { insertMany: async () => {} },
    MarketCollectionRun: {
      create: async (doc) => runs.push({ ...doc }),
      updateOne: async (_filter, update) => {
        Object.assign(runs[0], update.$set);
      },
      updateMany: async () => {},
    },
  };

  const res = await ingestNormalizedMarketData({
    rawRecords: [makeRaw()],
    models: fakeModels,
  });

  assert.equal(res.success, false);
  assert.equal(res.status, 'interrupted');
  assert.equal(res.isPublishedSnapshot, false);
  assert.equal(runs[0].isPublishedSnapshot, false);
});

test('14. Legacy CropPrice schema remains untouched and compatible', () => {
  assert.ok(CropPrice.schema.path('crop_name'));
  assert.ok(CropPrice.schema.path('city'));
  assert.ok(CropPrice.schema.path('date'));
});

test('Actual 7,197-record Tamil Nadu fixture ingestion into isolated MongoDB', async () => {
  const fixturePath = path.join(__dirname, 'fixtures', 'market', 'tamilnadu_market_prices.json');
  assert.equal(fs.existsSync(fixturePath), true);

  await TestPrice.deleteMany({});
  await TestConflict.deleteMany({});
  await TestRun.deleteMany({});

  const models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
  };

  const rawText = fs.readFileSync(fixturePath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(rawText);
  const rawRecords = Array.isArray(parsed) ? parsed : parsed.records || [];

  const run1 = await ingestNormalizedMarketData({
    rawRecords,
    reportedSourceTotal: rawRecords.length,
    isCompleteCollection: true,
    models,
  });

  assert.equal(run1.success, true);
  assert.equal(run1.stats.rawCount, 7197);
  assert.equal(run1.stats.exactDuplicatesRemoved, 721);
  assert.equal(run1.stats.insertedRecords, 6476);
  assert.equal(run1.stats.conflicts, 0);
  assert.equal(run1.stats.rejectedCount, 0);
  assert.equal(await TestPrice.countDocuments({}), 6476);

  // Re-ingest exact same 7,197 records -> 0 inserted, 6,476 unchanged
  const run2 = await ingestNormalizedMarketData({
    rawRecords,
    reportedSourceTotal: rawRecords.length,
    isCompleteCollection: true,
    models,
  });
  assert.equal(run2.success, true);
  assert.equal(run2.stats.insertedRecords, 0);
  assert.equal(run2.stats.unchangedRecords, 6476);
  assert.equal(await TestPrice.countDocuments({}), 6476);
});
