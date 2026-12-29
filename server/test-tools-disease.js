const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const http = require('node:http');
const sharp = require('sharp');

const {
  normalizeCanonicalCrop,
  isCropSupportedByModels,
  validateImageBuffer,
  retrieveVerifiedAdvisory,
  mapFastApiStatus,
} = require('./services/toolsDiseaseService');

const toolsDiseaseRouter = require('./routes/toolsDisease');
const legacyDiseaseRouter = require('./routes/disease');
const CropDiagnosis = require('./models/CropDiagnosis');

test('Crop normalization and supported/unsupported model checks', () => {
  assert.equal(normalizeCanonicalCrop('Paddy'), 'rice');
  assert.equal(normalizeCanonicalCrop('நெல்'), 'rice');
  assert.equal(normalizeCanonicalCrop('Tomato'), 'tomato');
  assert.equal(normalizeCanonicalCrop('தக்காளி'), 'tomato');
  assert.equal(normalizeCanonicalCrop('Turmeric'), 'turmeric');
  assert.equal(normalizeCanonicalCrop('Onion'), 'onion');

  assert.equal(isCropSupportedByModels('rice'), true);
  assert.equal(isCropSupportedByModels('tomato'), true);
  assert.equal(isCropSupportedByModels('potato'), true);
  assert.equal(isCropSupportedByModels('maize'), true);
  assert.equal(isCropSupportedByModels('sugarcane'), true);
  assert.equal(isCropSupportedByModels('groundnut'), true);
  assert.equal(isCropSupportedByModels('cucumber'), true);

  assert.equal(isCropSupportedByModels('onion'), false);
  assert.equal(isCropSupportedByModels('banana'), false);
  assert.equal(isCropSupportedByModels('turmeric'), false);
  assert.equal(isCropSupportedByModels('cotton'), false);
  assert.equal(isCropSupportedByModels('coconut'), false);
  assert.equal(isCropSupportedByModels('carrot'), false);
  assert.equal(isCropSupportedByModels('garlic'), false);
});

test('validateImageBuffer rejects empty/corrupt buffers and accepts valid PNG', async () => {
  const emptyRes = await validateImageBuffer(Buffer.alloc(0));
  assert.equal(emptyRes.valid, false);
  assert.equal(emptyRes.status, 400);

  const corruptRes = await validateImageBuffer(Buffer.from('not-an-image'));
  assert.equal(corruptRes.valid, false);
  assert.equal(corruptRes.status, 400);

  const validPng = await sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 34, g: 139, b: 34 },
    },
  })
    .png()
    .toBuffer();

  const okRes = await validateImageBuffer(validPng);
  assert.equal(okRes.valid, true);
  assert.equal(okRes.format, 'png');
  assert.equal(okRes.width, 64);
  assert.equal(okRes.height, 64);
});

test('retrieveVerifiedAdvisory enforces safety withholding and returns TNAU/ICAR data', () => {
  const withheld = retrieveVerifiedAdvisory('rice', 'Leaf Blast', 'uncertain', 'en');
  assert.equal(withheld.knowledgeStatus, 'WITHHELD_UNSAFE_PREDICTION');
  assert.equal(withheld.evidenceStatus, 'WITHHELD');
  assert.equal(withheld.expertReferralRequired, true);

  const riceBlast = retrieveVerifiedAdvisory('rice', 'Leaf Blast', 'success', 'ta');
  assert.equal(riceBlast.knowledgeStatus, 'KNOWLEDGE_AVAILABLE');
  assert.equal(riceBlast.diseaseInformation.diseaseId, 'rice_leaf_blast');
  assert.ok(riceBlast.diseaseInformation.tamilName);
  assert.ok(Array.isArray(riceBlast.sources) && riceBlast.sources.length > 0);

  const missing = retrieveVerifiedAdvisory('tomato', 'Unknown Synthetic Spot', 'success', 'en');
  assert.equal(missing.knowledgeStatus, 'KNOWLEDGE_UNAVAILABLE');
  assert.equal(missing.expertReferralRequired, true);
});

test('mapFastApiStatus maps FastAPI V2 responses consistently', () => {
  assert.equal(
    mapFastApiStatus({ status: 'SUCCESS', disease: 'Healthy', uncertainty_status: 'PROVISIONAL_OK' }),
    'healthy'
  );
  assert.equal(
    mapFastApiStatus({ status: 'SUCCESS', disease: 'Leaf Blast', uncertainty_status: 'PROVISIONAL_OK' }),
    'success'
  );
  assert.equal(
    mapFastApiStatus({ status: 'SUCCESS', disease: 'Leaf Blast', uncertainty_status: 'UNCERTAIN_PREDICTION' }),
    'uncertain'
  );
  assert.equal(mapFastApiStatus({ status: 'CROP_MISMATCH' }), 'crop_mismatch');
  assert.equal(mapFastApiStatus({ status: 'UNSUPPORTED_CROP' }), 'unsupported_crop');
  assert.equal(mapFastApiStatus({ status: 'INVALID_IMAGE' }), 'invalid_image');
  assert.equal(mapFastApiStatus({ status: 'INFERENCE_ERROR' }), 'model_unavailable');
});

test('Express toolsDisease routes require auth and CropDiagnosis schema & legacy disease route load cleanly', async () => {
  assert.ok(CropDiagnosis.schema.path('diagnosisId'));
  assert.ok(CropDiagnosis.schema.path('cultivationId'));
  assert.ok(legacyDiseaseRouter);

  const app = express();
  app.use('/api/tools/disease', toolsDiseaseRouter);

  const srv = http.createServer(app);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const addr = srv.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const rPredict = await fetch(`${baseUrl}/api/tools/disease/predict`, { method: 'POST' });
    assert.equal(rPredict.status, 401);

    const rHistory = await fetch(`${baseUrl}/api/tools/disease/history`);
    assert.equal(rHistory.status, 401);

    const rSupported = await fetch(`${baseUrl}/api/tools/disease/supported-crops`);
    assert.equal(rSupported.status, 401);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
  }
});
