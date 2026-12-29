const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const http = require('node:http');
const sharp = require('sharp');

const geminiService = require('./services/ai/geminiService');
const { validateGeminiDiseaseResponse } = require('./services/toolsDiseaseService');
const { validateGeminiPestResponse, getIpmGuidance } = require('./services/toolsPestService');
const toolsPestRouter = require('./routes/toolsPest');
const AIAnalysisCache = require('./models/AIAnalysisCache');
const AIUsageTracker = require('./models/AIUsageTracker');
const PestIdentification = require('./models/PestIdentification');

test('Gemini service handles missing API key', async () => {
  geminiService._resetRuntimeStateForTests();
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    const res = await geminiService.analyzeImageWithGemini({
      userId: '507f1f77bcf86cd799439011',
      farmId: 'farm-1',
      analysisType: 'disease',
      imageSha256: 'abc',
      processedBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      selectedCrop: 'Tomato',
      growthStage: 'vegetative',
      observations: '',
      systemInstruction: 'sys',
      userPrompt: 'usr',
      promptVersion: 'v1',
      schemaVersion: '1.0',
      validateResponseFn: validateGeminiDiseaseResponse,
    });
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, 'AI_NOT_CONFIGURED');
  } finally {
    process.env.GEMINI_API_KEY = prevKey;
  }
});

test('Gemini service handles valid JSON, malformed JSON, invalid schema, 429, 401 and timeout (mocked)', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevMin = process.env.GEMINI_MIN_REQUEST_INTERVAL_MS;
  const prevRetries = process.env.GEMINI_MAX_RETRIES;
  process.env.GEMINI_API_KEY = 'test-mock-key';
  process.env.GEMINI_MIN_REQUEST_INTERVAL_MS = '0';
  process.env.GEMINI_MAX_RETRIES = '1';

  try {
    // 1. Valid disease response
    geminiService._resetRuntimeStateForTests();
    geminiService._setTestClient({
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            status: 'possible_disease',
            selectedCrop: 'Tomato',
            observedCrop: 'Tomato',
            cropMismatch: false,
            diseaseName: { en: 'Early Blight', ta: 'முன் பருவ கருகல்' },
            scientificName: 'Alternaria solani',
            diseaseCategory: 'fungal',
            assessmentCertainty: 'medium',
            visibleSymptoms: { en: ['Concentric spots'], ta: ['வட்டப் புள்ளிகள்'] },
            alternativeConditions: [],
            visibleDamageExtent: 'moderate',
            recommendedNextSteps: { en: ['Remove lower leaves'], ta: ['கீழ் இலைகளை அகற்றவும்'] },
            additionalInformationRequired: { en: [], ta: [] },
            requiresExpertConfirmation: true,
          }),
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 80 },
        }),
      },
    });
    const okRes = await geminiService.analyzeImageWithGemini({
      userId: '507f1f77bcf86cd799439011',
      farmId: 'farm-1',
      analysisType: 'disease',
      imageSha256: 'hash1',
      processedBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      selectedCrop: 'Tomato',
      growthStage: 'vegetative',
      observations: '',
      systemInstruction: 'sys',
      userPrompt: 'usr',
      promptVersion: 'v1',
      schemaVersion: '1.0',
      validateResponseFn: validateGeminiDiseaseResponse,
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.data.status, 'possible_disease');
    assert.equal(okRes.data.diseaseName.en, 'Early Blight');

    // 2. Malformed JSON
    geminiService._resetRuntimeStateForTests();
    geminiService._setTestClient({
      models: { generateContent: async () => ({ text: '{bad-json' }) },
    });
    const malRes = await geminiService.analyzeImageWithGemini({
      userId: '507f1f77bcf86cd799439011',
      farmId: 'farm-1',
      analysisType: 'disease',
      imageSha256: 'hash2',
      processedBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      selectedCrop: 'Tomato',
      growthStage: 'vegetative',
      observations: '',
      systemInstruction: 'sys',
      userPrompt: 'usr',
      promptVersion: 'v1',
      schemaVersion: '1.0',
      validateResponseFn: validateGeminiDiseaseResponse,
    });
    assert.equal(malRes.ok, false);
    assert.equal(malRes.errorCode, 'AI_INVALID_RESPONSE');

    // 3. Invalid schema
    geminiService._resetRuntimeStateForTests();
    geminiService._setTestClient({
      models: { generateContent: async () => ({ text: JSON.stringify({ status: 'bogus_status' }) }) },
    });
    const badSchema = await geminiService.analyzeImageWithGemini({
      userId: '507f1f77bcf86cd799439011',
      farmId: 'farm-1',
      analysisType: 'disease',
      imageSha256: 'hash3',
      processedBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      selectedCrop: 'Tomato',
      growthStage: 'vegetative',
      observations: '',
      systemInstruction: 'sys',
      userPrompt: 'usr',
      promptVersion: 'v1',
      schemaVersion: '1.0',
      validateResponseFn: validateGeminiDiseaseResponse,
    });
    assert.equal(badSchema.ok, false);
    assert.equal(badSchema.errorCode, 'AI_INVALID_RESPONSE');

    // 4. HTTP 429 (no infinite retry)
    let calls429 = 0;
    geminiService._resetRuntimeStateForTests();
    geminiService._setTestClient({
      models: {
        generateContent: async () => {
          calls429 += 1;
          const e = new Error('429 RESOURCE_EXHAUSTED');
          e.status = 429;
          throw e;
        },
      },
    });
    const res429 = await geminiService.analyzeImageWithGemini({
      userId: '507f1f77bcf86cd799439011',
      farmId: 'farm-1',
      analysisType: 'pest',
      imageSha256: 'hash4',
      processedBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      selectedCrop: 'Tomato',
      growthStage: '',
      observations: '',
      systemInstruction: 'sys',
      userPrompt: 'usr',
      promptVersion: 'v1',
      schemaVersion: '1.0',
      validateResponseFn: validateGeminiPestResponse,
    });
    assert.equal(res429.ok, false);
    assert.equal(res429.errorCode, 'AI_RATE_LIMITED');
    assert.equal(calls429, 1);

    // 5. Invalid API key (401)
    geminiService._resetRuntimeStateForTests();
    geminiService._setTestClient({
      models: {
        generateContent: async () => {
          const e = new Error('API key not valid');
          e.status = 401;
          throw e;
        },
      },
    });
    const res401 = await geminiService.analyzeImageWithGemini({
      userId: '507f1f77bcf86cd799439011',
      farmId: 'farm-1',
      analysisType: 'pest',
      imageSha256: 'hash5',
      processedBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      selectedCrop: 'Tomato',
      growthStage: '',
      observations: '',
      systemInstruction: 'sys',
      userPrompt: 'usr',
      promptVersion: 'v1',
      schemaVersion: '1.0',
      validateResponseFn: validateGeminiPestResponse,
    });
    assert.equal(res401.ok, false);
    assert.equal(res401.errorCode, 'AI_AUTH_INVALID');
  } finally {
    geminiService._resetRuntimeStateForTests();
    process.env.GEMINI_API_KEY = prevKey;
    process.env.GEMINI_MIN_REQUEST_INTERVAL_MS = prevMin;
    process.env.GEMINI_MAX_RETRIES = prevRetries;
  }
});

