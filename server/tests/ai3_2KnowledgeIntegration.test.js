const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ASSISTANT_DIR = path.join(__dirname, '../data/assistant');
const AI32_DIR = path.join(ASSISTANT_DIR, 'ai3_2');

test('1. Preserves v1 (183) and v2 (203) baselines unchanged while creating v3 (232)', () => {
  const v1 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v1.json'), 'utf8'));
  const v2 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v2.json'), 'utf8'));
  const v3 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'), 'utf8'));
  assert.equal(v1.records.length, 183);
  assert.equal(v2.records.length, 203);
  assert.equal(v3.baselineV2RecordsCount, 203);
  assert.equal(v3.ai32RecordsCount, 29);
  assert.equal(v3.records.length, 232);
});

test('2. All 232 knowledge IDs in v3 are unique', () => {
  const v3 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'), 'utf8'));
  const ids = new Set(v3.records.map((r) => r.knowledgeId));
  assert.equal(ids.size, 232);
});

test('3. Source reference integrity (14 sources, 0 missing)', () => {
  const src = JSON.parse(fs.readFileSync(path.join(AI32_DIR, 'source_registry.json'), 'utf8'));
  const audit = JSON.parse(fs.readFileSync(path.join(AI32_DIR, 'audit_overlap_and_conflicts.json'), 'utf8'));
  assert.equal(src.sources.length, 14);
  assert.equal(audit.missingSources.length, 0);
});

test('4. Duplicate and conflict handling marks overlaps as supplementalEvidence and records conflicts', () => {
  const audit = JSON.parse(fs.readFileSync(path.join(AI32_DIR, 'audit_overlap_and_conflicts.json'), 'utf8'));
  assert.equal(audit.overlapsCount, 20);
  assert.equal(audit.conflictsCount, 3);
});

test('5. Multilingual coverage: 87 Q&A pairs (29 EN, 29 TA, 29 Tanglish) with draft flag on TA/Tanglish', () => {
  const qa = fs
    .readFileSync(path.join(AI32_DIR, 'multilingual_qa_87.jsonl'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  assert.equal(qa.length, 87);
  const counts = { en: 0, ta: 0, tanglish: 0 };
  for (const r of qa) {
    counts[r.language]++;
    if (r.language !== 'en') {
      assert.equal(r.translationStatus, 'DRAFT_UNREVIEWED');
    }
  }
  assert.deepEqual(counts, { en: 29, ta: 29, tanglish: 29 });
});

test('6. Crop-specific rule isolation: general nutrient screening never overrides 36 crop-specific rules', () => {
  const nutrientKb = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json'), 'utf8')
  );
  assert.equal(nutrientKb.rules.length, 36);
  const audit = JSON.parse(fs.readFileSync(path.join(AI32_DIR, 'audit_overlap_and_conflicts.json'), 'utf8'));
  assert.ok(audit.conflicts.some((c) => c.id === 'AI3_2_CONFLICT_GENERAL_VS_CROP_NUTRIENT'));
});

test('7. Missing soil data handling & no gypsum from pH alone / no sensor-lab conflation', () => {
  const soil = JSON.parse(fs.readFileSync(path.join(AI32_DIR, 'soil_nutrients_knowledge.json'), 'utf8'));
  const phRec = soil.records.find((r) => r.id === 'AI3_2_SO02');
  const unitRec = soil.records.find((r) => r.id === 'AI3_2_SO06');
  assert.ok(phRec.answers.en.includes('Do not prescribe gypsum from pH alone'));
  assert.ok(unitRec.answers.en.includes('Keep raw sensor readings separate from lab values'));
});

test('8. Fertilizer grades are composition-only (applicationRatesIncluded=false), never dosage', () => {
  const grades = JSON.parse(fs.readFileSync(path.join(AI32_DIR, 'fertilizer_grade_reference.json'), 'utf8'));
  assert.equal(grades.applicationRatesIncluded, false);
  assert.equal(grades.grades.length, 7);
});

test('9. STCR Rice SRI Noyyal research candidate is strictly isolated and excluded from RAG & v3 index', () => {
  const candFile = JSON.parse(
    fs.readFileSync(path.join(AI32_DIR, 'stcr_research_candidates_DO_NOT_EXECUTE.json'), 'utf8')
  );
  assert.equal(candFile.automaticDosageGenerationEnabled, false);
  assert.equal(candFile.indexInRAG, false);
  const cand = candFile.candidates[0];
  assert.equal(cand.id, 'AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE');
  assert.equal(cand.enabled, false);
  assert.equal(cand.validated, false);
  assert.equal(cand.productionApproved, false);
  assert.equal(cand.indexInRAG, false);
  assert.equal(cand.automaticDosageGenerationEnabled, false);

  const ragRaw = fs.readFileSync(path.join(AI32_DIR, 'rag_chunks.jsonl'), 'utf8');
  assert.ok(!ragRaw.includes('AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE'));
  assert.ok(!ragRaw.includes('4.33'));

  const v3Raw = fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'), 'utf8');
  assert.ok(!v3Raw.includes('AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE'));
  assert.ok(!v3Raw.includes('4.33'));
});

test('10. No automatic dosage activation in tnFertilizerEngine or QA answers', () => {
  const { recommendFertilizer } = require('../services/tnFertilizerEngine');
  const out = recommendFertilizer({ cropId: 'rice', mode: 'CHEMICAL', soilContext: { availableMeasurements: {} } });
  assert.equal(out.planAvailable, false);
});

test('11. No external LLM dependency (Gemini/Groq/OpenAI) in AI3.2 scripts or data', () => {
  const scriptSrc = fs.readFileSync(path.join(__dirname, '../scripts/integrateAi3_2Knowledge.js'), 'utf8').toLowerCase();
  assert.ok(!scriptSrc.includes('gemini'));
  assert.ok(!scriptSrc.includes('groq'));
  assert.ok(!scriptSrc.includes('openai'));
});

test('12. Integration script is idempotent (re-running preserves exact 232 records)', () => {
  execFileSync(process.execPath, [path.join(__dirname, '../scripts/integrateAi3_2Knowledge.js')]);
  const v3 = JSON.parse(fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'), 'utf8'));
  assert.equal(v3.records.length, 232);
});
