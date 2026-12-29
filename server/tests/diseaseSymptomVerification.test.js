const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  loadSymptomKnowledge,
  getQuestionsForCrop,
  isDiagnosisEligibleForSymptomVerification,
  evaluateSymptomVerification,
} = require('../services/diseaseSymptomVerificationService');
const { retrieveVerifiedAdvisory } = require('../services/toolsDiseaseService');

function run() {
  const results = [];
  const record = (id, name, fn) => {
    fn();
    results.push({ id, name, status: 'PASS' });
  };

  // 1 & 2. Native & cross-crop confident predictions are NOT offered symptom override
  record(1, 'Native confident prediction not eligible for override', () => {
    assert.strictEqual(
      isDiagnosisEligibleForSymptomVerification({ cropId: 'potato', predictionStatus: 'success' }),
      false
    );
  });
  record(2, 'Cross-crop confident prediction preserved', () => {
    assert.strictEqual(
      isDiagnosisEligibleForSymptomVerification({ cropId: 'potato', predictionStatus: 'possible_disease' }),
      false
    );
  });

  // 3. Eligible inconclusive prediction (including when cropMismatch is true)
  record(3, 'Eligible inconclusive Potato prediction even when cropMismatch=true', () => {
    assert.strictEqual(
      isDiagnosisEligibleForSymptomVerification({
        cropId: 'potato',
        predictionStatus: 'uncertain',
        cropMismatch: true,
        decisionReason: 'INSUFFICIENT_DISEASE_EVIDENCE',
        uncertaintyReason: 'INSUFFICIENT_DISEASE_EVIDENCE',
      }),
      true
    );
  });

  // 4. Unsupported crop handling
  record(4, 'Unsupported crop rejected cleanly', () => {
    const q = getQuestionsForCrop('brinjal');
    assert.strictEqual(q.eligible, false);
    const ev = evaluateSymptomVerification({
      cropId: 'brinjal',
      predictionStatus: 'uncertain',
      answers: {},
    });
    assert.strictEqual(ev.assessmentStatus, 'unsupported_crop');
  });

  // 5. Verified symptom rule retrieval & disabled unverified rule check
  record(5, 'Verified symptom rules active; unverified disabled', () => {
    const kb = loadSymptomKnowledge();
    const disabled = kb.diseases.filter((d) => d.enabled === false);
    assert.ok(disabled.length >= 1);
    const qPot = getQuestionsForCrop('potato');
    const qTom = getQuestionsForCrop('tomato');
    assert.strictEqual(qPot.questions.length, 5);
    assert.strictEqual(qTom.questions.length, 5);
  });

  // 6. Early Blight symptom matching (Potato)
  record(6, 'Potato Early Blight symptom matching', () => {
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'uncertain',
      answers: {
        q_concentric_rings: 'yes',
        q_yellow_halo: 'yes',
        q_older_lower_leaves: 'yes',
        q_water_soaked_patches: 'no',
        q_white_underside_growth: 'no',
      },
    });
    assert.strictEqual(ev.assessmentStatus, 'symptom_assisted_possible_condition');
    assert.strictEqual(ev.supportedCandidates[0].diseaseId, 'potato_early_blight');
    assert.strictEqual(ev.matchingSymptoms.length, 3);
    assert.strictEqual(ev.conflictingSymptoms.length, 0);
  });

  // 7. Late Blight symptom matching (Tomato)
  record(7, 'Tomato Late Blight symptom matching', () => {
    const ev = evaluateSymptomVerification({
      cropId: 'tomato',
      predictionStatus: 'uncertain',
      answers: {
        q_concentric_rings: 'no',
        q_yellow_halo: 'no',
        q_older_lower_leaves: 'no',
        q_water_soaked_patches: 'yes',
        q_white_underside_growth: 'yes',
      },
    });
    assert.strictEqual(ev.assessmentStatus, 'symptom_assisted_possible_condition');
    assert.strictEqual(ev.supportedCandidates[0].diseaseId, 'tomato_late_blight');
    assert.strictEqual(ev.matchingSymptoms.length, 2);
  });

  // 8. Conflicting symptoms
  record(8, 'Conflicting symptoms yield inconclusive', () => {
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'uncertain',
      answers: {
        q_concentric_rings: 'yes',
        q_yellow_halo: 'yes',
        q_older_lower_leaves: 'yes',
        q_white_underside_growth: 'yes',
      },
    });
    assert.strictEqual(ev.assessmentStatus, 'inconclusive');
    assert.strictEqual(ev.decisionReason, 'CONFLICTING_SYMPTOMS');
  });

  // 9. All answers unknown (not_sure)
  record(9, 'All answers not_sure yields inconclusive', () => {
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'uncertain',
      answers: {
        q_concentric_rings: 'not_sure',
        q_yellow_halo: 'not_sure',
        q_older_lower_leaves: 'not_sure',
        q_water_soaked_patches: 'not_sure',
        q_white_underside_growth: 'not_sure',
      },
    });
    assert.strictEqual(ev.assessmentStatus, 'inconclusive');
    assert.strictEqual(ev.decisionReason, 'INSUFFICIENT_SYMPTOM_OBSERVATIONS');
  });

  // 10. Missing answers treated as unknown, not absent
  record(10, 'Missing answers treated as not_sure', () => {
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'uncertain',
      answers: { q_concentric_rings: 'yes' },
    });
    assert.strictEqual(ev.assessmentStatus, 'inconclusive');
    assert.ok(ev.missingObservations.length >= 2);
  });

  // 11. Invalid / low-quality image handling
  record(11, 'Invalid or low quality image cannot be overridden', () => {
    assert.strictEqual(
      isDiagnosisEligibleForSymptomVerification({ cropId: 'potato', predictionStatus: 'invalid_image' }),
      false
    );
    assert.strictEqual(
      isDiagnosisEligibleForSymptomVerification({
        cropId: 'potato',
        predictionStatus: 'uncertain',
        uncertaintyReason: 'LOW_IMAGE_QUALITY',
      }),
      false
    );
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'invalid_image',
      answers: { q_concentric_rings: 'yes', q_yellow_halo: 'yes' },
    });
    assert.strictEqual(ev.assessmentStatus, 'inconclusive');
    assert.strictEqual(ev.decisionReason, 'INVALID_OR_LOW_QUALITY_IMAGE');
  });

  // 12. Multiple plausible diseases
  record(12, 'Multiple plausible diseases yield inconclusive', () => {
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'uncertain',
      answers: {
        q_concentric_rings: 'yes',
        q_yellow_halo: 'yes',
        q_water_soaked_patches: 'yes',
        q_white_underside_growth: 'yes',
      },
    });
    assert.strictEqual(ev.assessmentStatus, 'inconclusive');
    assert.ok(ev.supportedCandidates.length >= 2);
  });

  // 13. English and Tamil content present
  record(13, 'English and Tamil content verified', () => {
    const q = getQuestionsForCrop('potato');
    for (const item of q.questions) {
      assert.ok(item.questionEn && item.questionEn.length > 10);
      assert.ok(item.questionTa && item.questionTa.length > 10);
    }
  });

  // 14, 15, 16, 18. Route & schema contract checks (non-destructive)
  record(14, 'CropDiagnosis schema preserves original AI fields and adds symptomAssessment', () => {
    const schemaSrc = fs.readFileSync(
      path.resolve(__dirname, '../models/CropDiagnosis.js'),
      'utf8'
    );
    assert.ok(schemaSrc.includes('symptomAssessment:'));
    assert.ok(schemaSrc.includes('predictedDisease:'));
  });
  record(15, 'Diagnosis ownership validation and duplicate submission key in route', () => {
    const routeSrc = fs.readFileSync(
      path.resolve(__dirname, '../routes/toolsDisease.js'),
      'utf8'
    );
    assert.ok(routeSrc.includes('userId: req.user.id'));
    assert.ok(routeSrc.includes('submissionKey'));
    assert.ok(routeSrc.includes('deduplicated: true'));
  });

  // 17. Correct advisory lookup & no chemical recommendation on symptom assessment
  record(16, 'Correct selected-crop advisory lookup without chemical prescription', () => {
    const adv = retrieveVerifiedAdvisory('potato', 'potato_early_blight', 'success', 'en');
    assert.strictEqual(adv.diseaseInformation.diseaseId, 'potato_early_blight');
    const routeSrc = fs.readFileSync(
      path.resolve(__dirname, '../routes/toolsDisease.js'),
      'utf8'
    );
    assert.ok(routeSrc.includes('chemicalManagement: null'));
  });

  // 18. Feature flag off behavior
  record(17, 'Feature flag DISEASE_SYMPTOM_VERIFICATION_ENABLED=false disables engine', () => {
    const prev = process.env.DISEASE_SYMPTOM_VERIFICATION_ENABLED;
    process.env.DISEASE_SYMPTOM_VERIFICATION_ENABLED = 'false';
    const ev = evaluateSymptomVerification({
      cropId: 'potato',
      predictionStatus: 'uncertain',
      answers: { q_concentric_rings: 'yes', q_yellow_halo: 'yes' },
    });
    assert.strictEqual(ev.assessmentStatus, 'feature_disabled');
    if (prev === undefined) delete process.env.DISEASE_SYMPTOM_VERIFICATION_ENABLED;
    else process.env.DISEASE_SYMPTOM_VERIFICATION_ENABLED = prev;
  });

  const outPath = path.resolve(
    __dirname,
    '../../docs/crop-disease/disease_symptom_validation_results.json'
  );
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        suite: 'diseaseSymptomVerification.test.js',
        note: 'Synthetic symptom-answer scenarios for functional verification only; not real-world field accuracy.',
        totalPassed: results.length,
        totalFailed: 0,
        cases: results,
      },
      null,
      2
    ),
    'utf8'
  );
  console.log(`PASS: All ${results.length}/${results.length} symptom verification functional tests passed.`);
}

run();
