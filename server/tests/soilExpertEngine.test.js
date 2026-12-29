const assert = require('assert');
const { evaluateSoilTest, compareSoilTests } = require('../services/soilExpertEngine');
const { buildSoilRecommendations } = require('../services/soilRecommendationService');

async function run() {
  let passed = 0;
  function test(name, fn) {
    return Promise.resolve()
      .then(fn)
      .then(() => {
        passed += 1;
        console.log(`PASS: ${name}`);
      });
  }

  await test('Rejects out-of-range pH and negative NPK', () => {
    const res1 = evaluateSoilTest({ ph: 15.2 });
    assert.strictEqual(res1.valid, false);
    const res2 = evaluateSoilTest({ n: -10 });
    assert.strictEqual(res2.valid, false);
  });

  await test('Never replaces missing values with 0 and marks partial reports', () => {
    const res = evaluateSoilTest({ n: 210, p: '', k: null });
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.completenessStatus, 'partial');
    assert.strictEqual(res.providedParameterCount, 1);
    const pEval = res.parameterEvaluations.find((x) => x.parameter === 'p');
    assert.strictEqual(pEval.value, null);
    assert.strictEqual(pEval.ratingStatus, 'missing');
  });

  await test('Evaluates approved N/P/K/EC/Zn rules and keeps ambiguous OC/pH pending_review', () => {
    const res = evaluateSoilTest({
      ph: 8.7,
      oc: 0.72,
      n: 220,
      p: 9,
      k: 150,
      ec: 2.5,
      zn: 0.8,
      labInterpretation: { n: 'High' },
      labFertilizerPrescription: 'Apply 40 kg Urea/acre as per SHC',
    });
    assert.strictEqual(res.valid, true);
    assert(res.activeConditions.includes('n:low'));
    assert(res.activeConditions.includes('p:low'));
    assert(res.activeConditions.includes('k:medium'));
    assert(res.activeConditions.includes('ec:high_saline'));
    assert(res.activeConditions.includes('zn:deficient'));

    const phEval = res.parameterEvaluations.find((x) => x.parameter === 'ph');
    const ocEval = res.parameterEvaluations.find((x) => x.parameter === 'oc');
    assert.strictEqual(phEval.ratingStatus, 'unverified_rule_pending_review');
    assert.strictEqual(ocEval.ratingStatus, 'unverified_rule_pending_review');
    assert.strictEqual(res.pendingReviewNotices.length, 2);

    // Lab discrepancy preserved
    assert.strictEqual(res.discrepancies.length, 1);
    assert.strictEqual(res.discrepancies[0].parameter, 'n');
    assert.strictEqual(res.labFertilizerPrescription, 'Apply 40 kg Urea/acre as per SHC');
  });

  await test('Flags NPK ppm unit mismatch without silent conversion', () => {
    const res = evaluateSoilTest({ n: 100, npkUnit: 'ppm' });
    const nEval = res.parameterEvaluations.find((x) => x.parameter === 'n');
    assert.strictEqual(nEval.ratingStatus, 'unit_mismatch_not_evaluated');
    assert.strictEqual(nEval.rating, null);
  });

  await test('Engine C excludes MOP on high EC salinity and disables STCR auto-dosage', async () => {
    const ev = evaluateSoilTest({ ec: 2.4, k: 90, n: 200 });
    const rec = await buildSoilRecommendations(ev, { cropName: 'Tomato', language: 'en' });
    assert(!rec.chemicalCandidateIds.includes('mop'), 'MOP must be excluded when EC > 2.0 dS/m');
    assert(rec.excludedCandidates.length >= 1);
    assert.strictEqual(rec.stcrStatus.automaticDosageGenerationEnabled, false);
    assert(rec.advisories.some((a) => a.id === 'adv_saline_ec'));
  });

  await test('Historical comparison enforces matching plot, depth, units, and method', () => {
    const mismatch = compareSoilTests(
      { plotId: 'P1', sampleDepthCm: 15, npkUnit: 'kg/ha', measurementMethod: 'lab_standard', n: 200 },
      { plotId: 'P2', sampleDepthCm: 30, npkUnit: 'kg/ha', measurementMethod: 'lab_standard', n: 240 }
    );
    assert.strictEqual(mismatch.comparable, false);
    assert(mismatch.mismatchReasonsEn.length >= 2);

    const match = compareSoilTests(
      { plotId: 'P1', sampleDepthCm: 15, npkUnit: 'kg/ha', measurementMethod: 'lab_standard', n: 200, p: 10 },
      { plotId: 'P1', sampleDepthCm: 15, npkUnit: 'kg/ha', measurementMethod: 'lab_standard', n: 245, p: 14 }
    );
    assert.strictEqual(match.comparable, true);
    const nDelta = match.deltas.find((d) => d.parameter === 'n');
    assert.strictEqual(nDelta.delta, 45);
  });

  await test('no_soil_test mode provides sampling guidance without inventing NPK', async () => {
    const ev = evaluateSoilTest({}, { mode: 'no_soil_test' });
    assert.strictEqual(ev.completenessStatus, 'no_test');
    const rec = await buildSoilRecommendations(ev, { language: 'ta' });
    assert(rec.advisories.some((a) => a.id === 'adv_no_soil_test_guide'));
  });

  console.log(`\nAll ${passed} Soil Expert Engine tests passed.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

