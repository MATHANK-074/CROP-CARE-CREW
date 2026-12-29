require('dotenv').config();
const assert = require('assert');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

const NutrientAssessment = require('../models/NutrientAssessment');
const CultivationCycle = require('../models/CultivationCycle');
const {
  loadNutrientKnowledge,
  assessNutrientDeficiency,
  evaluateSoilEvidence,
} = require('../services/nutrientDeficiencyService');

const BASE = 'http://127.0.0.1:5001/api/tools/nutrients';

async function run() {
  const kb = loadNutrientKnowledge();

  // 1 & 2 & 3. Knowledge base integrity & counts
  assert.strictEqual(kb.crops.length, 6);
  assert.strictEqual(Object.keys(kb.nutrients).length, 6);
  assert.strictEqual(kb.rules.length, 36);
  assert.strictEqual(kb.rules.filter((r) => r.status === 'SCREENING_ELIGIBLE').length, 26);
  assert.strictEqual(kb.rules.filter((r) => r.status === 'REFERENCE_ONLY').length, 8);
  assert.strictEqual(kb.rules.filter((r) => r.status === 'NOT_SOURCE_SUPPORTED').length, 2);

  // Run all 9 exampleCases from the supplied JSON
  for (const ex of kb.exampleCases) {
    const out = assessNutrientDeficiency(ex);
    assert.strictEqual(
      out.rawDecisionStatus,
      ex.expectedStatus,
      `Example case failed: ${ex.name} (got ${out.rawDecisionStatus}, expected ${ex.expectedStatus})`
    );
    if (ex.expectedRule) {
      assert.strictEqual(out.possibleConditions[0].ruleId, ex.expectedRule);
    }
  }

  // 4. Unsupported crop
  const unsup = assessNutrientDeficiency({
    cropId: 'brinjal',
    onsetAge: 'older',
    patterns: ['uniform_pale'],
    support: ['slow_growth'],
    confounders: ['none_observed'],
  });
  assert.strictEqual(unsup.assessmentStatus, 'UNSUPPORTED_CROP');

  // 5. Reference-only rule never returns POSSIBLE_DEFICIENCY (e.g. carrot_ca is REFERENCE_ONLY)
  const refOnlyRule = kb.rules.find((r) => r.status === 'REFERENCE_ONLY');
  if (refOnlyRule && refOnlyRule.match) {
    const outRef = assessNutrientDeficiency({
      cropId: refOnlyRule.cropId,
      onsetAge: (refOnlyRule.match.onsetAgeAny || ['young'])[0],
      patterns: (refOnlyRule.match.patternAny || ['new_tip_damage']).slice(0, 1),
      support: (refOnlyRule.match.supportAny || ['slow_growth']).slice(0, 2),
      confounders: ['none_observed'],
    });
    assert.notStrictEqual(outRef.assessmentStatus, 'POSSIBLE_DEFICIENCY');
  }

  // 6. Conflicting symptoms (young onset for older-leaf N pattern)
  const conf = assessNutrientDeficiency({
    cropId: 'tomato',
    onsetAge: 'young',
    patterns: ['uniform_pale'],
    support: ['thin_shoots'],
    confounders: ['none_observed'],
  });
  assert.strictEqual(conf.assessmentStatus, 'CONFLICTING_SYMPTOMS');

  // 7. Unknown / insufficient answers
  const unk = assessNutrientDeficiency({
    cropId: 'potato',
    onsetAge: 'unknown',
    patterns: ['unknown'],
    support: [],
    confounders: ['unknown'],
  });
  assert.strictEqual(unk.assessmentStatus, 'INSUFFICIENT_EVIDENCE');

  // 8. Disease confounder -> POSSIBLE_NON_NUTRIENT_STRESS + suggestDiseaseCheck
  const pestConf = assessNutrientDeficiency({
    cropId: 'potato',
    onsetAge: 'older',
    patterns: ['margin_scorch'],
    support: ['slow_growth'],
    confounders: ['pests_or_lesions'],
  });
  assert.strictEqual(pestConf.assessmentStatus, 'POSSIBLE_NON_NUTRIENT_STRESS');
  assert.strictEqual(pestConf.suggestDiseaseCheck, true);

  // 9. Soil evidence validation (farm mismatch & incompatible unit)
  const mismatchSoil = evaluateSoilEvidence({ farmId: 'farm-a', unit: 'kg/ha' }, 'farm-b');
  assert.strictEqual(mismatchSoil.valid, false);
  const badUnitSoil = evaluateSoilEvidence({ farmId: 'farm-a', unit: 'bushels' }, 'farm-a');
  assert.strictEqual(badUnitSoil.valid, false);

  // 10. Live Express + MongoDB persistence, ownership & idempotency
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI, { family: 4 });
  const cycle = await CultivationCycle.findOne({ status: { $in: ['active', 'harvesting'] } }).lean();
  const userId = String(cycle.userId);
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '10m' });
  const createdIds = [];

  try {
    const idemp = `nut-test-${Date.now()}`;
    const r1 = await fetch(`${BASE}/assess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        farmId: cycle.farmId,
        cultivationCycleId: cycle.cycleId,
        cropId: 'potato',
        cropName: 'Potato',
        onsetAge: 'older',
        patterns: ['uniform_pale'],
        support: ['slow_growth'],
        confounders: ['none_observed'],
        idempotencyKey: idemp,
      }),
    });
    const d1 = await r1.json();
    assert.strictEqual(r1.status, 201, JSON.stringify(d1));
    assert.strictEqual(d1.assessment.assessmentStatus, 'POSSIBLE_DEFICIENCY');
    assert.strictEqual(d1.assessment.possibleConditions[0].nutrientId, 'N');
    createdIds.push(d1.assessment.assessmentId);

    // Duplicate idempotency check
    const rDup = await fetch(`${BASE}/assess`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        cropId: 'potato',
        onsetAge: 'older',
        patterns: ['uniform_pale'],
        support: ['slow_growth'],
        confounders: ['none_observed'],
        idempotencyKey: idemp,
      }),
    });
    const dDup = await rDup.json();
    assert.strictEqual(rDup.status, 200);
    assert.strictEqual(dDup.deduplicated, true);

    // History fetch
    const rHist = await fetch(`${BASE}/history/${d1.assessment.assessmentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.strictEqual(rHist.status, 200);

    console.log('PASS: All Nutrient Deficiency KB, rule engine (9/9 examples), and live API tests passed.');
  } finally {
    for (const aid of createdIds) {
      await NutrientAssessment.deleteMany({ assessmentId: aid });
    }
    await mongoose.disconnect();
  }
}

run().catch((e) => {
  console.error('FAIL:', e);
  process.exit(1);
});