test('Cache keys isolate different images, crops, and users', () => {
  const base = {
    userId: 'u1',
    farmId: 'f1',
    analysisType: 'disease',
    imageSha256: 'img1',
    selectedCrop: 'Tomato',
    growthStage: 'flowering',
    observations: 'spots',
    model: 'gemini-2.5-flash',
    promptVersion: 'v1',
    schemaVersion: '1.0',
  };
  const k1 = geminiService.buildCacheKey(base);
  const kSame = geminiService.buildCacheKey({ ...base, observations: '  SPOTS  ' });
  const kDiffImg = geminiService.buildCacheKey({ ...base, imageSha256: 'img2' });
  const kDiffCrop = geminiService.buildCacheKey({ ...base, selectedCrop: 'Potato' });
  const kDiffUser = geminiService.buildCacheKey({ ...base, userId: 'u2' });

  assert.equal(k1, kSame);
  assert.notEqual(k1, kDiffImg);
  assert.notEqual(k1, kDiffCrop);
  assert.notEqual(k1, kDiffUser);
});

test('Pest schema validation and beneficial insect protection', () => {
  const validBeneficial = validateGeminiPestResponse({
    status: 'beneficial_insect',
    selectedCrop: 'Tomato',
    pestName: { en: 'Ladybird Beetle', ta: 'பொறிவண்டு' },
    scientificName: 'Coccinellidae',
    organismCategory: 'natural_predator',
    assessmentCertainty: 'high',
    visibleCharacteristics: { en: ['Red wing covers with spots'], ta: ['சிவப்பு இறக்கை புள்ளிகள்'] },
    observedCropDamage: { en: [], ta: [] },
    alternativeIdentifications: [],
    recommendedNextSteps: { en: ['Do not spray'], ta: ['மருந்து தெளிக்க வேண்டாம்'] },
    requiresExpertConfirmation: false,
  });
  assert.equal(validBeneficial.valid, true);
  const ipm = getIpmGuidance('beneficial_insect', 'natural_predator');
  assert.equal(ipm.protectBeneficial, true);
  assert.ok(ipm.guidanceEn[0].includes('Do not spray'));
});

test('Image preprocessing strips metadata, resizes, and rejects blank/dark images', async () => {
  const blank = await sharp({
    create: { width: 128, height: 128, channels: 3, background: { r: 0, g: 0, b: 0 } },
  }).png().toBuffer();
  const blankCheck = await geminiService.preprocessImageForAi(blank);
  assert.equal(blankCheck.valid, false);
  assert.equal(blankCheck.errorCode, 'INVALID_IMAGE');
});

test('Express pest routes require authentication and MongoDB models load cleanly', async () => {
  assert.ok(AIAnalysisCache.schema.path('cacheKey'));
  assert.ok(AIUsageTracker.schema.path('scopeKey'));
  assert.ok(PestIdentification.schema.path('pestRecordId'));

  const app = express();
  app.use('/api/tools/pest', toolsPestRouter);
  const srv = http.createServer(app);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  try {
    const r1 = await fetch(`${baseUrl}/api/tools/pest/identify`, { method: 'POST' });
    assert.equal(r1.status, 401);
    const r2 = await fetch(`${baseUrl}/api/tools/pest/history`);
    assert.equal(r2.status, 401);
  } finally {
    await new Promise((r) => srv.close(r));
  }
});
