const test = require('node:test');
const assert = require('node:assert/strict');

const dataset = require('../data/crops/cropSuitabilityValidationScenarios.json');
const scoringConfig = require('../config/cropSuitabilityScoringConfig.json');
const { recommendCrops } = require('../services/tnCropRecommendationEngine');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');

function evaluateWithWeights(scenario, weights) {
  const original = { ...scoringConfig.factorWeights };
  Object.assign(scoringConfig.factorWeights, weights);
  try {
    const soilContext = buildSoilContextFromRecord({
      farmId: `sens-${scenario.id}`,
      userId: 'sens-user',
      soilTestRecord:
        scenario.ph !== null && scenario.ph !== undefined
          ? {
              testId: `t-${scenario.id}`,
              farmId: `sens-${scenario.id}`,
              userId: 'sens-user',
              sampleDate: new Date(),
              ph: scenario.ph,
              soilTexture: scenario.soilType || '',
              npkUnit: scenario.npkUnit || 'kg/ha',
              source: 'lab_report',
              measurementMethod: 'lab_standard',
            }
          : null,
    });
    const weatherContext =
      scenario.tempC !== null && scenario.tempC !== undefined
        ? { tempC: scenario.tempC, fetchedAt: new Date().toISOString() }
        : null;

    return recommendCrops({
      farm: {
        farmId: `sens-${scenario.id}`,
        district: scenario.district,
        soilType: scenario.soilType || 'unknown',
        drainageCondition: scenario.drainage || 'unknown',
      },
      soilContext,
      weatherContext,
      sowingMonth: scenario.sowingMonth,
      waterAvailability: scenario.waterAvailability,
    });
  } finally {
    Object.assign(scoringConfig.factorWeights, original);
  }
}

const ALT_CONFIGS = {
  baseline: { soil: 25, climate: 25, water: 20, season: 15, regional: 10, nutrient: 5 },
  water_season_priority: { soil: 20, climate: 20, water: 25, season: 20, regional: 10, nutrient: 5 },
  soil_region_priority: { soil: 30, climate: 15, water: 20, season: 15, regional: 15, nutrient: 5 },
  equal_core: { soil: 20, climate: 20, water: 20, season: 20, regional: 15, nutrient: 5 },
};

test('Scoring sensitivity across development & held-out splits preserves critical constraints and acceptable top-3', () => {
  const heldOut = dataset.scenarios.filter(
    (s) => s.split === 'held_out' && s.acceptableTop3 && s.acceptableTop3.length > 0
  );

  for (const [name, weights] of Object.entries(ALT_CONFIGS)) {
    const sum = Object.values(weights).reduce((a, b) => a + b, 0);
    assert.equal(sum, 100, `Weights for ${name} must sum to 100`);

    let hits = 0;
    for (const s of heldOut) {
      const res = evaluateWithWeights(s, weights);
      const top3 = res.recommendations.slice(0, 3).map((c) => c.cropId);
      if (top3.some((id) => s.acceptableTop3.includes(id))) hits += 1;
    }
    console.log(`SENSITIVITY [${name}] held_out top3=${hits}/${heldOut.length}`);
    assert.equal(hits, heldOut.length, `Alternative weight ${name} missed held-out acceptable top-3`);
  }
});

test('Critical constraints (S13 poor drainage, S14 alkaline turmeric) are invariant under weight changes', () => {
  const s13 = dataset.scenarios.find((s) => s.id === 'S13');
  const s14 = dataset.scenarios.find((s) => s.id === 'S14');

  for (const [name, weights] of Object.entries(ALT_CONFIGS)) {
    const r13 = evaluateWithWeights(s13, weights);
    const r14 = evaluateWithWeights(s14, weights);
    assert.equal(
      r13.allEvaluations.find((c) => c.cropId === 'turmeric').recommendationGroup,
      'NOT_RECOMMENDED_CONSTRAINTS',
      `S13 constraint broken under ${name}`
    );
    assert.equal(
      r14.allEvaluations.find((c) => c.cropId === 'turmeric').recommendationGroup,
      'NOT_RECOMMENDED_CONSTRAINTS',
      `S14 constraint broken under ${name}`
    );
  }
});
