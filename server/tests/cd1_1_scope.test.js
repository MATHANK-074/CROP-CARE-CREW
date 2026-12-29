process.env.DISEASE_AI_PROVIDER = 'gemini';
const assert = require('assert');
const {
  isCropInDiseaseV3Scope,
  isCropSupportedByModels,
  loadV3DiseaseRegistry,
  normalizeCanonicalCrop,
} = require('../services/toolsDiseaseService');

const reg = loadV3DiseaseRegistry();
assert.strictEqual(reg.approvedCrops.length, 6);

for (const crop of ['Tomato', 'தக்காளி', 'Potato', 'உருளைக்கிழங்கு', 'Chilli', 'Chili', 'Brinjal', 'Eggplant', 'Okra', 'Ladies Finger', 'Cassava', 'Tapioca']) {
  const norm = normalizeCanonicalCrop(crop);
  assert.strictEqual(isCropInDiseaseV3Scope(norm), true, `${crop} -> ${norm} should be in V3 scope`);
}

for (const removed of ['Onion', 'Garlic', 'Carrot', 'Turmeric', 'Rice', 'Paddy']) {
  const norm = normalizeCanonicalCrop(removed);
  assert.strictEqual(isCropInDiseaseV3Scope(norm), false, `${removed} must be excluded from V3 disease scope`);
}

// Only Tomato & Potato have local benchmark-only fallback candidates; Chilli/Brinjal/Okra/Cassava must be false
assert.strictEqual(isCropSupportedByModels('tomato'), true);
assert.strictEqual(isCropSupportedByModels('potato'), true);
assert.strictEqual(isCropSupportedByModels('chilli'), false);
assert.strictEqual(isCropSupportedByModels('brinjal'), false);
assert.strictEqual(isCropSupportedByModels('okra'), false);
assert.strictEqual(isCropSupportedByModels('cassava'), false);

console.log('PASS: All CD1.1 Express disease scope checks passed.');
