const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');

const dataset = require('../data/crops/cropSuitabilityValidationScenarios.json');
const { recommendCrops } = require('../services/tnCropRecommendationEngine');
const { evaluateCropSuitability } = require('../../mobile app/services/cropSuitabilityCore');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');

test('100% Online/Offline Parity across all 42 CS2.5 scenarios + performance benchmark', () => {
  const latenciesMs = [];

  for (const s of dataset.scenarios) {
    const soilContext = buildSoilContextFromRecord({
      farmId: `par-${s.id}`,
      userId: 'par-user',
      soilTestRecord:
        s.ph !== null && s.ph !== undefined
          ? {
              testId: `t-${s.id}`,
              farmId: `par-${s.id}`,
              userId: 'par-user',
              sampleDate: s.staleSoil ? new Date(Date.now() - 400 * 86_400_000) : new Date(),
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

    const params = {
      farm: {
        farmId: `par-${s.id}`,
        district: s.district,
        soilType: s.soilType || 'unknown',
        drainageCondition: s.drainage || 'unknown',
      },
      soilContext,
      weatherContext,
      sowingMonth: s.sowingMonth,
      waterAvailability: s.waterAvailability,
      selectedCropId: s.selectedCropId || null,
    };

    const onlineRes = recommendCrops(params);
    const t0 = performance.now();
    const offlineRes = evaluateCropSuitability(params);
    latenciesMs.push(performance.now() - t0);

    assert.equal(offlineRes.status, onlineRes.status, `${s.id} status mismatch`);
    assert.equal(offlineRes.zone, onlineRes.zone, `${s.id} zone mismatch`);
    assert.equal(offlineRes.district, onlineRes.district, `${s.id} district mismatch`);
    assert.equal(offlineRes.knowledgeBaseVersion, onlineRes.knowledgeBaseVersion);
    assert.equal(offlineRes.scoringConfigVersion, onlineRes.scoringConfigVersion);
    assert.equal(offlineRes.allEvaluations.length, onlineRes.allEvaluations.length);

    for (let i = 0; i < onlineRes.allEvaluations.length; i += 1) {
      const a = onlineRes.allEvaluations[i];
      const b = offlineRes.allEvaluations[i];
      assert.equal(b.cropId, a.cropId, `${s.id} rank ${i} cropId mismatch`);
      assert.equal(b.suitabilityScore, a.suitabilityScore, `${s.id} ${a.cropId} score mismatch`);
      assert.equal(b.dataCoveragePct, a.dataCoveragePct, `${s.id} ${a.cropId} coverage mismatch`);
      assert.equal(b.recommendationGroup, a.recommendationGroup, `${s.id} ${a.cropId} group mismatch`);
      assert.equal(b.suitabilityCategory, a.suitabilityCategory, `${s.id} ${a.cropId} category mismatch`);
      assert.deepEqual(b.limitingFactors, a.limitingFactors, `${s.id} ${a.cropId} limits mismatch`);
    }
  }

  const maxMs = Math.max(...latenciesMs);
  const avgMs = latenciesMs.reduce((a, b) => a + b, 0) / latenciesMs.length;
  console.log(
    `PARITY_42_SCENARIOS: 42/42 matched | avgLatency=${avgMs.toFixed(3)}ms | maxLatency=${maxMs.toFixed(3)}ms`
  );
  assert.ok(maxMs < 1000, `Offline latency ${maxMs}ms exceeded 1000ms target`);
});
