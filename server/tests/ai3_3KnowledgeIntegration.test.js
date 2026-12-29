const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ASSISTANT_DIR = path.join(__dirname, '../data/assistant');
const AI33_DIR = path.join(ASSISTANT_DIR, 'ai3_3');

test('1. Preserves v1 (183), v2 (203), and v3 (232) unchanged while creating v4 (260)', () => {
  const v1 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v1.json'), 'utf8'));
  const v2 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v2.json'), 'utf8'));
  const v3 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'), 'utf8'));
  const v4 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v4.json'), 'utf8'));
  assert.equal(v1.records.length, 183);
  assert.equal(v2.records.length, 203);
  assert.equal(v3.records.length, 232);
  assert.equal(v4.baselineV3RecordsCount, 232);
  assert.equal(v4.ai33RecordsCount, 28);
  assert.equal(v4.records.length, 260);
  const ids = new Set(v4.records.map((r) => r.knowledgeId));
  assert.equal(ids.size, 260);
});

test('2. Duplicate handling & source integrity (21 sources, 0 missing, 18 overlaps as supplemental)', () => {
  const src = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'source_registry.json'), 'utf8'));
  const audit = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'audit_overlap_and_conflicts.json'), 'utf8'));
  assert.equal(src.sources.length, 21);
  assert.equal(audit.missingSources.length, 0);
  assert.equal(audit.overlapsCount, 18);
  assert.equal(audit.conflictsCount, 3);
});

test('3. Multilingual coverage: 84 Q&A pairs (28 EN, 28 TA, 28 Tanglish) & crop/species scope', () => {
  const qa = fs
    .readFileSync(path.join(AI33_DIR, 'multilingual_qa_84.jsonl'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  assert.equal(qa.length, 84);
  const counts = { en: 0, ta: 0, tanglish: 0 };
  for (const r of qa) {
    counts[r.language]++;
    assert.ok(r.sourceIds.length > 0);
    assert.ok(r.cropId || r.speciesScope);
  }
  assert.deepEqual(counts, { en: 28, ta: 28, tanglish: 28 });
});

test('4. Sensor unit validation, missing/stale data, and zero water flow / zero consumption guards', () => {
  const irr = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'irrigation_knowledge.json'), 'utf8'));
  const lm = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'livestock_management_knowledge.json'), 'utf8'));
  const contract = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'runtime_safety_contract.json'), 'utf8'));

  const sensorRec = irr.records.find((r) => r.id === 'AI3_3_IR04');
  const timingRec = irr.records.find((r) => r.id === 'AI3_3_IR01');
  const stockRec = lm.records.find((r) => r.id === 'AI3_3_LM09');
  assert.ok(sensorRec.answers.en.includes('uncalibrated'));
  assert.ok(timingRec.answers.en.includes('missing or stale'));
  assert.ok(stockRec.answers.en.includes('Missing stock or consumption means no estimate'));

  assert.equal(contract.status, 'PROPOSED_NOT_IMPLEMENTED');
  const runtimeRule = contract.arithmeticOnly.find((a) => a.id === 'estimatedRuntime');
  const stockRule = contract.arithmeticOnly.find((a) => a.id === 'stockDays');
  assert.ok(runtimeRule.guards.includes('positive measured flow'));
  assert.ok(stockRule.guards.includes('positive consumption'));
});

test('5. Emergency veterinary referral priority, no IoT actuation, and no veterinary prescriptions', () => {
  const lh = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'livestock_health_knowledge.json'), 'utf8'));
  const contract = JSON.parse(fs.readFileSync(path.join(AI33_DIR, 'runtime_safety_contract.json'), 'utf8'));
  assert.equal(contract.automaticActuationAllowed, false);
  assert.equal(contract.automaticRationFormulationAllowed, false);
  assert.equal(contract.automaticVeterinaryPrescriptionAllowed, false);
  assert.equal(contract.automaticVaccineSchedulingAllowed, false);

  const urgentIds = ['AI3_3_LH01', 'AI3_3_LH02', 'AI3_3_LH03', 'AI3_3_LH04', 'AI3_3_LH05', 'AI3_3_LH06'];
  for (const id of urgentIds) {
    const rec = lh.records.find((r) => r.id === id);
    assert.ok(rec, `${id} must exist`);
    assert.equal(rec.pumpControlAllowed, false);
    assert.equal(rec.veterinaryPrescriptionAllowed, false);
    assert.equal(rec.automaticRationAllowed, false);
    assert.ok(
      rec.urgency !== 'NORMAL' || rec.urgentDoNotWaitForClarification === true,
      `${id} must preserve urgency flag`
    );
  }
});

test('6. Integration script is idempotent (re-running preserves exact 260 records)', () => {
  execFileSync(process.execPath, [path.join(__dirname, '../scripts/integrateAi3_3Knowledge.js')]);
  const v4 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v4.json'), 'utf8'));
  assert.equal(v4.records.length, 260);
});
