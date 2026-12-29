const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const BUILD_DIR = path.resolve(
  'C:/Users/matha/.gemini/antigravity/brain/42aa73c4-f3a3-41a3-bf5a-fe00a8206983/scratch/mobile-market-build'
);

const {
  computeQuantityInKg,
  computeMarketProceeds,
  computeComparisonSummary,
  computeProceedsDifference,
  filterCompatibleObservations,
  sortComparisonRecords,
} = require(path.join(BUILD_DIR, 'utils/marketComparisonEngine.js'));

function makeObs(overrides = {}) {
  return {
    recordKey: `k-${overrides.market || 'A'}`,
    sourceId: 'data.gov.in',
    sourceAttribution: 'Data.gov.in AGMARKNET',
    resourceId: '9ef84268-d588-465a-a308-a864a43d0070',
    productCategory: 'crop',
    marketPriceType: 'wholesale_mandi',
    state: 'Tamil Nadu',
    district: 'Erode',
    districtKey: 'erode',
    market: 'Market A',
    marketKey: 'market a',
    commodity: 'Onion',
    commodityKey: 'onion',
    variety: 'Bellary',
    varietyKey: 'bellary',
    grade: 'FAQ',
    minPrice: 40,
    maxPrice: 45,
    modalPrice: 42.5,
    priceUnit: 'INR/kg',
    displayUnit: 'INR/kg',
    unitVerified: true,
    arrivalDate: '2026-12-23',
    arrivalDateRaw: '23/12/2026',
    cachedAt: '2026-12-24T00:00:00Z',
    revision: 1,
    snapshotRunId: 'run-1',
    ...overrides,
  };
}

test('1. Deterministic comparison and selling proceeds for Market A (42.50/kg) and Market B (32.50/kg) at 100 kg', () => {
  const mA = makeObs({ market: 'Market A', marketKey: 'market a', modalPrice: 42.5 });
  const mB = makeObs({ market: 'Market B', marketKey: 'market b', modalPrice: 32.5 });

  const compatible = filterCompatibleObservations({
    records: [mA, mB],
    variety: 'Bellary',
    grade: 'FAQ',
    arrivalDate: '2026-12-23',
    districtScope: 'my_district',
    myDistrict: 'Erode',
  });
  assert.equal(compatible.length, 2);

  const summary = computeComparisonSummary(compatible);
  assert.equal(summary.highestPrice, 42.5);
  assert.equal(summary.lowestPrice, 32.5);
  assert.equal(summary.priceDifference, 10);
  assert.equal(summary.marketCount, 2);
  assert.equal(summary.allEqual, false);

  const qtyKg = computeQuantityInKg('100', 'kg');
  assert.equal(qtyKg, 100);

  const pA = computeMarketProceeds({ record: mA, quantityInKg: qtyKg });
  const pB = computeMarketProceeds({ record: mB, quantityInKg: qtyKg });
  assert.equal(pA.grossProceeds, 4250);
  assert.equal(pB.grossProceeds, 3250);
  assert.equal(computeProceedsDifference([pA, pB]), 1000);
});

test('2. Quintal input converts accurately and distinguishes unknown vs explicit zero expenses', () => {
  const mA = makeObs({ modalPrice: 42.5 });
  const qtyKg = computeQuantityInKg('1.5', 'quintal');
  assert.equal(qtyKg, 150);

  const noExpense = computeMarketProceeds({ record: mA, quantityInKg: qtyKg });
  assert.equal(noExpense.hasAnyCostEntered, false);
  assert.equal(noExpense.netProceeds, null);

  const zeroExpense = computeMarketProceeds({
    record: mA,
    quantityInKg: qtyKg,
    expenses: { transportCost: '0', loadingCost: '', commissionCost: '', otherCost: '' },
  });
  assert.equal(zeroExpense.hasAnyCostEntered, true);
  assert.equal(zeroExpense.totalSellingCosts, 0);
  assert.equal(zeroExpense.netProceeds, 6375);

  const withExpenses = computeMarketProceeds({
    record: mA,
    quantityInKg: qtyKg,
    expenses: { transportCost: '200', loadingCost: '100', commissionCost: '50', otherCost: '' },
  });
  assert.equal(withExpenses.totalSellingCosts, 350);
  assert.equal(withExpenses.netProceeds, 6025);
});

test('3. Unverified units disable proceeds calculation and incompatible units cannot summarize', () => {
  const coconut = makeObs({
    commodity: 'Coconut',
    commodityKey: 'coconut',
    modalPrice: 5750,
    priceUnit: 'unverified',
    displayUnit: 'unverified',
    unitVerified: false,
  });

  const proceeds = computeMarketProceeds({ record: coconut, quantityInKg: 100 });
  assert.equal(proceeds.enabled, false);
  assert.equal(proceeds.reason, 'unverified_unit');
  assert.equal(proceeds.grossProceeds, null);

  const mA = makeObs({ modalPrice: 42.5 });
  assert.equal(computeComparisonSummary([mA, coconut]), null);
});

test('4. Single-market comparison and sorting modes behave deterministically', () => {
  const mA = makeObs({ market: 'Sathyamangalam', modalPrice: 47.5 });
  const singleSummary = computeComparisonSummary([mA]);
  assert.equal(singleSummary.marketCount, 1);
  assert.equal(singleSummary.priceDifference, 0);
  assert.equal(singleSummary.allEqual, true);

  const mB = makeObs({ market: 'Gobichettipalayam', modalPrice: 44.0 });
  const highSorted = sortComparisonRecords([mB, mA], 'high');
  assert.equal(highSorted[0].market, 'Sathyamangalam');
  const lowSorted = sortComparisonRecords([mA, mB], 'low');
  assert.equal(lowSorted[0].market, 'Gobichettipalayam');
  const nameSorted = sortComparisonRecords([mA, mB], 'market');
  assert.equal(nameSorted[0].market, 'Gobichettipalayam');
});

test('5. Selling Assistant deterministic fixture: 46.50/kg x 100 kg - (300 + 100) = 4250, plus negative & confirmed zero', () => {
  const onion = makeObs({ modalPrice: 46.5 });
  const qty100 = computeQuantityInKg('100', 'kg');
  assert.equal(qty100, 100);

  const res = computeMarketProceeds({
    record: onion,
    quantityInKg: qty100,
    expenses: { transportCost: '300', otherCost: '100' },
  });
  assert.equal(res.grossProceeds, 4650);
  assert.equal(res.totalSellingCosts, 400);
  assert.equal(res.netProceeds, 4250);

  // Confirmed zero expenses
  const confirmedZero = computeMarketProceeds({
    record: onion,
    quantityInKg: qty100,
    noExpensesConfirmed: true,
  });
  assert.equal(confirmedZero.hasAnyCostEntered, true);
  assert.equal(confirmedZero.totalSellingCosts, 0);
  assert.equal(confirmedZero.netProceeds, 4650);

  // Expenses exceeding selling value (never clamped to 0)
  const qty10 = computeQuantityInKg('10', 'kg');
  const negativeRes = computeMarketProceeds({
    record: onion,
    quantityInKg: qty10,
    expenses: { transportCost: '500', otherCost: '100' },
  });
  assert.equal(negativeRes.grossProceeds, 465);
  assert.equal(negativeRes.netProceeds, -135);

  // Decimal & invalid quantities
  assert.equal(computeQuantityInKg('12.5', 'kg'), 12.5);
  assert.equal(computeQuantityInKg('-5', 'kg'), null);
  assert.equal(computeQuantityInKg('0', 'kg'), null);
  assert.equal(computeQuantityInKg('abc', 'kg'), null);
});
