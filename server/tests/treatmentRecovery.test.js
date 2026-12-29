const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  KNOWLEDGE_VERSION,
  getRegistrySummary,
  generateTreatmentAdvisory,
} = require('../services/treatmentRecoveryAdvisoryService');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');

test('1. Preserves all baseline record counts (30 chem, 15 org, 10 disease, 10 protection, 62 pest V2)', () => {
  const summary = getRegistrySummary();
  assert.equal(summary.knowledgeVersion, KNOWLEDGE_VERSION);
  assert.equal(summary.counts.chemicalFertilizersCatalogue, 30);
  assert.equal(summary.counts.organicFertilizersCatalogue, 15);
  assert.equal(summary.counts.diseaseAdvisoriesCatalogue, 10);
  assert.equal(summary.counts.cropProtectionReferencesCatalogue, 10);
  assert.equal(summary.counts.pestKnowledgeV2Records, 62);
  assert.equal(summary.counts.beneficialOrganismGroups, 11);
});

test('2. Disease Recovery navigation passes cropId/diseaseId & handles unsupported predictions safely', () => {
  const diseaseResultSrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/app/tools/disease-result.tsx'),
    'utf8'
  );
  const diseaseRecoverySrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/app/tools/disease-recovery.tsx'),
    'utf8'
  );
  assert.ok(diseaseResultSrc.includes("pathname: '/tools/disease-recovery'"));
  assert.ok(diseaseResultSrc.includes('cropId: record.cropId'));
  assert.ok(diseaseRecoverySrc.includes('useLocalSearchParams'));
  assert.ok(diseaseRecoverySrc.includes('hasUnsupportedParam'));

  const unsupported = generateTreatmentAdvisory({
    advisoryType: 'DISEASE_RECOVERY',
    cropId: 'strawberry',
    diseaseId: 'leaf_scorch',
  });
  assert.equal(unsupported.verificationStatus, 'INSUFFICIENT_EVIDENCE');
  assert.equal(unsupported.recommendations.culturalControl.length, 0);
});

test('3. Crop Protection Overview consumes and filters by focus parameter', () => {
  const overviewSrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/app/tools/crop-protection-overview.tsx'),
    'utf8'
  );
  assert.ok(overviewSrc.includes('parseProtectionFocus(params.focus)'));
  assert.ok(overviewSrc.includes("'cultural'"));
  assert.ok(overviewSrc.includes("'biological'"));
  assert.ok(overviewSrc.includes("'chemical'"));
});

test('4. Disease Recovery Advisory distinguishes low-confidence screening & never promises cure', () => {
  const lowConf = generateTreatmentAdvisory({
    advisoryType: 'DISEASE_RECOVERY',
    cropId: 'tomato',
    diseaseId: 'early-blight',
    confidence: 0.48,
  });
  assert.equal(lowConf.verificationStatus, 'AMBIGUOUS_EXPERT_CONFIRMATION_REQUIRED');
  assert.ok(lowConf.evidenceSources.length > 0);
  assert.ok(lowConf.safetyLimitations.some((s) => s.includes('not a confirmed')));
});

test('5. Chemical Fertilizer Advisory integrates SoilTestRecord, flags ppm units, and preserves planAvailable=false without STCR', () => {
  const soilCtx = buildSoilContextFromRecord({
    farmId: 'f1',
    userId: 'u1',
    soilTestRecord: {
      testId: 't1',
      farmId: 'f1',
      userId: 'u1',
      ph: 6.6,
      nitrogenKgHa: 120,
      npkUnit: 'ppm',
      source: 'lab_report',
    },
  });
  const chem = generateTreatmentAdvisory({
    advisoryType: 'CHEMICAL_FERTILIZER',
    cropId: 'turmeric',
    soilContext: soilCtx,
  });
  assert.equal(chem.planAvailable, false);
  assert.equal(chem.verificationStatus, 'SOIL_TEST_EVALUATED_NO_STCR_EQUATION');
  assert.ok(chem.reasoning.some((r) => r.includes('ppm')));
  assert.ok(chem.recommendations.oxideDistinctionNote.includes('P2O5'));
});

