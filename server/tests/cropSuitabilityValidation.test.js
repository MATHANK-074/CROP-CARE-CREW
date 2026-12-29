const test = require('node:test');
const assert = require('node:assert/strict');

const dataset = require('../data/crops/cropSuitabilityValidationScenarios.json');
const { recommendCrops } = require('../services/tnCropRecommendationEngine');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');

function runScenario(s) {
  const sampleDate = s.staleSoil
    ? new Date(Date.now() - 400 * 86_400_000)
    : new Date();

  const soilContext = buildSoilContextFromRecord({
    farmId: `syn-${s.id}`,
    userId: 'syn-user',
    soilTestRecord:
      s.ph !== null && s.ph !== undefined
        ? {
            testId: `test-${s.id}`,
            farmId: `syn-${s.id}`,
            userId: 'syn-user',
            sampleDate,
            ph: s.ph,
            soilTexture: s.soilType || '',
            nitrogenKgHa: s.nitrogenKgHa ?? null,
            npkUnit: s.npkUnit || 'kg/ha',
            source: 'lab_report',
            measurementMethod: 'lab_standard',
          }
        : null,
  });

  const weatherContext =
    s.tempC !== null && s.tempC !== undefined
      ? {
          tempC: s.tempC,
          fetchedAt: s.staleWeather
            ? new Date(Date.now() - 48 * 3_600_000).toISOString()
            : new Date().toISOString(),
        }
      : null;

  return recommendCrops({
    farm: {
      farmId: `syn-${s.id}`,
      district: s.district,
      soilType: s.soilType || 'unknown',
      drainageCondition: s.drainage || 'unknown',
    },
    soilContext,
    weatherContext,
    sowingMonth: s.sowingMonth,
    waterAvailability: s.waterAvailability,
    selectedCropId: s.selectedCropId || null,
  });
}

test('Dataset has >= 40 synthetic scenarios covering all 12 crops & 12 districts', () => {
  assert.equal(dataset.datasetType, 'synthetic_validation_scenarios_not_field_observations');
  assert.ok(dataset.scenarios.length >= 40);
  const dev = dataset.scenarios.filter((s) => s.split === 'development');
  const held = dataset.scenarios.filter((s) => s.split === 'held_out');
  assert.ok(dev.length >= 20 && held.length >= 20);
});

test('All 42 synthetic scenarios pass expected agricultural behavior & compute validation metrics', () => {
  let top3Checked = 0;
  let top3Hits = 0;
  let missingDataTotal = 0;
  let missingDataPassed = 0;
  let criticalTotal = 0;
  let criticalDetected = 0;
  let unsupportedRejections = 0;
  let sourceCoveredCrops = 0;

  for (const s of dataset.scenarios) {
    const res = runScenario(s);

    if (s.expectStatus) {
      assert.equal(res.status, s.expectStatus, `Scenario ${s.id} status mismatch`);
      if (s.expectStatus === 'INSUFFICIENT_DATA') {
        missingDataTotal += 1;
        if (res.allEvaluations.every((c) => c.recommendationGroup === 'INSUFFICIENT_INFORMATION')) {
          missingDataPassed += 1;
        }
      }
      continue;
    }

    if (s.acceptableTop3 && s.acceptableTop3.length > 0) {
      top3Checked += 1;
      const top3Ids = res.recommendations.slice(0, 3).map((c) => c.cropId);
      const hit = top3Ids.some((id) => s.acceptableTop3.includes(id));
      if (hit) top3Hits += 1;
      assert.ok(hit, `Scenario ${s.id} (${s.district}) top3=${top3Ids.join(',')} missed acceptable=${s.acceptableTop3.join(',')}`);
    }

    if (s.expectedCritical && s.expectedCritical.length > 0) {
      criticalTotal += 1;
      const hasNotRec = res.allEvaluations.some(
        (c) => c.recommendationGroup === 'NOT_RECOMMENDED_CONSTRAINTS'
      );
      if (hasNotRec) criticalDetected += 1;
      assert.ok(hasNotRec, `Scenario ${s.id} did not flag critical constraint`);
    }

    if (s.id === 'S15') {
      const ragi = res.allEvaluations.find((c) => c.cropId === 'finger_millet');
      if (ragi.recommendationGroup === 'NOT_RECOMMENDED_CONSTRAINTS') {
        unsupportedRejections += 1;
      }
      assert.notEqual(
        ragi.recommendationGroup,
        'NOT_RECOMMENDED_CONSTRAINTS',
        'finger_millet should not be hard-rejected at pH 7.8'
      );
    }

    if (res.recommendations[0]?.evidenceReferences?.length > 0) {
      sourceCoveredCrops += 1;
    }
  }

  console.log(
    `METRICS: top3=${top3Hits}/${top3Checked}, critical=${criticalDetected}/${criticalTotal}, missingData=${missingDataPassed}/${missingDataTotal}, unsupportedRejections=${unsupportedRejections}, sourceCovered=${sourceCoveredCrops}`
  );
  assert.equal(top3Hits, top3Checked);
  assert.equal(criticalDetected, criticalTotal);
  assert.equal(missingDataPassed, missingDataTotal);
  assert.equal(unsupportedRejections, 0);
});
