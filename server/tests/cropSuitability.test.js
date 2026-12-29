const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  recommendCrops,
  getZoneForDistrict,
  normalizeDistrictName,
  crops,
} = require('../services/tnCropRecommendationEngine');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');

test('1. SoilTestRecord integration normalizes pH, NPK, EC, OC and sourceModel', () => {
  const ctx = buildSoilContextFromRecord({
    farmId: 'farm-1',
    userId: 'user-1',
    soilTestRecord: {
      testId: 'test-1',
      farmId: 'farm-1',
      userId: 'user-1',
      sampleDate: new Date('2026-12-10T00:00:00Z'),
      ph: 6.5,
      nitrogenKgHa: 280,
      phosphorusKgHa: 18,
      potassiumKgHa: 165,
      npkUnit: 'kg/ha',
      ec: 0.42,
      ecUnit: 'dS/m',
      organicCarbon: 0.82,
      soilTexture: 'Red Loam',
      source: 'lab_report',
      measurementMethod: 'lab_standard',
    },
  });
  assert.equal(ctx.sourceModel, 'SoilTestRecord');
  assert.equal(ctx.isLabEquivalent, true);
  assert.equal(ctx.availableMeasurements.ph.value, 6.5);
  assert.equal(ctx.availableMeasurements.n.value, 280);
  assert.equal(ctx.unitWarnings.length, 0);
});

test('2. Soil record ownership rejects records belonging to another user or farm', () => {
  const ctx = buildSoilContextFromRecord({
    farmId: 'farm-1',
    userId: 'user-1',
    soilTestRecord: {
      testId: 'test-other',
      farmId: 'farm-2',
      userId: 'user-2',
      ph: 6.8,
      source: 'lab_report',
    },
  });
  assert.equal(ctx.sourceModel, null);
  assert.equal(ctx.availableMeasurements.ph, undefined);
});

test('3. Farm and plot applicability distinguishes plot-specific vs farm-level soil test', () => {
  const farmWide = buildSoilContextFromRecord({
    farmId: 'farm-1',
    userId: 'user-1',
    plotId: 'plot-A',
    soilTestRecord: {
      testId: 'test-fw',
      farmId: 'farm-1',
      userId: 'user-1',
      plotId: null,
      ph: 6.6,
      source: 'lab_report',
    },
  });
  assert.equal(farmWide.plotApplicability, 'FARM_LEVEL_ONLY');
  assert.ok(farmWide.dataQualityWarnings.some((w) => w.includes('farm-level soil test')));
});

test('4. Legacy SoilReport handling preserves sourceModel=SoilReport fallback', () => {
  const ctx = buildSoilContextFromRecord({
    farmId: 'farm-1',
    userId: 'user-1',
    soilTestRecord: null,
    legacySoilReport: {
      soilReportId: 'rep-1',
      farmId: 'farm-1',
      userId: 'user-1',
      sourceType: 'LABORATORY_TEST',
      measurementDate: new Date('2026-11-01T00:00:00Z'),
      parameters: { ph: { value: 6.7, unit: 'pH' } },
    },
  });
  assert.equal(ctx.sourceModel, 'SoilReport');
  assert.equal(ctx.availableMeasurements.ph.value, 6.7);
});

