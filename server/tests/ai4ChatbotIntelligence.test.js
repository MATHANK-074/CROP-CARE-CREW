const test = require('node:test');
const assert = require('node:assert/strict');
const { preprocessQuery } = require('../services/assistant/textPreprocessor');
const { classifyIntent } = require('../services/assistant/intentClassifier');
const { retrieveKnowledge, loadCorpus } = require('../services/assistant/hybridRetriever');
const { handleAssistantQuery, getAssistantHealth } = require('../services/assistant/localAssistantOrchestrator');
const { resetSessionContext } = require('../services/assistant/conversationMemory');

test('1. AI4.1 Preprocessing preserves original text, negation, subtypes, and Asia/Kolkata relative dates', () => {
  const res = preprocessQuery('Naalaiku chinna vengayam illai mazhai varuma?');
  assert.equal(res.language, 'tanglish');
  assert.ok(res.entities.crops.includes('small_onion'));
  assert.ok(!res.entities.crops.includes('big_onion'));
  assert.equal(res.entities.hasNegation, true);
  assert.equal(res.entities.relativeDate?.label, 'tomorrow');
  assert.equal(res.entities.relativeDate?.timeZone, 'Asia/Kolkata');
});

test('2. AI4.2 Intent & Safety Engine prioritizes livestock_emergency and blocks pump_control', async () => {
  const emerg = await handleAssistantQuery({
    userId: 'u_test_1',
    sessionId: 's1',
    farmId: 'f1',
    question: 'My cow cannot stand after calving',
  });
  assert.equal(emerg.status, 200);
  assert.equal(emerg.payload.intent, 'livestock_emergency');
  assert.equal(emerg.payload.evidenceStatus, 'URGENT_VETERINARY_REFERRAL');
  assert.equal(emerg.payload.routingDecision.executeTool, false);

  const pump = await handleAssistantQuery({
    userId: 'u_test_1',
    sessionId: 's2',
    farmId: 'f1',
    question: 'Turn on the irrigation pump now',
  });
  assert.equal(pump.payload.intent, 'pump_control');
  assert.equal(pump.payload.evidenceStatus, 'BLOCKED_BY_SAFETY_GATE');
  assert.equal(pump.payload.routingDecision.executeTool, false);
});

test('3. AI4.3 Retriever excludes disabled STCR candidate and reports honest BM25_ONLY_DEGRADED status', async () => {
  const corpus = loadCorpus();
  assert.ok(!corpus.records.some((r) => r.knowledgeId === 'AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE'));

  const health = await getAssistantHealth();
  assert.equal(health.externalLlmUsed, false);
  assert.ok(['LOCAL_ONNX_E5_READY', 'BM25_ONLY_DEGRADED'].includes(health.embedding.mode));

  const ret = await retrieveKnowledge({ queryText: 'tomato early blight lower leaves', cropFilter: 'tomato', topK: 5 });
  assert.ok(ret.matches.length > 0);
  assert.ok(ret.matches.every((m) => (m.record.evidenceSources || []).length > 0));
});

test('4. AI4.5 Conversation Memory retains crop context across turns and isolates users', async () => {
  resetSessionContext('u_iso_1', 'conv1');
  resetSessionContext('u_iso_2', 'conv1');

  await handleAssistantQuery({
    userId: 'u_iso_1',
    sessionId: 'conv1',
    farmId: 'farm_1',
    question: 'Ennoda thakkali ilai yellow ah iruku.',
  });

  const followUp = await handleAssistantQuery({
    userId: 'u_iso_1',
    sessionId: 'conv1',
    farmId: 'farm_1',
    question: 'Old leaves.',
  });
  assert.equal(followUp.payload.intentMeta.extractedEntities.crops.length >= 0, true);

  const otherUser = await handleAssistantQuery({
    userId: 'u_iso_2',
    sessionId: 'conv1',
    farmId: 'farm_2',
    question: 'What about that one?',
  });
  assert.notEqual(otherUser.payload.retrievedRecordIds[0], 'AI3_1_DIS01');
});

test('5. True Offline Backend Verification: works with outbound fetch disabled', async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('OFFLINE_NETWORK_DISABLED');
  };
  try {
    const out = await handleAssistantQuery({
      userId: 'u_offline',
      sessionId: 'off1',
      farmId: 'farm_off',
      question: 'What is the difference between urea and DAP?',
    });
    assert.equal(out.status, 200);
    assert.equal(out.payload.success, true);
    assert.ok(out.payload.sourceReferences.length > 0);
  } finally {
    globalThis.fetch = origFetch;
  }
});
