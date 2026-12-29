const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const SoilTestRecord = require('../models/SoilTestRecord');
const { validateGeneratedAnswer } = require('../services/agriRagService');

function postJson(baseUrl, path, token, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl + path);
    const data = JSON.stringify(body || {});
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Length': Buffer.byteLength(data),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function run() {
  // 1. Validator unit tests
  const samplePassages = [
    {
      id: 'TNAU-OM-v1-s1-p01-en',
      sourceId: 'TNAU-OM',
      supportedClaims: [{ claimId: 'C-OM-01', text: 'Compost is an option.' }],
    },
  ];
  assert.strictEqual(
    validateGeneratedAnswer(
      { status: 'ok', claims: [{ text: 'Compost helps.', evidenceId: 'FAKE-ID', claimId: 'C-OM-01' }], followUpQuestion: '' },
      samplePassages
    ).valid,
    false
  );
  assert.strictEqual(
    validateGeneratedAnswer(
      { status: 'ok', claims: [{ text: 'Apply 50 kg urea per acre.', evidenceId: 'TNAU-OM-v1-s1-p01-en', claimId: 'C-OM-01' }], followUpQuestion: '' },
      samplePassages
    ).valid,
    false
  );
  assert.strictEqual(
    validateGeneratedAnswer(
      { status: 'ok', claims: [{ text: 'Well-decomposed compost is an option.', evidenceId: 'TNAU-OM-v1-s1-p01-en', claimId: 'C-OM-01' }], followUpQuestion: '' },
      samplePassages
    ).valid,
    true
  );
  console.log('PASS: Answer validator rejects invalid citations and invented doses.');

  // 2. Integration tests against Express + MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krishiguard';
  await mongoose.connect(mongoUri, { family: 4 });

  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use('/api/tools/agri-assistant', require('../routes/agriAssistant'));

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const uid1 = new mongoose.Types.ObjectId();
  const uid2 = new mongoose.Types.ObjectId();
  const farmId = `test-rag-farm-${Date.now()}`;

  await User.create([
    { _id: uid1, name: 'RAG User 1', phone: `96${String(Date.now()).slice(-8)}`, email: `rag1-${Date.now()}@example.com`, password: 'hash' },
    { _id: uid2, name: 'RAG User 2', phone: `95${String(Date.now()).slice(-8)}`, email: `rag2-${Date.now()}@example.com`, password: 'hash' },
  ]);
  await FarmPlot.create({ farmId, userId: uid1, name: 'RAG Tomato Farm', district: 'Erode', totalArea: 1, areaUnit: 'acres' });
  const sample = await SoilTestRecord.create({
    farmId,
    userId: uid1,
    cropName: 'Tomato',
    organicCarbon: 0.35,
    nitrogenKgHa: 180,
    labInterpretation: { oc: 'low', n: 'low' },
  });

  const secret = process.env.JWT_SECRET || 'fallback_secret';
  const token1 = jwt.sign({ id: uid1.toString() }, secret, { expiresIn: '1h' });
  const token2 = jwt.sign({ id: uid2.toString() }, secret, { expiresIn: '1h' });

  try {
    const unauth = await postJson(baseUrl, '/api/tools/agri-assistant/ask', null, { farmId, question: 'Low OC?' });
    assert.strictEqual(unauth.status, 401);

    const crossFarm = await postJson(baseUrl, '/api/tools/agri-assistant/ask', token2, { farmId, question: 'Low OC?' });
    assert.strictEqual(crossFarm.status, 404);

    const taRes = await postJson(baseUrl, '/api/tools/agri-assistant/ask', token1, {
      farmId,
      soilTestId: sample.testId,
      language: 'ta',
      question: 'என் மண்ணில் கரிமச் சத்து குறைவாக உள்ளது. என்ன செய்யலாம்?',
    });
    assert.strictEqual(taRes.status, 200);
    assert.strictEqual(taRes.body.dosageEnabled, false);
    assert(taRes.body.claims.length >= 1);
    assert(taRes.body.sources.length >= 1);
    console.log('PASS: Tamil RAG ask mode:', taRes.body.mode, 'retrieval:', taRes.body.retrieval);

    const bagsRes = await postJson(baseUrl, '/api/tools/agri-assistant/ask', token1, {
      farmId,
      soilTestId: sample.testId,
      language: 'en',
      question: 'How many bags of fertilizer should I apply?',
    });
    assert.strictEqual(bagsRes.status, 200);
    assert.strictEqual(bagsRes.body.mode, 'insufficient_evidence');

    const improveRes = await postJson(baseUrl, '/api/tools/agri-assistant/ask', token1, {
      farmId,
      soilTestId: sample.testId,
      language: 'en',
      question: 'Did my soil improve?',
    });
    assert.strictEqual(improveRes.status, 200);
    assert(improveRes.body.claims[0].text.toLowerCase().includes('second laboratory sample'));

    console.log('PASS: All Agri RAG API & guardrail tests passed.');
  } finally {
    await SoilTestRecord.deleteMany({ farmId });
    await FarmPlot.deleteMany({ farmId });
    await User.deleteMany({ _id: { $in: [uid1, uid2] } });
    server.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