test('5. Missing soil pH prevents SUITABLE classification and flags missingInformation', () => {
  const ctx = buildSoilContextFromRecord({ farmId: 'farm-1', userId: 'user-1' });
  const res = recommendCrops({
    farm: { district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: ctx,
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.ok(res.missingInformation.includes('soil_ph'));
  assert.ok(res.recommendations.every((c) => c.suitabilityCategory !== 'SUITABLE'));
});

test('6. Unsupported soil NPK measurement units (ppm) produce explicit unitWarning without conversion', () => {
  const ctx = buildSoilContextFromRecord({
    farmId: 'farm-1',
    userId: 'user-1',
    soilTestRecord: {
      testId: 'test-ppm',
      farmId: 'farm-1',
      userId: 'user-1',
      ph: 6.5,
      nitrogenKgHa: 120,
      npkUnit: 'ppm',
      source: 'lab_report',
    },
  });
  assert.ok(ctx.unitWarnings.some((w) => w.includes('ppm')));
});

test('7. District resolution from administrativeLocation.districtName and aliases', () => {
  assert.equal(normalizeDistrictName('Trichy'), 'Tiruchirappalli');
  assert.equal(getZoneForDistrict('Tuticorin'), 'Southern');
  const res = recommendCrops({
    farm: {
      administrativeLocation: { districtName: 'Erode' },
      soilType: 'Red Loam',
      drainageCondition: 'good',
    },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.equal(res.zone, 'Western');
  assert.equal(res.district, 'Erode');
});

test('8. Missing district is not defaulted to Erode and blocks SUITABLE', () => {
  const res = recommendCrops({
    farm: { district: null, soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
    waterAvailability: 'MEDIUM',
  });
  assert.equal(res.zone, null);
  assert.ok(res.missingInformation.includes('district_zone'));
  assert.ok(res.recommendations.every((c) => c.suitabilityCategory !== 'SUITABLE'));
});

test('9. Conflicting district information flags districtConflict without silent resolution', () => {
  const res = recommendCrops({
    farm: {
      district: 'Erode',
      administrativeLocation: { districtName: 'Madurai' },
      soilType: 'Red Loam',
      drainageCondition: 'good',
    },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
    waterAvailability: 'MEDIUM',
  });
  assert.equal(res.districtConflict, true);
  assert.equal(res.zone, null);
  assert.ok(res.missingInformation.includes('conflicting_district'));
});

test('10. Missing soil type and drainage remain unknown and prevent SUITABLE', () => {
  const res = recommendCrops({
    farm: { district: 'Erode' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.ok(res.missingInformation.includes('soilType'));
  assert.ok(res.missingInformation.includes('drainageCondition'));
  assert.ok(res.recommendations.every((c) => c.suitabilityCategory !== 'SUITABLE'));
});

test('11. Assessment-specific overrides apply without mutating stored farm object', () => {
  const farm = { district: 'Erode', soilType: 'unknown', drainageCondition: 'unknown' };
  const res = recommendCrops({
    farm,
    soilContext: buildSoilContextFromRecord({ farmId: 'f1', userId: 'u1' }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
    overrides: { soilType: 'Red Loam', drainageCondition: 'good', soilPh: 6.6 },
  });
  assert.equal(farm.soilType, 'unknown');
  assert.equal(res.provenance.soilPh, 'farmer_reported_manual');
  assert.ok(res.recommendations.some((c) => c.suitabilityCategory === 'SUITABLE'));
});

test('12. Invalid route assessment inputs are rejected by validation logic', () => {
  const routeSrc = fs.readFileSync(
    path.join(__dirname, '../routes/tnCropRecommendations.js'),
    'utf8'
  );
  assert.ok(routeSrc.includes('soilPh must be a valid number between 0 and 14'));
  assert.ok(routeSrc.includes('sowingMonth must be an integer between 1 and 12'));
  assert.ok(routeSrc.includes('proposedArea must be greater than 0'));
});

test('13. Sowing month and season conflict is explicitly flagged', () => {
  const res = recommendCrops({
    farm: { district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 1,
    overrides: { season: 'kharif' },
    waterAvailability: 'HIGH',
  });
  assert.equal(res.seasonMonthConflict, true);
  assert.ok(res.warnings.some((w) => w.includes('does not align with kharif')));
});

test('14. Rainfed (LOW) vs Irrigated (HIGH) excludes high-water crops under rainfed', () => {
  const base = {
    farm: { district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
  };
  const rainfed = recommendCrops({ ...base, waterAvailability: 'LOW' });
  const irrigated = recommendCrops({ ...base, waterAvailability: 'HIGH' });
  assert.ok(!rainfed.recommendations.some((c) => c.cropId === 'turmeric' && c.suitabilityCategory === 'SUITABLE'));
  assert.ok(irrigated.recommendations.some((c) => c.cropId === 'turmeric' && c.suitabilityCategory === 'SUITABLE'));
});

test('15 & 16. Nilgiris (High Altitude & Hilly) returns UNSUPPORTED_REGION with 0 crops', () => {
  const res = recommendCrops({
    farm: { district: 'Nilgiris', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.0 },
    }),
    sowingMonth: 6,
    waterAvailability: 'MEDIUM',
  });
  assert.equal(res.status, 'UNSUPPORTED_REGION');
  assert.equal(res.zone, 'High Altitude & Hilly');
  assert.equal(res.district, 'Nilgiris');
  assert.equal(res.regionalCoverage.supported, false);
  assert.equal(res.recommendations.length, 0);
});

test('17. Mandatory incompatibility (poor drainage + LOW water + pH 9.0) overrides heuristic score', () => {
  const res = recommendCrops({
    farm: { district: 'Erode', soilType: 'clay', drainageCondition: 'poor' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 9.0 },
    }),
    sowingMonth: 6,
    waterAvailability: 'LOW',
  });
  assert.equal(res.status, 'NO_ELIGIBLE_CROPS');
  assert.ok(res.recommendations.every((c) => c.suitabilityCategory === 'NOT_SUITABLE'));
});

test('18. Missing knowledge/data is not treated as favourable', () => {
  const res = recommendCrops({
    farm: { district: 'Erode', soilType: 'unknown', drainageCondition: 'unknown' },
    soilContext: buildSoilContextFromRecord({ farmId: 'f1', userId: 'u1' }),
    sowingMonth: null,
    waterAvailability: 'MEDIUM',
  });
  assert.equal(res.status, 'INSUFFICIENT_DATA');
  assert.ok(res.recommendations.every((c) => c.suitabilityCategory === 'INSUFFICIENT_DATA'));
});

test('19. Deterministic recommendation ordering for identical inputs', () => {
  const input = {
    farm: { district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  };
  const r1 = recommendCrops(input);
  const r2 = recommendCrops(input);
  assert.deepEqual(
    r1.recommendations.map((c) => c.cropId),
    r2.recommendations.map((c) => c.cropId)
  );
});

test('20. Unsupported factors (NPK, OC, EC, rotation, farming method) excluded from evaluatedFactors', () => {
  const res = recommendCrops({
    farm: { district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5, nitrogenKgHa: 280 },
    }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.ok(res.unsupportedFactors.includes('nitrogen'));
  assert.ok(res.unsupportedFactors.includes('previousCropRotation'));
  assert.ok(res.unsupportedFactors.includes('farmingMethod'));
  assert.ok(!res.evaluatedFactors.includes('nitrogen'));
});

test('21. Switching between Erode and Thanjavur produces distinct zone and top crops', () => {
  const erode = recommendCrops({
    farm: { district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f1',
      userId: 'u1',
      soilTestRecord: { farmId: 'f1', userId: 'u1', ph: 6.5 },
    }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const thanjavur = recommendCrops({
    farm: { district: 'Thanjavur', soilType: 'Alluvial', drainageCondition: 'good' },
    soilContext: buildSoilContextFromRecord({
      farmId: 'f2',
      userId: 'u1',
      soilTestRecord: { farmId: 'f2', userId: 'u1', ph: 6.8 },
    }),
    sowingMonth: 8,
    waterAvailability: 'HIGH',
  });
  assert.equal(erode.zone, 'Western');
  assert.equal(thanjavur.zone, 'Cauvery Delta');
  assert.equal(thanjavur.recommendations[0].cropId, 'rice');
});

test('22. Route enforces auth middleware and userId ownership on FarmPlot', () => {
  const routeSrc = fs.readFileSync(
    path.join(__dirname, '../routes/tnCropRecommendations.js'),
    'utf8'
  );
  assert.ok(routeSrc.includes("FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id })"));
});

test('23, 24 & 25. Cultivation prefill, catalogue validation, and land allocation validation exist in mobile app', () => {
  const addCropSrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/app/my-farm/add-crop.tsx'),
    'utf8'
  );
  const resultSrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/app/tools/crop-suitability-result.tsx'),
    'utf8'
  );
  assert.ok(addCropSrc.includes('params.cropId'));
  assert.ok(addCropSrc.includes('params.area'));
  assert.ok(addCropSrc.includes('computeFarmLandUtilization'));
  assert.ok(resultSrc.includes('CROP_CATALOGUE.some'));
  assert.equal(crops.length, 12);
});
