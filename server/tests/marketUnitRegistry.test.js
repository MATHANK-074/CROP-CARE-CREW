const test = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveCommodityUnit,
  applyUnitConversionToRecord,
  VERIFIED_QUINTAL_COMMODITIES,
  PROTECTED_NON_QUINTAL_COMMODITIES,
} = require('../services/marketUnitRegistry');
const { normalizeAgmarknetRecord } = require('../services/marketNormalizationService');

test('1. Verified quintal commodity (Onion) converts min/max/modal to INR/kg while preserving original prices', () => {
  const unit = resolveCommodityUnit('Onion');
  assert.equal(unit.unitVerified, true);
  assert.equal(unit.sourceUnit, 'INR/Quintal');
  assert.equal(unit.displayUnit, 'INR/kg');
  assert.equal(unit.priceUnit, 'INR/kg');
  assert.equal(unit.conversionFactor, 0.01);
  assert.ok(unit.unitVerificationSource.includes('SOP_DEO.pdf'));

  const converted = applyUnitConversionToRecord({
    commodity: 'Onion',
    raw: { min_price: '4500', max_price: '4800', modal_price: '4650' },
  });

  assert.equal(converted.originalMinPrice, 4500);
  assert.equal(converted.originalMaxPrice, 4800);
  assert.equal(converted.originalModalPrice, 4650);
  assert.equal(converted.minPrice, 45);
  assert.equal(converted.maxPrice, 48);
  assert.equal(converted.modalPrice, 46.5);
  assert.equal(converted.unitConverted, true);
});

test('2. Protected number-based/ambiguous and unknown commodities remain unverified and unconverted', () => {
  for (const name of ['Coconut', 'Tender Coconut', 'Betal Leaves', 'Jasmine', 'Unknown Exotic Fruit']) {
    const converted = applyUnitConversionToRecord({
      commodity: name,
      raw: { min_price: '5500', max_price: '6000', modal_price: '5750' },
    });
    assert.equal(converted.unitVerified, false, `${name} must remain unverified`);
    assert.equal(converted.unitConverted, false, `${name} must not be converted`);
    assert.equal(converted.priceUnit, 'unverified');
    assert.equal(converted.conversionFactor, null);
    assert.equal(converted.minPrice, 5500);
    assert.equal(converted.maxPrice, 6000);
    assert.equal(converted.modalPrice, 5750);
  }
});

test('3. Prevents double conversion when applied repeatedly to already-converted records', () => {
  const pass1 = applyUnitConversionToRecord({
    commodity: 'Onion',
    minPrice: 4500,
    maxPrice: 4800,
    modalPrice: 4650,
    unitConverted: false,
  });
  assert.equal(pass1.modalPrice, 46.5);
  assert.equal(pass1.unitConverted, true);

  const pass2 = applyUnitConversionToRecord({
    commodity: 'Onion',
    ...pass1,
  });
  assert.equal(pass2.modalPrice, 46.5);
  assert.equal(pass2.minPrice, 45);
  assert.equal(pass2.maxPrice, 48);
  assert.equal(pass2.originalModalPrice, 4650);
});

test('4. Normalization pipeline attaches verified unit metadata for Onion and protects Coconut', () => {
  const onionRes = normalizeAgmarknetRecord({
    state: 'Tamil Nadu',
    district: 'Erode',
    market: 'Sampath Nagar(Uzhavar Sandhai )',
    commodity: 'Onion',
    variety: 'Bellary',
    grade: 'FAQ',
    arrival_date: '23/12/2026',
    min_price: '4500',
    max_price: '4800',
    modal_price: '4650',
  });
  assert.equal(onionRes.valid, true);
  assert.equal(onionRes.record.modalPrice, 46.5);
  assert.equal(onionRes.record.originalModalPrice, 4650);
  assert.equal(onionRes.record.priceUnit, 'INR/kg');
  assert.equal(onionRes.record.unitVerified, true);

  const coconutRes = normalizeAgmarknetRecord({
    state: 'Tamil Nadu',
    district: 'Dindigul',
    market: 'Chinnalapatti(Uzhavar Sandhai )',
    commodity: 'Coconut',
    variety: 'Other',
    grade: 'FAQ',
    arrival_date: '23/12/2026',
    min_price: '5500',
    max_price: '6000',
    modal_price: '5750',
  });
  assert.equal(coconutRes.valid, true);
  assert.equal(coconutRes.record.modalPrice, 5750);
  assert.equal(coconutRes.record.priceUnit, 'unverified');
  assert.equal(coconutRes.record.unitVerified, false);

  // Ensure registry sets are disjoint
  for (const key of PROTECTED_NON_QUINTAL_COMMODITIES) {
    assert.equal(VERIFIED_QUINTAL_COMMODITIES.has(key), false, `${key} cannot be in both sets`);
  }
});