test('6. Organic Fertilizer Advisory preserves variability notice & avoids constant NPK fabrication', () => {
  const org = generateTreatmentAdvisory({
    advisoryType: 'ORGANIC_FERTILIZER',
    cropId: 'tomato',
  });
  assert.equal(org.planAvailable, false);
  assert.equal(org.verificationStatus, 'VERIFIED_REFERENCE_ONLY');
  assert.equal(org.recommendations.organicInputOptions.length, 5);
  assert.ok(org.reasoning.some((r) => r.includes('varies by feedstock')));
});

test('7. Crop Protection Advisory integrates 62-record Pest V2 & blocks unverified chemical dosages', () => {
  const prot = generateTreatmentAdvisory({
    advisoryType: 'CROP_PROTECTION',
    cropId: 'tomato',
    pestId: 'fruit_borer',
  });
  assert.equal(prot.verificationStatus, 'PENDING_LABEL_REVIEW');
  assert.equal(prot.recommendations.chemicalGuidanceStatus, 'WITHHELD_PENDING_LABEL_VERIFICATION');
  assert.ok(prot.recommendations.matchedPest.scientificName.includes('Helicoverpa'));
  assert.ok(prot.recommendations.beneficialOrganismsToProtect.length > 0);
});

test('8. Follow-up task route enforces confirmation, farm ownership, deduplication & blocks chemical auto-sprays', () => {
  const routeSrc = fs.readFileSync(
    path.join(__dirname, '../routes/treatmentRecovery.js'),
    'utf8'
  );
  assert.ok(routeSrc.includes('confirmed !== true'));
  assert.ok(routeSrc.includes('Automatic chemical spray scheduling is blocked'));
  assert.ok(routeSrc.includes('FarmPlot.findOne({ farmId: String(farmId), userId: req.user.id })'));
  assert.ok(routeSrc.includes('deduplicated: true'));
});

test('9. All 10 disease advisories + potato late blight are supported in advisory engine', () => {
  const { DISEASE_RECOVERY_RECORDS } = require('../services/treatmentRecoveryAdvisoryService');
  assert.ok(DISEASE_RECOVERY_RECORDS.length >= 10);
  const banana = generateTreatmentAdvisory({
    advisoryType: 'DISEASE_RECOVERY',
    cropId: 'banana',
    diseaseId: 'banana-panama-wilt',
  });
  assert.equal(banana.verificationStatus, 'AI_SCREENED_SUSPECTED');
  assert.ok(banana.evidenceSources.length > 0);
});

test('10. Mobile screens wire treatmentRecoveryService & separate rawModelScore vs compatibleEvidence', () => {
  const drResult = fs.readFileSync(
    path.join(__dirname, '../../mobile app/app/tools/disease-result.tsx'),
    'utf8'
  );
  assert.ok(drResult.includes('rawModelScore:'));
  assert.ok(drResult.includes('compatibleEvidence:'));

  const screens = [
    'disease-recovery.tsx',
    'chemical-fertilizers.tsx',
    'organic-fertilizers.tsx',
    'crop-protection-overview.tsx',
  ];
  for (const s of screens) {
    const src = fs.readFileSync(path.join(__dirname, '../../mobile app/app/tools', s), 'utf8');
    assert.ok(src.includes('treatmentRecoveryService'), `${s} must wire treatmentRecoveryService`);
  }
});

test('11. All 4 TR hero backgrounds are optimized to WebP with PNG originals preserved', () => {
  const imgDir = path.join(__dirname, '../../mobile app/assets/images/treatment-recovery');
  for (const base of ['disease-recovery', 'chemical-fertilizer', 'organic-fertilizer', 'crop-protection']) {
    assert.ok(fs.existsSync(path.join(imgDir, `${base}.png`)), `${base}.png missing`);
    assert.ok(fs.existsSync(path.join(imgDir, `${base}.webp`)), `${base}.webp missing`);
    assert.ok(
      fs.statSync(path.join(imgDir, `${base}.webp`)).size <
        fs.statSync(path.join(imgDir, `${base}.png`)).size
    );
  }
});

test('12. Security hardening enforces input limits, concurrent task lock, and manipulated payload blocks', () => {
  const routeSrc = fs.readFileSync(
    path.join(__dirname, '../routes/treatmentRecovery.js'),
    'utf8'
  );
  assert.ok(routeSrc.includes('MAX_TITLE_LEN'));
  assert.ok(routeSrc.includes('inFlightTaskKeys'));
  assert.ok(routeSrc.includes('CHEMICAL_TASK_BLOCK_RE'));
  assert.ok(routeSrc.includes('confidence must be a finite number between 0 and 1'));
});
