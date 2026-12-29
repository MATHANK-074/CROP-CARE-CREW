const test = require('node:test');
const assert = require('node:assert/strict');

const {
  knowledgeBase,
  getAllCrops,
  getCropById,
  getCropByAlias,
  getCropVarieties,
  getCropSeason,
  getCropEvidence,
  getCropRequirements,
  getKnowledgeCoverage,
  validateKnowledgeBase,
} = require('../services/cropKnowledgeService');
const { crops: legacyCrops } = require('../services/tnCropRecommendationEngine');

const EXPECTED_IDS = [
  'turmeric',
  'sugarcane',
  'groundnut',
  'rice',
  'maize',
  'sorghum',
  'pearl_millet',
  'finger_millet',
  'little_millet',
  'foxtail_millet',
  'kodo_millet',
  'barnyard_millet',
];

test('1. All 12 crop identities exist independently without merging millets', () => {
  const all = getAllCrops();
  assert.equal(all.length, 12);
  const ids = all.map((c) => c.crop_id);
  for (const expected of EXPECTED_IDS) {
    assert.ok(ids.includes(expected), `Missing crop_id: ${expected}`);
  }
});

test('2. No duplicate crop IDs and schema validation passes', () => {
  const validation = validateKnowledgeBase();
  assert.equal(validation.valid, true, `Validation errors: ${validation.errors.join('; ')}`);
  assert.equal(validation.stats.cropCount, 12);
  assert.equal(validation.stats.sourceCount, 22);
});

test('3. Crop alias mapping resolves English, Tamil, scientific, and local names', () => {
  assert.equal(getCropByAlias('paddy')?.crop_id, 'rice');
  assert.equal(getCropByAlias('ragi')?.crop_id, 'finger_millet');
  assert.equal(getCropByAlias('cumbu')?.crop_id, 'pearl_millet');
  assert.equal(getCropByAlias('samai')?.crop_id, 'little_millet');
  assert.equal(getCropByAlias('thinai')?.crop_id, 'foxtail_millet');
  assert.equal(getCropByAlias('varagu')?.crop_id, 'kodo_millet');
  assert.equal(getCropByAlias('kudiraivali')?.crop_id, 'barnyard_millet');
  assert.equal(getCropByAlias('மஞ்சள்')?.crop_id, 'turmeric');
  assert.equal(getCropByAlias('Zea mays')?.crop_id, 'maize');
  assert.equal(getCropByAlias('unknown_crop_xyz'), null);
});

test('4. Tamil names are preserved for all 12 crops', () => {
  for (const c of getAllCrops()) {
    assert.ok(c.name?.ta && c.name.ta.trim().length > 0, `Missing Tamil name for ${c.crop_id}`);
  }
});

test('5. Temperature range validation preserves direct min/max, day/night, and null', () => {
  const turmeric = getCropRequirements('turmeric');
  assert.equal(turmeric.temperature.value.min, 20);
  assert.equal(turmeric.temperature.value.max, 35);
  assert.equal(turmeric.temperature.value.unit, '°C');

  const barnyard = getCropRequirements('barnyard_millet');
  assert.equal(barnyard.temperature.value.day.min, 27);
  assert.equal(barnyard.temperature.value.night.min, 15);

  const little = getCropRequirements('little_millet');
  assert.equal(little.temperature.value, null);
});

test('6. Soil pH validation preserves documented ranges and null gaps', () => {
  const turmeric = getCropRequirements('turmeric');
  assert.equal(turmeric.soilPh.value.min, 4.5);
  assert.equal(turmeric.soilPh.value.max, 7.5);
  assert.equal(getCropRequirements('rice').soilPh.value, null);
});

test('7 & 8. Rainfall measurement periods and water requirement units are explicit', () => {
  assert.equal(getCropRequirements('turmeric').rainfall.value.period, 'annual');
  assert.equal(getCropRequirements('sorghum').rainfall.value.period, 'seasonal');
  assert.equal(getCropRequirements('rice').waterRequirementMm.value.min, 1100);
  assert.equal(getCropRequirements('rice').waterRequirementMm.value.unit, 'mm');
  assert.equal(getCropRequirements('sugarcane').waterRequirementMm.value, 2000);
});

test('9. Missing agricultural evidence is preserved as null (never 0)', () => {
  const little = getCropRequirements('little_millet');
  assert.equal(little.rainfall.value, null);
  assert.equal(little.waterRequirementMm.value, null);
  assert.equal(little.soilAvailableNpk.value, null);
  assert.equal(little.relativeHumidityPercent.value, null);
  assert.equal(little.soilMoistureSensorThresholdPercent.value, null);
});

test('10, 11 & 13. Sowing months, district-specific seasons, and rainfed/irrigated filtering', () => {
  const karurCane = getCropSeason('sugarcane', { district: 'Karur' });
  assert.ok(karurCane.sowingWindows.some((w) => w.months.includes(6) && w.months.includes(7)));

  const erodeLittle = getCropSeason('little_millet', { district: 'Erode', waterRegime: 'rainfed' });
  assert.ok(erodeLittle.sowingWindows.some((w) => w.months.includes(6) && w.months.includes(7)));

  const dharmapuriLittle = getCropSeason('little_millet', { district: 'Dharmapuri' });
  assert.ok(dharmapuriLittle.sowingWindows.some((w) => w.months.includes(7) && w.months.includes(8)));

  const riceNavarai = getCropSeason('rice', { district: 'Karur' });
  assert.ok(riceNavarai.sowingWindows.some((w) => w.season_name === 'Navarai'));
});

test('12. Variety-specific duration units are preserved', () => {
  const caneVars = getCropVarieties('sugarcane');
  assert.equal(caneVars.varieties[0].name, 'CO 86032');
  assert.equal(caneVars.varieties[0].duration.unit, 'months');

  const maizeVars = getCropVarieties('maize');
  assert.equal(maizeVars.varieties[0].name, 'CO 1');
  assert.equal(maizeVars.varieties[0].duration.unit, 'days');
});

test('14. Nutrient safety separates soil_available_npk from informational fertilizer_dose_npk', () => {
  const sorghum = getCropRequirements('sorghum');
  assert.equal(sorghum.soilAvailableNpk.value, null);
  assert.ok(Array.isArray(sorghum.informationalFertilizerExamples.value));
  assert.equal(sorghum.informationalFertilizerExamples.value[0].N_kg_ha, 90);
});

test('15. All evidence source IDs resolve cleanly in source registry', () => {
  for (const c of getAllCrops()) {
    const ev = getCropEvidence(c.crop_id);
    assert.equal(ev.invalidSourceIds.length, 0, `Invalid sources on ${c.crop_id}`);
    assert.ok(ev.sources.length > 0, `No sources on ${c.crop_id}`);
  }
});

test('16. Conflicting season evidence on foxtail_millet is preserved separately', () => {
  const season = getCropSeason('foxtail_millet');
  assert.ok(season.conflictingSeasonEvidence);
  assert.deepEqual(season.conflictingSeasonEvidence.value.rainfed_months, [8, 9]);
});

test('17 & 18. Offline retrieval and legacy tnBatch1Crops.json compatibility', () => {
  assert.equal(knowledgeBase.dataset_status, 'research_seed_requires_local_agronomist_validation');
  assert.equal(legacyCrops.length, 12);
  const coverage = getKnowledgeCoverage();
  assert.equal(coverage.totalCrops, 12);
  assert.equal(coverage.totalSources, 22);
});
