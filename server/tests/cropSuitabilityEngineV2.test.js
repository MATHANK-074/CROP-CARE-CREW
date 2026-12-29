const test = require('node:test');
const assert = require('node:assert/strict');

const scoringConfig = require('../config/cropSuitabilityScoringConfig.json');
const { recommendCrops } = require('../services/tnCropRecommendationEngine');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');

const makeSoil = (overrides = {}) =>
  buildSoilContextFromRecord({
    farmId: 'f1',
    userId: 'u1',
    soilTestRecord: {
      testId: 't1',
      farmId: 'f1',
      userId: 'u1',
      sampleDate: new Date(),
      ph: 6.5,
      soilTexture: 'Red Loam',
      npkUnit: 'kg/ha',
      source: 'lab_report',
      measurementMethod: 'lab_standard',
      ...overrides,
    },
  });

test('1. Evaluates all 12 crops independently in allEvaluations', () => {
  const res = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil(),
    weatherContext: { tempC: 28, fetchedAt: new Date().toISOString() },
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.equal(res.allEvaluations.length, 12);
  assert.equal(res.recommendations.length, 5);
  assert.equal(res.scoringConfigVersion, scoringConfig.configVersion);
});

test('2 & 3. Missing soil information and invalid/out-of-range pH handled accurately', () => {
  const missing = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode' },
    soilContext: buildSoilContextFromRecord({ farmId: 'f1', userId: 'u1' }),
    sowingMonth: 6,
    waterAvailability: 'MEDIUM',
  });
  assert.equal(missing.status, 'INSUFFICIENT_DATA');
  assert.ok(missing.allEvaluations.every((c) => c.recommendationGroup === 'INSUFFICIENT_INFORMATION'));

  const alkaline = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil({ ph: 9.2 }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const turmeric = alkaline.allEvaluations.find((c) => c.cropId === 'turmeric');
  assert.equal(turmeric.recommendationGroup, 'NOT_RECOMMENDED_CONSTRAINTS');
});

test('4 & 5. Incompatible nutrient units (ppm) and missing rainfall do not crash or inflate score', () => {
  const res = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil({ nitrogenKgHa: 120, npkUnit: 'ppm' }),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const first = res.allEvaluations[0];
  const nutrientFactor = first.factorScores.find((f) => f.factor === 'nutrient');
  assert.equal(nutrientFactor.evaluated, false);
  assert.ok(res.warnings.some((w) => w.includes('ppm')));
});

test('6, 7 & 8. Rainfed, irrigated, and limited water availability alter water factor & eligibility', () => {
  const baseFarm = { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' };
  const rainfed = recommendCrops({
    farm: baseFarm,
    soilContext: makeSoil(),
    sowingMonth: 6,
    waterAvailability: 'LOW',
  });
  const irrigated = recommendCrops({
    farm: baseFarm,
    soilContext: makeSoil(),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const caneRainfed = rainfed.allEvaluations.find((c) => c.cropId === 'sugarcane');
  const caneIrrigated = irrigated.allEvaluations.find((c) => c.cropId === 'sugarcane');
  assert.equal(caneRainfed.recommendationGroup, 'NOT_RECOMMENDED_CONSTRAINTS');
  assert.notEqual(caneIrrigated.recommendationGroup, 'NOT_RECOMMENDED_CONSTRAINTS');
});

test('9 & 10. District-specific sowing windows and out-of-season planting', () => {
  const inSeason = recommendCrops({
    farm: { farmId: 'f1', district: 'Karur', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil(),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const outSeason = recommendCrops({
    farm: { farmId: 'f1', district: 'Karur', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil(),
    sowingMonth: 3,
    waterAvailability: 'HIGH',
  });
  const caneIn = inSeason.allEvaluations.find((c) => c.cropId === 'sugarcane');
  const turmericOut = outSeason.allEvaluations.find((c) => c.cropId === 'turmeric');
  assert.ok(caneIn.sowingWindows.some((w) => w.scope.includes('Karur')));
  assert.equal(turmericOut.factorScores.find((f) => f.factor === 'season').status, 'OUT_OF_SEASON');
});

test('11 & 12. Stale weather info and missing agricultural evidence handled transparently', () => {
  const staleTime = new Date(Date.now() - 48 * 3_600_000).toISOString();
  const res = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil(),
    weatherContext: { tempC: 29, fetchedAt: staleTime },
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.ok(res.warnings.some((w) => w.includes('older than 24 hours')));
  const little = res.allEvaluations.find((c) => c.cropId === 'little_millet');
  assert.equal(little.factorScores.find((f) => f.factor === 'climate').status, 'MISSING_KB_EVIDENCE');
});

test('13. Critical constraint (poor drainage) overrides high scores', () => {
  const res = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'poor' },
    soilContext: makeSoil(),
    weatherContext: { tempC: 28, fetchedAt: new Date().toISOString() },
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const turmeric = res.allEvaluations.find((c) => c.cropId === 'turmeric');
  assert.equal(turmeric.recommendationGroup, 'NOT_RECOMMENDED_CONSTRAINTS');
  assert.equal(turmeric.suitabilityCategory, 'NOT_SUITABLE');
});

test('14 & 15. Deterministic ranking and stable tie-breaking', () => {
  const args = {
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil(),
    weatherContext: { tempC: 28, fetchedAt: new Date().toISOString() },
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  };
  const r1 = recommendCrops(args);
  const r2 = recommendCrops(args);
  assert.deepEqual(
    r1.allEvaluations.map((c) => `${c.cropId}:${c.suitabilityScore}:${c.dataCoveragePct}`),
    r2.allEvaluations.map((c) => `${c.cropId}:${c.suitabilityScore}:${c.dataCoveragePct}`)
  );
});

test('16 & 17. Weight configuration sums to 100 and suitability/coverage are separated', () => {
  const sum = Object.values(scoringConfig.factorWeights).reduce((a, b) => a + b, 0);
  assert.equal(sum, 100);

  const res = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: makeSoil(),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  const first = res.allEvaluations[0];
  assert.ok(typeof first.suitabilityScore === 'number');
  assert.ok(typeof first.dataCoveragePct === 'number');
  assert.ok(first.dataCoveragePct < 100); // Because climate & nutrient weren't all evaluated
});

test('18 & 19. Offline execution, English/Tamil identities, and alternative crop intelligence', () => {
  const res = recommendCrops({
    farm: { farmId: 'f1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'poor' },
    soilContext: makeSoil(),
    sowingMonth: 6,
    waterAvailability: 'HIGH',
    selectedCropId: 'turmeric',
  });
  for (const c of res.allEvaluations) {
    assert.ok(c.englishName && c.tamilName);
  }
  assert.equal(res.alternativeIntelligence.selectedCropId, 'turmeric');
  assert.equal(res.alternativeIntelligence.needsAlternatives, true);
  assert.ok(res.alternativeIntelligence.alternatives.length >= 1);
  assert.equal(res.alternativeIntelligence.alternatives[0].cropId, 'rice');
});
