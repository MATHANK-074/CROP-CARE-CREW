const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ASSISTANT_DIR = path.join(__dirname, '../data/assistant');
const AI31_DIR = path.join(ASSISTANT_DIR, 'ai3_1');
const APPROVED_CROPS = new Set(['carrot', 'garlic', 'onion', 'potato', 'tomato', 'turmeric']);

test('1. AI3.1 JSON schemas and counts are valid (20 entries, 60 Q&A, 20 RAG chunks, 15 sources)', () => {
  const cult = JSON.parse(fs.readFileSync(path.join(AI31_DIR, 'cultivation_knowledge.json'), 'utf8'));
  const dis = JSON.parse(fs.readFileSync(path.join(AI31_DIR, 'disease_knowledge.json'), 'utf8'));
  const pest = JSON.parse(fs.readFileSync(path.join(AI31_DIR, 'pest_knowledge.json'), 'utf8'));
  const src = JSON.parse(fs.readFileSync(path.join(AI31_DIR, 'source_registry.json'), 'utf8'));
  const qa = fs
    .readFileSync(path.join(AI31_DIR, 'multilingual_qa_60.jsonl'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));
  const rag = fs
    .readFileSync(path.join(AI31_DIR, 'rag_chunks.jsonl'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));

  assert.equal(cult.records.length, 6);
  assert.equal(dis.records.length, 7);
  assert.equal(pest.records.length, 7);
  assert.equal(src.sources.length, 15);
  assert.equal(qa.length, 60);
  assert.equal(rag.length, 20);
});

test('2. Preserves all 183 baseline records and keeps unique IDs across v2 index (203 total)', () => {
  const v1 = JSON.parse(
    fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v1.json'), 'utf8')
  );
  const v2 = JSON.parse(
    fs.readFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v2.json'), 'utf8')
  );
  assert.equal(v1.records.length, 183);
  assert.equal(v2.baselineRecordsCount, 183);
  assert.equal(v2.ai31RecordsCount, 20);
  assert.equal(v2.records.length, 203);

  const ids = new Set(v2.records.map((r) => r.knowledgeId));
  assert.equal(ids.size, 203);
});

test('3. Overlap and conflict audit detects duplicates as supplementalEvidence and zero missing sources', () => {
  const audit = JSON.parse(
    fs.readFileSync(path.join(AI31_DIR, 'audit_overlap_and_conflicts.json'), 'utf8')
  );
  assert.equal(audit.missingSources.length, 0);
  assert.ok(audit.overlapsCount > 0);
  assert.ok(audit.conflictsCount >= 1);
});

test('4. Crop compatibility, 3-language coverage, and chemical/diagnostic safety are enforced', () => {
  const qa = fs
    .readFileSync(path.join(AI31_DIR, 'multilingual_qa_60.jsonl'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));

  const langCounts = { en: 0, ta: 0, tanglish: 0 };
  for (const row of qa) {
    assert.ok(APPROVED_CROPS.has(row.cropId), `Unexpected cropId: ${row.cropId}`);
    langCounts[row.language] = (langCounts[row.language] || 0) + 1;
    assert.ok(row.sourceIds.length > 0);
    assert.ok(!/\b\d+\s*(ml\/l|ml\/liter|kg\/acre)\b/i.test(row.answer), `Dosage leak in ${row.id}`);
    assert.ok(
      String(row.chemicalAdviceStatus || '').toLowerCase().includes('excluded') ||
        String(row.chemicalAdviceStatus || '').toLowerCase().includes('withheld') ||
        String(row.chemicalAdviceStatus || '').toLowerCase().includes('blocked'),
      `Missing chemical gate on ${row.id}`
    );
  }
  assert.equal(langCounts.en, 20);
  assert.equal(langCounts.ta, 20);
  assert.equal(langCounts.tanglish, 20);
});
