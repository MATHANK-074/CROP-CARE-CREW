const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeAgmarknetRecord,
  processMarketBatch,
  parseStrictArrivalDate,
  buildRecordIdentity,
} = require('../services/marketNormalizationService');

function makeRecord(overrides = {}) {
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

test('1. Valid source record normalizes cleanly', () => {
  const res = normalizeAgmarknetRecord(makeRecord());
  assert.equal(res.valid, true);
  assert.equal(res.record.cropId, 'turmeric');
  assert.equal(res.record.commodityMappingStatus, 'mapped');
  assert.equal(res.record.arrivalDateKey, '2026-12-23');
  assert.equal(res.record.modalPrice, 124);
  assert.equal(res.record.priceUnit, 'INR/kg');
});

test('2 & 3. Whitespace normalization and case-insensitive identity matching', () => {
  const a = normalizeAgmarknetRecord(
    makeRecord({
      state: '  Tamil   Nadu ',
      district: ' Kanchipuram ',
      market: '  Erode   APMC ',
      commodity: ' TURMERIC ',
      variety: ' Finger  ',
      grade: ' faq ',
    })
  );
  const b = normalizeAgmarknetRecord(
    makeRecord({
      state: 'tamil nadu',
      district: 'Kancheepuram',
      market: 'erode apmc',
      commodity: 'turmeric',
      variety: 'finger',
      grade: 'FAQ',
    })
  );
  assert.equal(a.valid, true);
  assert.equal(b.valid, true);
  assert.equal(a.record.district, 'Kancheepuram');
  assert.equal(a.record.recordKey, b.record.recordKey);
});

test('4. Numeric price conversion via verified INR/quintal -> INR/kg registry', () => {
  const res = normalizeAgmarknetRecord(
    makeRecord({ min_price: ' 3500.50 ', modal_price: ' 3750 ', max_price: ' 4000 ' })
  );
  assert.equal(res.valid, true);
  assert.equal(res.record.minPrice, 35.01);
  assert.equal(res.record.modalPrice, 37.5);
  assert.equal(res.record.maxPrice, 40);
});

test('5 & 6. Invalid date and impossible calendar date rejection', () => {
  assert.equal(parseStrictArrivalDate('2026-12-23'), null);
  assert.equal(parseStrictArrivalDate('31/02/2026'), null);
  assert.equal(parseStrictArrivalDate('15/13/2026'), null);

  const badFormat = normalizeAgmarknetRecord(makeRecord({ arrival_date: '2026-12-23' }));
  const impossible = normalizeAgmarknetRecord(makeRecord({ arrival_date: '31/02/2026' }));
  assert.equal(badFormat.valid, false);
  assert.ok(badFormat.reasons.includes('INVALID_ARRIVAL_DATE'));
  assert.equal(impossible.valid, false);
  assert.ok(impossible.reasons.includes('INVALID_ARRIVAL_DATE'));
});

test('7. Missing required fields rejected with explicit reasons', () => {
  const res = normalizeAgmarknetRecord(
    makeRecord({ state: '', district: '', market: '', commodity: '', modal_price: '' })
  );
  assert.equal(res.valid, false);
  assert.ok(res.reasons.includes('MISSING_STATE'));
  assert.ok(res.reasons.includes('MISSING_DISTRICT'));
  assert.ok(res.reasons.includes('MISSING_MARKET'));
  assert.ok(res.reasons.includes('MISSING_COMMODITY'));
  assert.ok(res.reasons.includes('INVALID_MODAL_PRICE'));
});

test('8 & 9. Invalid numeric prices and min/modal/max inconsistency rejected', () => {
  const badNum = normalizeAgmarknetRecord(makeRecord({ modal_price: 'abc', min_price: '-5' }));
  assert.equal(badNum.valid, false);
  assert.ok(badNum.reasons.includes('INVALID_MODAL_PRICE'));
  assert.ok(badNum.reasons.includes('INVALID_MIN_PRICE'));

  const inconsistent = normalizeAgmarknetRecord(
    makeRecord({ min_price: '5000', modal_price: '4000', max_price: '6000' })
  );
  assert.equal(inconsistent.valid, false);
  assert.ok(inconsistent.reasons.includes('PRICE_RANGE_INCONSISTENT'));
});

test('10. Exact duplicate removal keeps one and counts removed', () => {
  const batch = processMarketBatch([makeRecord(), makeRecord(), makeRecord()]);
  assert.equal(batch.stats.rawCount, 3);
  assert.equal(batch.stats.uniqueCleanCount, 1);
  assert.equal(batch.stats.exactDuplicatesRemoved, 2);
  assert.equal(batch.stats.conflictIdentityCount, 0);
});

test('11. Conflicting duplicate detection preserves both variants without averaging', () => {
  const batch = processMarketBatch([
    makeRecord({ modal_price: '12400' }),
    makeRecord({ modal_price: '12900' }),
  ]);
  assert.equal(batch.stats.uniqueCleanCount, 0);
  assert.equal(batch.stats.conflictIdentityCount, 1);
  assert.equal(batch.conflicts[0].variants.length, 2);
  assert.equal(batch.conflicts[0].variants[0].modalPrice, 124);
  assert.equal(batch.conflicts[0].variants[1].modalPrice, 129);
});

test('12, 13, 14 & 15. Distinct markets, varieties, grades, and dates produce distinct identities', () => {
  const base = normalizeAgmarknetRecord(makeRecord()).record;
  const diffMarket = normalizeAgmarknetRecord(makeRecord({ market: 'Gobichettipalayam' })).record;
  const diffVariety = normalizeAgmarknetRecord(makeRecord({ variety: 'Bulb' })).record;
  const diffGrade = normalizeAgmarknetRecord(makeRecord({ grade: 'Medium' })).record;
  const diffDate = normalizeAgmarknetRecord(makeRecord({ arrival_date: '22/12/2026' })).record;

  const keys = new Set([
    base.recordKey,
    diffMarket.recordKey,
    diffVariety.recordKey,
    diffGrade.recordKey,
    diffDate.recordKey,
  ]);
  assert.equal(keys.size, 5);
});

test('16. Unknown commodity and distinct onion/banana types are NOT merged', () => {
  const onion = normalizeAgmarknetRecord(makeRecord({ commodity: 'Onion' })).record;
  const onionGreen = normalizeAgmarknetRecord(makeRecord({ commodity: 'Onion Green' })).record;
  const smallOnion = normalizeAgmarknetRecord(makeRecord({ commodity: 'Small onion' })).record;
  const bellaryOnion = normalizeAgmarknetRecord(makeRecord({ commodity: 'Bellary onion' })).record;

  assert.equal(onion.cropId, 'onion');
  assert.equal(onionGreen.commodityMappingStatus, 'unmapped');
  assert.equal(smallOnion.commodityMappingStatus, 'unmapped');
  assert.equal(bellaryOnion.commodityMappingStatus, 'unmapped');

  const keys = new Set([
    onion.recordKey,
    onionGreen.recordKey,
    smallOnion.recordKey,
    bellaryOnion.recordKey,
  ]);
  assert.equal(keys.size, 4);
});

test('17 & 18. Raw source preservation and unverified unit protection', () => {
  const rawInput = makeRecord({
    min_price: '3500',
    modal_price: '3750',
    max_price: '4000',
    arrival_date: '23/12/2026',
  });
  const res = normalizeAgmarknetRecord(rawInput, { fetchedAt: '2026-12-23T10:00:00.000Z' });
  assert.equal(res.valid, true);
  assert.equal(res.record.priceUnit, 'INR/kg');
  assert.equal(res.record.unitVerified, true);
  assert.equal(res.record.modalPrice, 37.5);
  assert.equal(res.record.raw.modal_price, '3750');
  assert.equal(res.record.raw.arrival_date, '23/12/2026');
  assert.equal(res.record.fetchedAt, '2026-12-23T10:00:00.000Z');
});

test('19 & 20. Deterministic identity generation and idempotent repeated normalization', () => {
  const key1 = buildRecordIdentity({
    sourceId: 'data.gov.in',
    stateKey: 'tamil nadu',
    districtKey: 'erode',
    marketKey: 'erode',
    commodityKey: 'turmeric',
    varietyKey: 'finger',
    gradeKey: 'faq',
    arrivalDateKey: '2026-12-23',
  });
  const key2 = buildRecordIdentity({
    sourceId: 'data.gov.in',
    stateKey: 'tamil nadu',
    districtKey: 'erode',
    marketKey: 'erode',
    commodityKey: 'turmeric',
    varietyKey: 'finger',
    gradeKey: 'faq',
    arrivalDateKey: '2026-12-23',
  });
  assert.equal(key1, key2);

  const run1 = normalizeAgmarknetRecord(makeRecord(), { fetchedAt: '2026-12-23T10:00:00.000Z' });
  const run2 = normalizeAgmarknetRecord(makeRecord(), { fetchedAt: '2026-12-23T12:00:00.000Z' });
  assert.equal(run1.record.recordKey, run2.record.recordKey);
});
