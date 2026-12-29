const assert = require('assert');
const {
  loadPestKnowledgeBase,
  validatePestKnowledgeBase,
  getKnowledgeBaseSummary,
  getSupportedCrops,
  getEligibleCandidatesForCrop,
  getPestById,
  getPestByScientificName,
  getPestByAlias,
  searchPestLibrary,
  matchPestIdentification,
  getSymptomQuestions,
  assessPestBySymptoms,
} = require('../services/pestKnowledgeService');
const { validateGeminiPestResponse } = require('../services/toolsPestService');

function runTests() {
  let passed = 0;
  function test(name, fn) {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  }

  // 1. V2 JSON integrity
  test('1. V2 JSON integrity and unique IDs', () => {
    const kb = loadPestKnowledgeBase();
    const validation = validatePestKnowledgeBase(kb);
    assert.strictEqual(validation.valid, true, validation.errors.join(', '));
    assert.strictEqual(kb.version, '2.0.0-pilot');
    assert.strictEqual(validation.counts.crops, 6);
    assert.strictEqual(validation.counts.totalRecords, 62);
    assert.strictEqual(validation.counts.sources, 47);
  });

  // 2. Original V1 ID preservation
  test('2. Original 15 V1 IDs preserved', () => {
    const summary = getKnowledgeBaseSummary();
    assert.strictEqual(summary.v1IdsPreserved, 15);
    assert.strictEqual(summary.screeningRecords, 21);
    assert.strictEqual(summary.referenceOnlyRecords, 41);
  });

  // 3. Actual crop coverage
  test('3. Actual crop coverage (14/11/10/10/5/12)', () => {
    const crops = getSupportedCrops();
    const byId = Object.fromEntries(crops.map((c) => [c.cropId, c.totalCount]));
    assert.strictEqual(byId.tomato, 14);
    assert.strictEqual(byId.potato, 11);
    assert.strictEqual(byId.onion, 10);
    assert.strictEqual(byId.garlic, 10);
    assert.strictEqual(byId.carrot, 5);
    assert.strictEqual(byId.turmeric, 12);
  });

  // 4. Beneficial organism records
  test('4. 11 beneficial organism groups kept separate', () => {
    const summary = getKnowledgeBaseSummary();
    assert.strictEqual(summary.beneficialGroups, 11);
    const lady = getPestById('beneficial_lady_beetle');
    assert.ok(lady && lady.kind === 'beneficial');
    const libBen = searchPestLibrary({ onlyBeneficial: true, limit: 50 });
    assert.strictEqual(libBen.total, 11);
    for (const b of libBen.items) {
      assert.strictEqual(b.managementGuidance.chemical.available, false);
    }
  });

  // 5. Gemini structured response parsing & malformed handling
  test('5. Gemini structured response parsing & malformed handling', () => {
    const parsed = validateGeminiPestResponse({
      assessmentStatus: 'POSSIBLE_PEST',
      matchedCandidateId: 'tomato_fruit_borer',
      possiblePestName: { en: 'Fruit borer', ta: 'காய்ப்புழு' },
      scientificName: 'Helicoverpa armigera',
      organismCategory: 'harmful_pest',
      assessmentCertainty: 'medium',
      visibleCharacteristics: { en: ['Round entry hole'], ta: ['வட்டத் துளை'] },
      observedDamage: { en: ['Fruit bored'], ta: ['காய் துளைக்கப்பட்டது'] },
    });
    assert.strictEqual(parsed.valid, true);
    assert.strictEqual(validateGeminiPestResponse(null).valid, false);
    assert.strictEqual(validateGeminiPestResponse({ assessmentStatus: 'INVALID_X' }).valid, false);
  });

  // 6. Scientific name & alias matching
  test('6. Scientific name priority and alias matching', () => {
    const sci = getPestByScientificName('Leptinotarsa decemlineata', 'potato');
    assert.ok(sci.match && sci.match.id === 'potato_colorado_potato_beetle');
    const alias = getPestByAlias('CPB', 'potato');
    assert.ok(alias.match && alias.match.id === 'potato_colorado_potato_beetle');
  });

  // 7. Ambiguous common names
  test('7. Ambiguous common names do not force a species', () => {
    const amb = getPestByAlias('Cutworm');
    assert.strictEqual(amb.ambiguous, true);
    assert.strictEqual(amb.match, null);
    const res = matchPestIdentification({
      selectedCrop: null,
      aiResult: {
        status: 'possible_pest',
        pestName: { en: 'Cutworm', ta: '' },
        organismCategory: 'harmful_pest',
        assessmentCertainty: 'low',
        visibleCharacteristics: { en: [], ta: [] },
        observedCropDamage: { en: [], ta: [] },
      },
    });
    assert.strictEqual(res.status, 'inconclusive');
    assert.strictEqual(res.canonicalPestId, null);
  });

  // 8. Crop compatibility
  test('8. Incompatible crop-pest combinations return inconclusive', () => {
    const res = matchPestIdentification({
      selectedCrop: 'onion',
      aiResult: {
        status: 'possible_pest',
        matchedCandidateId: 'tomato_fruit_borer',
        pestName: { en: 'Fruit borer', ta: 'காய்ப்புழு' },
        scientificName: 'Helicoverpa armigera',
        organismCategory: 'harmful_pest',
        assessmentCertainty: 'medium',
        visibleCharacteristics: { en: [], ta: [] },
        observedCropDamage: { en: [], ta: [] },
      },
      affectedPlantPart: 'leaf',
    });
    assert.strictEqual(res.status, 'inconclusive');
    assert.strictEqual(res.cropCompatibility, 'incompatible');
  });

  // 9. Colorado potato beetle regional restriction (INDIA_REPORTED_ABSENT)
  test('9. Colorado potato beetle international-reference handling', () => {
    const res = matchPestIdentification({
      selectedCrop: 'potato',
      aiResult: {
        status: 'possible_pest',
        pestName: { en: 'Colorado potato beetle', ta: '' },
        scientificName: 'Leptinotarsa decemlineata',
        organismCategory: 'harmful_pest',
        assessmentCertainty: 'high',
        visibleCharacteristics: { en: ['Ten dark stripes on wing covers'], ta: ['பத்து கருங்கோடுகள்'] },
        observedCropDamage: { en: ['Defoliation'], ta: ['இலை சேதம்'] },
      },
      affectedPlantPart: 'leaf',
    });
    assert.strictEqual(res.status, 'possible_pest');
    assert.strictEqual(res.canonicalPestId, 'potato_colorado_potato_beetle');
    assert.strictEqual(res.regionalStatus, 'INDIA_REPORTED_ABSENT');
    assert.strictEqual(res.localManagementEligible, false);
    assert.ok(res.overview && res.overview.en.length > 0);
    assert.ok(res.possibleImpact && res.possibleImpact.en.length > 0);
    assert.strictEqual(res.managementGuidance.chemical.available, false);
    assert.ok(res.regionalNotice.en.includes('absent in India'));
  });

  // 10. Source-backed Overview retrieval & separation of observed vs KB symptoms
  test('10. Source-backed Overview retrieval and observed/KB symptom separation', () => {
    const res = matchPestIdentification({
      selectedCrop: 'tomato',
      aiResult: {
        status: 'possible_pest',
        matchedCandidateId: 'tomato_whitefly',
        pestName: { en: 'Whitefly', ta: 'வெள்ளை ஈ' },
        scientificName: 'Bemisia tabaci',
        organismCategory: 'harmful_pest',
        assessmentCertainty: 'medium',
        visibleCharacteristics: { en: ['Observed white adults on leaf'], ta: ['இலையில் வெள்ளை ஈக்கள்'] },
        observedCropDamage: { en: ['Slight yellowing in photo'], ta: ['படத்தில் மஞ்சள் நிறம்'] },
      },
      affectedPlantPart: 'leaf',
    });
    assert.strictEqual(res.localManagementEligible, true);
    assert.ok(res.overview.en.length > 0);
    assert.ok(res.possibleImpact.en.length > 0);
    assert.strictEqual(res.visibleCharacteristics.en[0], 'Observed white adults on leaf');
    assert.ok(res.kbSymptoms.en[0].includes('Tiny white adults'));
  });

  // 11. Unknown pest fallback
  test('11. Unknown pest fallback outside V2 KB', () => {
    const res = matchPestIdentification({
      selectedCrop: 'tomato',
      aiResult: {
        status: 'possible_pest',
        matchedCandidateId: null,
        pestName: { en: 'Unlisted beetle', ta: 'பட்டியலிடப்படாத வண்டு' },
        scientificName: 'Unknown sp.',
        organismCategory: 'harmful_pest',
        assessmentCertainty: 'low',
        visibleCharacteristics: { en: ['Dark beetle'], ta: ['கருப்பு வண்டு'] },
        observedCropDamage: { en: [], ta: [] },
      },
      affectedPlantPart: 'leaf',
    });
    assert.strictEqual(res.canonicalPestId, null);
    assert.strictEqual(res.verifiedGuidanceAvailable, false);
    assert.strictEqual(res.localManagementEligible, false);
    assert.strictEqual(res.managementGuidance.chemical.available, false);
  });

  // 12. Reference-only screening restrictions
  test('12. Reference-only records excluded from screening candidates', () => {
    const tomatoCandidates = getEligibleCandidatesForCrop('tomato');
    assert.ok(!tomatoCandidates.some((c) => c.id === 'tomato_aphid'));
    assert.ok(!tomatoCandidates.some((c) => c.id === 'tomato_hornworm'));
    const potatoCandidates = getEligibleCandidatesForCrop('potato');
    assert.ok(!potatoCandidates.some((c) => c.id === 'potato_colorado_potato_beetle'));
  });

  // 13. Beneficial organism protection
  test('13. Beneficial organism protection & no pesticide recommendation', () => {
    const res = matchPestIdentification({
      selectedCrop: 'tomato',
      aiResult: {
        status: 'beneficial_insect',
        pestName: { en: 'Green lacewing', ta: 'பச்சை லேஸ்விங்' },
        scientificName: 'Chrysopidae',
        organismCategory: 'beneficial_insect',
        assessmentCertainty: 'high',
        visibleCharacteristics: { en: ['Lace-like green wings'], ta: ['பச்சை வலை இறக்கை'] },
        observedCropDamage: { en: [], ta: [] },
      },
      affectedPlantPart: 'leaf',
    });
    assert.strictEqual(res.status, 'beneficial_insect');
    assert.strictEqual(res.canonicalPestId, 'beneficial_green_lacewing');
    assert.strictEqual(res.managementGuidance.chemical.available, false);
    assert.ok(res.managementGuidance.chemical.messageEn.includes('Do not apply insecticides'));
  });

  // 14. Chemical guidance restrictions across all 62 records
  test('14. Chemical guidance withheld across all 62 V2 records', () => {
    const lib = searchPestLibrary({ limit: 100 });
    assert.strictEqual(lib.total, 62);
    for (const item of lib.items) {
      assert.strictEqual(item.managementGuidance.chemical.available, false);
    }
  });

  // 15. Symptom assessment compatibility & root safeguard
  test('15. Symptom assessment compatibility, conflict & root safeguard', () => {
    const q = getSymptomQuestions('tomato');
    assert.strictEqual(q.valid, true);
    assert.strictEqual(q.questions.length, 4);

    const a = assessPestBySymptoms({
      cropId: 'tomato',
      affectedPlantPart: 'fruit',
      damageType: 'holes',
      insectVisibility: 'yes_insects_larvae',
      distinguishingSymptoms: ['fruit_holes'],
    });
    assert.strictEqual(a.result.status, 'possible_pest');
    assert.ok(a.result.overview && a.result.overview.en.length > 0);

    const conflict = assessPestBySymptoms({
      cropId: 'carrot',
      affectedPlantPart: 'leaf',
      damageType: 'root_or_bulb_damage',
      distinguishingSymptoms: ['root_galls'],
    });
    assert.strictEqual(conflict.result.status, 'inconclusive');
  });

  // 16. Pest library search and regional filters
  test('16. Pest library search by Tamil/scientific/alias and regional filter', () => {
    const tamilSearch = searchPestLibrary({ query: 'கொலராடோ' });
    assert.strictEqual(tamilSearch.total, 1);
    assert.strictEqual(tamilSearch.items[0].id, 'potato_colorado_potato_beetle');

    const intlOnly = searchPestLibrary({
      regionalStatus: 'INTERNATIONAL_REFERENCE_LOCAL_STATUS_UNKNOWN',
      limit: 50,
    });
    assert.strictEqual(intlOnly.total, 17);
  });

  console.log(`\nAll ${passed}/16 Pest Knowledge Engine V2 tests passed.`);
}

runTests();
