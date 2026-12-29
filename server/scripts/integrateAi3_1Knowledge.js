const fs = require('fs');
const path = require('path');

const SERVER = path.resolve(__dirname, '..');
const SRC_DIR = path.resolve(SERVER, '../docs/chatbot/AI3_1/AI3_1');
const ASSISTANT_DIR = path.join(SERVER, 'data/assistant');
const AI3_1_OUT = path.join(ASSISTANT_DIR, 'ai3_1');
fs.mkdirSync(AI3_1_OUT, { recursive: true });

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// 1. Load existing 183-record index + crop suitability baseline
const existingIndex = readJson(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v1.json'));
const existingCrops = readJson(path.join(SERVER, 'data/crops/krishiguard_crop_knowledge_v1.json'));

// 2. Load AI3.1 datasets
const cult = readJson(path.join(SRC_DIR, 'cultivation_knowledge.json'));
const dis = readJson(path.join(SRC_DIR, 'disease_knowledge.json'));
const pest = readJson(path.join(SRC_DIR, 'pest_knowledge.json'));
const sources = readJson(path.join(SRC_DIR, 'source_registry.json'));
const ragLines = fs.readFileSync(path.join(SRC_DIR, 'rag_chunks.jsonl'), 'utf8').trim().split(/\r?\n/);
const ragChunks = ragLines.map((l) => JSON.parse(l));

const allNewEntries = [
  ...(cult.records || []),
  ...(dis.records || []),
  ...(pest.records || []),
];

// 3. Audit overlaps & conflicts against existing 183 records
const validSourceIds = new Set((sources.sources || []).map((s) => s.sourceId || s.id));
const overlaps = [];
const conflicts = [];
const missingSources = [];

for (const entry of allNewEntries) {
  for (const sid of entry.sourceIds || []) {
    if (!validSourceIds.has(sid)) {
      missingSources.push({ id: entry.id, missingSourceId: sid });
    }
  }

  const titleEn = typeof entry.title === 'string' ? entry.title : (entry.title?.en || entry.id);
  const entryTitleLow = String(titleEn || '').toLowerCase();
  const matchedExisting = (existingIndex.records || []).filter((ex) => {
    if (ex.entityId !== entry.cropId) return false;
    const exText = `${ex.knowledgeId} ${ex.titleEn} ${(ex.keywords || []).join(' ')}`.toLowerCase();
    const keyTokens = entryTitleLow
      .replace(/screening|soil and planting season|planting conditions|climate and season|soil and climate|growing conditions|planting and drainage|risk and rotation/g, '')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    return keyTokens.some((tok) => exText.includes(tok));
  });

  if (matchedExisting.length > 0) {
    overlaps.push({
      ai31Id: entry.id,
      cropId: entry.cropId,
      domain: entry.domain,
      title: titleEn,
      overlapsWithExistingIds: matchedExisting.map((m) => m.knowledgeId),
      treatment: 'SUPPLEMENTAL_EVIDENCE_ONLY',
    });
  }

  // Check pH / subtype conflicts with existing crop suitability
  const baseCrop = (existingCrops.crops || []).find((c) => c.crop_id === entry.cropId);
  if (baseCrop && entry.id === 'AI3_1_CULT03') {
    const baseMin = baseCrop.soil?.ph_optimal_min;
    const baseMax = baseCrop.soil?.ph_optimal_max;
    conflicts.push({
      ai31Id: entry.id,
      cropId: 'potato',
      field: 'preferred_ph',
      ai31Value: '4.8-5.4 (TNAU hill reference)',
      existingValue: `${baseMin}-${baseMax} (krishiguard_crop_knowledge_v1)`,
      severity: 'EXPERT_REVIEW_REQUIRED',
      resolutionPolicy: 'Keep both visible; do not convert into hard rejection rule.',
    });
  }
  if (entry.id === 'AI3_1_CULT02') {
    conflicts.push({
      ai31Id: entry.id,
      cropId: 'onion',
      field: 'subtype_calendar_scope',
      ai31Value: 'Small onion (aggregatum) only: April-May / Oct-Nov',
      existingValue: 'Generic onion profile',
      severity: 'SUBTYPE_SCOPE_GUARD',
      resolutionPolicy: 'Never apply small onion calendar automatically to big onion (bellary).',
    });
  }
}

// 4. Copy & organize structured files under server/data/assistant/ai3_1/
fs.writeFileSync(path.join(AI3_1_OUT, 'cultivation_knowledge.json'), JSON.stringify(cult, null, 2));
fs.writeFileSync(path.join(AI3_1_OUT, 'disease_knowledge.json'), JSON.stringify(dis, null, 2));
fs.writeFileSync(path.join(AI3_1_OUT, 'pest_knowledge.json'), JSON.stringify(pest, null, 2));
fs.writeFileSync(path.join(AI3_1_OUT, 'source_registry.json'), JSON.stringify(sources, null, 2));
fs.writeFileSync(path.join(AI3_1_OUT, 'rag_chunks.jsonl'), ragChunks.map((r) => JSON.stringify(r)).join('\n') + '\n');

// Build 60 multilingual Q&A pairs JSONL
const qaPairs = [];
for (const entry of allNewEntries) {
  for (const lang of ['en', 'ta', 'tanglish']) {
    const q = entry.questions?.[lang];
    const a = entry.answers?.[lang];
    if (q && a) {
      qaPairs.push({
        id: `${entry.id}_${lang}`,
        knowledgeId: entry.id,
        cropId: entry.cropId,
        domain: entry.domain,
        language: lang,
        question: q,
        answer: a,
        clarificationFields: entry.clarificationFields || [],
        sourceIds: entry.sourceIds || [],
        evidenceStatus: entry.evidenceStatus,
        chemicalAdviceStatus: entry.chemicalAdviceStatus,
        diagnosticStatus: entry.diagnosticStatus || null,
        version: 'ai3_1_v1.0.0',
      });
    }
  }
}
fs.writeFileSync(path.join(AI3_1_OUT, 'multilingual_qa_60.jsonl'), qaPairs.map((r) => JSON.stringify(r)).join('\n') + '\n');

const auditReport = {
  version: 'ai3_1_v1.0.0',
  existingBaselineCount: existingIndex.totalRecords,
  ai31EntriesCount: allNewEntries.length,
  qaPairsCount: qaPairs.length,
  ragChunksCount: ragChunks.length,
  sourcesCount: (sources.sources || []).length,
  missingSources,
  overlapsCount: overlaps.length,
  overlaps,
  conflictsCount: conflicts.length,
  conflicts,
};
fs.writeFileSync(path.join(AI3_1_OUT, 'audit_overlap_and_conflicts.json'), JSON.stringify(auditReport, null, 2));

// 5. Build non-destructive v2 combined index (preserving all 183 existing records + 20 AI3.1 records)
const overlapMap = new Map(overlaps.map((o) => [o.ai31Id, o.overlapsWithExistingIds]));
const ai31Normalized = allNewEntries.map((entry) => {
  const titleEn = typeof entry.title === 'string' ? entry.title : (entry.title?.en || entry.id);
  const titleTa = typeof entry.title === 'string' ? entry.title : (entry.title?.ta || titleEn);
  return {
  knowledgeId: entry.id,
  domain: entry.domain,
  entityId: entry.cropId,
  titleEn,
  titleTa,
  contentEn: entry.answers?.en || '',
  contentTa: entry.answers?.ta || '',
  contentTanglish: entry.answers?.tanglish || '',
  keywords: [entry.id, entry.cropId, entry.domain, titleEn].filter(Boolean),
  aliases: [],
  evidenceSources: entry.sourceIds || [],
  verificationStatus: entry.evidenceStatus || 'SOURCE_BACKED_NOT_EXPERT_VALIDATED',
  chemicalAdviceStatus: entry.chemicalAdviceStatus || 'EXCLUDED_PENDING_LABEL_VERIFICATION',
  diagnosticStatus: entry.diagnosticStatus || null,
  clarificationFields: entry.clarificationFields || [],
  supplementalEvidence: overlapMap.has(entry.id),
  overlapsWithExistingIds: overlapMap.get(entry.id) || [],
  limitations: [
    'Source-backed reference only; not field or expert validated.',
    'Tamil and Tanglish are draft translations, not independently reviewed.',
    'Chemical product, rate, and spray schedules are excluded.',
  ],
  serviceId: 'ai3_1_knowledge_pack',
  knowledgeVersion: 'ai3_1_v1.0.0',
  };
});

const v2Index = {
  knowledgeVersion: 'ai3_1_combined_v2.0.0',
  generatedAt: new Date().toISOString(),
  baselineRecordsCount: existingIndex.records.length,
  ai31RecordsCount: ai31Normalized.length,
  totalRecords: existingIndex.records.length + ai31Normalized.length,
  records: [...existingIndex.records, ...ai31Normalized],
};
fs.writeFileSync(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v2.json'), JSON.stringify(v2Index, null, 2));

console.log(JSON.stringify({
  baselineRecords: existingIndex.records.length,
  ai31Records: ai31Normalized.length,
  v2TotalRecords: v2Index.totalRecords,
  qaPairsCount: qaPairs.length,
  ragChunksCount: ragChunks.length,
  overlapsCount: overlaps.length,
  conflictsCount: conflicts.length,
  missingSourcesCount: missingSources.length,
}));
