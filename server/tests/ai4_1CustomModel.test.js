const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { preprocessQuery } = require('../services/assistant/textPreprocessor');
const { classifyIntent, loadIntentModel } = require('../services/assistant/intentClassifier');
const { loadCorpus } = require('../services/assistant/hybridRetriever');

const AI34_DIR = path.resolve(__dirname, '../data/assistant/ai3_4');
const MODEL_PATH = path.resolve(__dirname, '../models/assistant-custom-nlp/intent_model_v1.json');

test('1. Expanded dev dataset has >= 1,020 examples (>= 340 EN, >= 340 TA, >= 340 Tanglish) disjoint from held-out', () => {
  const readJl = (p) =>
    fs
      .readFileSync(p, 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((l) => JSON.parse(l));
  const exp = readJl(path.join(AI34_DIR, 'intent_development_expanded.jsonl'));
  const held = readJl(path.join(AI34_DIR, 'intent_heldout.jsonl'));

  assert.ok(exp.length >= 1020);
  const counts = { en: 0, ta: 0, tanglish: 0 };
  const expSet = new Set();
  for (const r of exp) {
    counts[r.language] = (counts[r.language] || 0) + 1;
    expSet.add(String(r.text).trim().toLowerCase().replace(/\s+/g, ' '));
  }
  assert.ok(counts.en >= 340);
  assert.ok(counts.ta >= 340);
  assert.ok(counts.tanglish >= 340);

  for (const h of held) {
    const k = String(h.text).trim().toLowerCase().replace(/\s+/g, ' ');
    assert.ok(!expSet.has(k), `Held-out leakage detected: ${h.id}`);
  }
});

test('2. Exported portable Logistic Regression model loads cleanly and matches 34 intents', () => {
  assert.ok(fs.existsSync(MODEL_PATH));
  const { model } = loadIntentModel();
  assert.equal(model.modelType, 'logreg');
  assert.equal(model.classes.length, 34);
  assert.ok(model.vocab.length > 1000);
});

test('3. Custom model predicts core EN/TA/Tanglish intents and preserves all 260 v4 records', () => {
  const corpus = loadCorpus();
  assert.equal(corpus.records.length, 260);
  const q1 = classifyIntent(preprocessQuery('Naalaiku mazhai varuma?'), { farmId: 'f1' });
  assert.equal(q1.primaryIntent, 'weather_forecast');
  const q2 = classifyIntent(preprocessQuery('Innaiku enna velai iruku?'), { farmId: 'f1' });
  assert.equal(q2.primaryIntent, 'tasks_today');
  const q3 = classifyIntent(preprocessQuery('En maadu feed stock evlo iruku?'), { farmId: 'f1' });
  assert.equal(q3.primaryIntent, 'feed_inventory');
});
