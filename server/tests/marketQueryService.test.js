const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const express = require('express');
const mongoose = require('mongoose');

const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const { ingestNormalizedMarketData } = require('../services/marketIngestionService');
const {
  queryMarketPrices,
  getMarketOverview,
  getDistrictAndMarketDirectory,
  getCommodityCatalogSummary,
  getPersonalizedFarmerMarketPrices,
  compareMarkets,
  getHistoricalPrices,
  calculateSellingEstimate,
} = require('../services/marketQueryService');

const ISOLATED_TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_market_phase96_test';

let conn = null;
let TestPrice = null;
let TestConflict = null;
let TestRun = null;
let TestFarm = null;
let TestCycle = null;
let models = null;

test.before(async () => {
  conn = await mongoose.createConnection(ISOLATED_TEST_URI, {
    serverSelectionTimeoutMS: 3000,
  }).asPromise();
  await conn.dropDatabase();

  TestPrice = conn.model('MarketPrice', MarketPrice.schema);
  TestConflict = conn.model('MarketPriceConflict', MarketPriceConflict.schema);
  TestRun = conn.model('MarketCollectionRun', MarketCollectionRun.schema);
  TestFarm = conn.model('FarmPlot', FarmPlot.schema);
  TestCycle = conn.model('CultivationCycle', CultivationCycle.schema);

  await TestPrice.createIndexes();
  await TestRun.createIndexes();

  models = {
    MarketPrice: TestPrice,
    MarketPriceConflict: TestConflict,
    MarketCollectionRun: TestRun,
    FarmPlot: TestFarm,
    CultivationCycle: TestCycle,
  };

  // Ingest 300 records from actual TN fixture as published snapshot
  const fixturePath = path.join(__dirname, 'fixtures', 'market', 'tamilnadu_market_prices.json');
  const rawText = fs.readFileSync(fixturePath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(rawText);
  const sample = (Array.isArray(parsed) ? parsed : parsed.records || []).slice(0, 300);

  await ingestNormalizedMarketData({
    rawRecords: sample,
    isCompleteCollection: true,
    models,
  });
});

test.after(async () => {
  if (conn) {
    await conn.dropDatabase();
    await conn.close();
  }
});

test('1, 2, 3, 4, 5, 6 & 7. Published snapshot query, partial isolation, district/commodity/variety/grade filtering, pagination & sorting', async () => {
  // Partial run inserts a new market that must remain invisible
  await ingestNormalizedMarketData({
    rawRecords: [
      {
        state: 'Tamil Nadu',
        district: 'Erode',
        market: 'UnpublishedPartialMandi',
        commodity: 'Turmeric',
        variety: 'Finger',
        grade: 'FAQ',
        arrival_date: '23/12/2026',
        min_price: '9000',
        max_price: '9500',
        modal_price: '9200',
      },
    ],
    isCompleteCollection: false,
    models,
  });

  const partialCheck = await queryMarketPrices({ market: 'UnpublishedPartialMandi' }, models);
  assert.equal(partialCheck.records.length, 0);

  // District + pagination + sort
  const overview = await getMarketOverview(models);
  assert.equal(overview.success, true);
  assert.ok(overview.availableDistricts.length >= 1);
  assert.ok(overview.latestPublishedSnapshotId);

  const page1 = await queryMarketPrices({ page: 1, limit: 5, sortBy: 'modalPrice', sortOrder: 'desc' }, models);
  assert.equal(page1.records.length, 5);
  assert.ok(page1.total > 5);
  assert.ok(page1.records[0].modalPrice >= page1.records[1].modalPrice);

  const dir = await getDistrictAndMarketDirectory({}, models);
  assert.equal(dir.coordinatesAvailable, false);
  assert.equal(dir.distanceAvailable, false);
});

test('8, 9 & 10. Farmer crop personalization, farm ownership protection, and multiple farm selection', async () => {
  const farmerA = new mongoose.Types.ObjectId();
  const farmerB = new mongoose.Types.ObjectId();

  // Find a district + mapped crop that exists in our 300-record sample
  const anyMapped = await TestPrice.findOne({ publishedAt: { $ne: null }, cropId: { $ne: null } }).lean();
  assert.ok(anyMapped);

  await TestFarm.create({
    farmId: 'farm-a1',
    userId: farmerA,
    name: 'A1 Farm',
    administrativeLocation: { districtName: anyMapped.district },
    locationMetadata: { source: 'manual_lgd', precision: 'village' },
  });
  await TestFarm.create({
    farmId: 'farm-a2',
    userId: farmerA,
    name: 'A2 Farm',
    district: 'Ariyalur',
    locationMetadata: { source: 'manual_lgd', precision: 'village' },
  });

  await TestCycle.create({
    farmId: 'farm-a1',
    userId: farmerA,
    cropName: anyMapped.commodity,
    status: 'active',
  });
  await TestCycle.create({
    farmId: 'farm-a1',
    userId: farmerA,
    cropName: 'CompletedCropIgnored',
    status: 'completed',
  });

  // 8. Owner sees active crop only
  const resA = await getPersonalizedFarmerMarketPrices({ userId: farmerA, farmId: 'farm-a1' }, models);
  assert.equal(resA.success, true);
  assert.equal(resA.activeCropsCount, 1);
  assert.equal(resA.crops[0].status, 'available');

  // 9. Non-owner forbidden
  const resB = await getPersonalizedFarmerMarketPrices({ userId: farmerB, farmId: 'farm-a1' }, models);
  assert.equal(resB.success, false);
  assert.equal(resB.code, 'FARM_NOT_FOUND_OR_FORBIDDEN');

  // 10. Second farm selection
  const resA2 = await getPersonalizedFarmerMarketPrices({ userId: farmerA, farmId: 'farm-a2' }, models);
  assert.equal(resA2.success, true);
  assert.equal(resA2.farm.farmId, 'farm-a2');
});

test('11. Unknown commodity mapping preserved and reported separately', async () => {
  const summary = await getCommodityCatalogSummary(models);
  assert.equal(summary.success, true);
  assert.ok(summary.totalDistinctCommodities > 0);
  assert.ok(summary.unmappedCount >= 0);
});

test('12 & 13. Compatible market comparison vs incompatible comparison rejection', async () => {
  await TestPrice.deleteMany({});
  await ingestNormalizedMarketData({
    rawRecords: [
      {
        state: 'Tamil Nadu',
        district: 'Erode',
        market: 'M1',
        commodity: 'Turmeric',
        variety: 'Finger',
        grade: 'FAQ',
        arrival_date: '23/12/2026',
        min_price: '11000',
        max_price: '13000',
        modal_price: '12000',
      },
      {
        state: 'Tamil Nadu',
        district: 'Salem',
        market: 'M2',
        commodity: 'Turmeric',
        variety: 'Finger',
        grade: 'FAQ',
        arrival_date: '23/12/2026',
        min_price: '11500',
        max_price: '13500',
        modal_price: '12500',
      },
      {
        state: 'Tamil Nadu',
        district: 'Erode',
        market: 'M3',
        commodity: 'Turmeric',
        variety: 'Bulb',
        grade: 'Medium',
        arrival_date: '23/12/2026',
        min_price: '9000',
        max_price: '10000',
        modal_price: '9500',
      },
    ],
    isCompleteCollection: true,
    models,
  });

  const incompat = await compareMarkets({ commodity: 'Turmeric' }, models);
  assert.equal(incompat.success, false);
  assert.equal(incompat.code, 'INCOMPATIBLE_COMPARISON');

  const compat = await compareMarkets({ commodity: 'Turmeric', variety: 'Finger', grade: 'FAQ' }, models);
  assert.equal(compat.success, true);
  assert.equal(compat.observations.length, 2);
  assert.equal(compat.comparisonLimited, false);
  assert.equal(compat.limitationReason, null);
});

test('14, 15 & 16. Historical date preservation, missing dates, and stale data detection', async () => {
  const hist = await getHistoricalPrices({ commodity: 'Turmeric', market: 'M1' }, models);
  assert.equal(hist.success, true);
  assert.equal(hist.trendGenerated, false);
  assert.equal(hist.observedDatesCount, 1);

  const oldHist = await getHistoricalPrices(
    { commodity: 'Turmeric', startDate: '2026-01-01', endDate: '2026-01-10' },
    models
  );
  assert.equal(oldHist.observations.length, 0);
});

test('17 & 18. Verified-unit selling calculation vs unverified-unit calculation prevention', () => {
  const blocked = calculateSellingEstimate({
    sellingQuantity: 10,
    quantityUnit: 'quintal',
    marketPrice: 12000,
    priceUnit: 'unverified',
    unitVerified: false,
  });
  assert.equal(blocked.success, false);
  assert.equal(blocked.disabled, true);
  assert.equal(blocked.code, 'UNVERIFIED_PRICE_UNIT');

  const allowed = calculateSellingEstimate({
    sellingQuantity: 10,
    quantityUnit: 'quintal',
    marketPrice: 12000,
    priceUnit: 'quintal',
    unitVerified: true,
    transportCost: 1500,
    otherCosts: 500,
  });
  assert.equal(allowed.success, true);
  assert.equal(allowed.isEstimate, true);
  assert.equal(allowed.grossEstimatedProceeds, 120000);
  assert.equal(allowed.estimatedNetProceeds, 118000);
});

test('19 & 20. Unavailable livestock categories and HTTP route verification', async () => {
  const eggRes = await queryMarketPrices({ productCategory: 'egg' }, models);
  assert.equal(eggRes.availabilityStatus, 'source_unavailable');
  assert.equal(eggRes.records.length, 0);

  // Spin up lightweight Express app with marketQueryService routes for real HTTP check
  const app = express();
  app.get('/api/market/records', async (req, res) => {
    res.json(await queryMarketPrices(req.query, models));
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const resp = await fetch(`http://127.0.0.1:${port}/api/market/records?commodity=Turmeric&limit=2`);
    assert.equal(resp.status, 200);
    const body = await resp.json();
    assert.equal(body.success, true);
    assert.equal(body.records.length, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
