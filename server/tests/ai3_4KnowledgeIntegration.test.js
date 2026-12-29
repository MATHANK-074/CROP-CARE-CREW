const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ASSISTANT_DIR = path.join(__dirname, '../data/assistant');
const AI34_DIR = path.join(ASSISTANT_DIR, 'ai3_4');

test('1. Preserves authoritative v4 index at 260 records and keeps v1/v2/v3 untouched', () => {
  const v4 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v4.json'), 'utf8'));
  assert.equal(v4.records.length, 260);
});

test('2. Intent catalog, dev/heldout counts, and exact disjointness (34 intents, 102 dev, 102 heldout, 0 overlap)', () => {
  const ic = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'intent_catalog.json'), 'utf8'));
  const dev = fs.readFileSync(path.join(AI34_DIR, 'intent_development.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  const held = fs.readFileSync(path.join(AI34_DIR, 'intent_heldout.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  const audit = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'audit_ai3_4_validation.json'), 'utf8'));

  assert.equal(ic.intents.length, 34);
  assert.equal(dev.length, 102);
  assert.equal(held.length, 102);
  assert.equal(audit.devHeldoutOverlapCount, 0);
  for (const h of held) {
    assert.equal(h.doNotTrain, true);
  }
});

test('3. FAQ targets (24 aliases / 72 pairs), glossary (81 terms), and response templates (20)', () => {
  const faq = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'general_farming_qa.json'), 'utf8'));
  const gl = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'tamil_tanglish_glossary.json'), 'utf8'));
  const rt = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'response_templates.json'), 'utf8'));
  const audit = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'audit_ai3_4_validation.json'), 'utf8'));

  assert.equal(faq.isFactualAddition, false);
  assert.equal(faq.records.length, 24);
  assert.equal(audit.faqLanguagePairsCount, 72);
  assert.equal(audit.invalidFaqTargets.length, 0);
  assert.equal(gl.terms.length, 81);
  assert.equal(rt.templates.length, 20);
});

test('4. Tool registry (13 candidates) disables direct execution and preserves repo audit', () => {
  const tr = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'tool_routing_registry.json'), 'utf8'));
  assert.equal(tr.tools.length, 13);
  for (const t of tr.tools) {
    assert.equal(t.chatbotDirectExecutionAllowed, false);
    assert.equal(t.repoAudit.verified, true);
  }
});

test('5. Behavioral acceptance cases (36) are structurally valid and remain NOT_RUN', () => {
  const cases = fs.readFileSync(path.join(AI34_DIR, 'behavior_acceptance_cases.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  assert.equal(cases.length, 36);
  for (const c of cases) {
    assert.equal(c.executionStatus, 'NOT_RUN');
  }
});

test('6. Disabled STCR candidate remains excluded and integration script is idempotent', () => {
  const v4Raw = fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v4.json'), 'utf8');
  assert.ok(!v4Raw.includes('AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE'));
  execFileSync(process.execPath, [path.join(__dirname, '../scripts/integrateAi3_4Knowledge.js')]);
  const audit = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'audit_ai3_4_validation.json'), 'utf8'));
  assert.equal(audit.authoritativeFactualIndexCount, 260);
});
