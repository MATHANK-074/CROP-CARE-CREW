require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const MarketPrice = require('../models/MarketPrice');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const { ingestNormalizedMarketData, getIncrementalMarketChanges } = require('../services/marketIngestionService');
const { queryMarketPrices, computeFreshnessDetails } = require('../services/marketQueryService');

test.before(async () => {
  const baseUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/agritech';
  const dbName = `kg_fresh_${Date.now().toString(36)}`;
  await mongoose.connect(baseUri, { dbName });
});

test.after(async () => {
  if (mongoose.connection?.db) {
    await mongoose.connection.db.dropDatabase().catch(() => {});
  }
  await mongoose.disconnect();
});

test('1. Newer 2026-12-25 Onion record at Sampath Nagar is selected over older 2026-12-23 record and synced incrementally', async () => {
  // Run 1: 2026-12-23 snapshot (4650 INR/quintal -> 46.50 INR/kg)
  const run1 = await ingestNormalizedMarketData({
    rawRecords: [
      {
        state: 'Tamil Nadu',
        district: 'Erode',
        market: 'Sampath Nagar(Uzhavar Sandhai )',
        commodity: 'Onion',
        variety: 'Bellary',
        grade: 'Local',
        arrival_date: '23/12/2026',
        min_price: '4500',
        max_price: '4800',
        modal_price: '4650',
      },
    ],
    isCompleteCollection: true,
  });
  assert.equal(run1.success, true);

  // Initial sync cursor after Run 1
  const sync1 = await getIncrementalMarketChanges({ limit: 50 });
  assert.equal(sync1.records.length, 1);
  assert.equal(sync1.records[0].modalPrice, 46.5);
  assert.equal(sync1.records[0].arrivalDateKey, '2026-12-23');

  // Run 2: 2026-12-25 snapshot (4400 INR/quintal -> 44.00 INR/kg)
  const run2 = await ingestNormalizedMarketData({
    rawRecords: [
      {
        state: 'Tamil Nadu',
        district: 'Erode',
        market: 'Sampath Nagar(Uzhavar Sandhai )',
        commodity: 'Onion',
        variety: 'Bellary',
        grade: 'Local',
        arrival_date: '25/12/2026',
        min_price: '4200',
        max_price: '4600',
        modal_price: '4400',
      },
    ],
    isCompleteCollection: true,
  });
  assert.equal(run2.success, true);

  // Incremental sync with cursor from Run 1 MUST return the new 2026-12-25 record
  const sync2 = await getIncrementalMarketChanges({ cursor: sync1.nextCursor, limit: 50 });
  assert.equal(sync2.records.length, 1);
  assert.equal(sync2.records[0].arrivalDateKey, '2026-12-25');
  assert.equal(sync2.records[0].modalPrice, 44);
  assert.equal(sync2.latestSourceArrivalDate, '2026-12-25');

  // Query for Sampath Nagar Onion must return 2026-12-25 (44 INR/kg) first
  const q = await queryMarketPrices({
    district: 'Erode',
    market: 'Sampath Nagar(Uzhavar Sandhai )',
    commodity: 'Onion',
    limit: 5,
  });
  assert.equal(q.records[0].arrivalDate, '2026-12-25');
  assert.equal(q.records[0].modalPrice, 44);
  assert.equal(q.records[0].priceUnit, 'INR/kg');
});

test('2. Asia/Kolkata freshness categories accurately distinguish today, yesterday, 2 days old, and older', () => {
  const now = new Date('2026-12-25T13:30:00.000Z'); // 19:00 IST on 2026-12-25
  assert.equal(
    computeFreshnessDetails({ arrivalDateKey: '2026-12-25', now }).freshnessCategory,
    'today'
  );
  assert.equal(
    computeFreshnessDetails({ arrivalDateKey: '2026-12-24', now }).freshnessCategory,
    'yesterday'
  );
  assert.equal(
    computeFreshnessDetails({ arrivalDateKey: '2026-12-23', now }).freshnessCategory,
    'two_days_old'
  );
  assert.equal(
    computeFreshnessDetails({ arrivalDateKey: '2026-12-20', now }).freshnessCategory,
    'older'
  );
});
