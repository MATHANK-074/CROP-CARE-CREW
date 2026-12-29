const fs = require('fs');
const path = require('path');

const SERVER = path.resolve(__dirname, '..');
const SRC_DIR = path.resolve(SERVER, '../docs/chatbot/AI3_2/AI3_2');
const ASSISTANT_DIR = path.join(SERVER, 'data/assistant');
const AI3_2_OUT = path.join(ASSISTANT_DIR, 'ai3_2');
fs.mkdirSync(AI3_2_OUT, { recursive: true });

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// 1. Load existing v2 index (203 records) and baseline references
const v2Index = readJson(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v2.json'));
const nutrientRulesKb = readJson(path.join(SERVER, 'data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json'));
const stcrLegacy = readJson(path.join(SERVER, 'data/stcrRules.json'));

// 2. Load AI3.2 package
const soilKb = readJson(path.join(SRC_DIR, 'soil_nutrients_knowledge.json'));
const chemKb = readJson(path.join(SRC_DIR, 'chemical_stcr_knowledge.json'));
const orgKb = readJson(path.join(SRC_DIR, 'organic_natural_knowledge.json'));
const sources = readJson(path.join(SRC_DIR, 'source_registry.json'));
const grades = readJson(path.join(SRC_DIR, 'fertilizer_grade_reference.json'));
const stcrCandidate = readJson(path.join(SRC_DIR, 'stcr_research_candidates_DO_NOT_EXECUTE.json'));
const ragChunks = fs
  .readFileSync(path.join(SRC_DIR, 'rag_chunks.jsonl'), 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((l) => JSON.parse(l));

// 3. Enforce STCR Research Isolation
stcrCandidate.automaticDosageGenerationEnabled = false;
stcrCandidate.indexInRAG = false;
for (const cand of stcrCandidate.candidates || []) {
  cand.enabled = false;
  cand.validated = false;
  cand.productionApproved = false;
  cand.indexInRAG = false;
  cand.automaticDosageGenerationEnabled = false;
}

const allNewEntries = [
  ...(soilKb.records || []),
  ...(chemKb.records || []),
  ...(orgKb.records || []),
];

// 4. Audit source IDs, overlaps, and conflicts
const validSourceIds = new Set((sources.sources || []).map((s) => s.sourceId || s.id));
const missingSources = [];
const overlaps = [];
const conflicts = [];

for (const entry of allNewEntries) {
  for (const sid of entry.sourceIds || []) {
    if (!validSourceIds.has(sid)) {
      missingSources.push({ id: entry.id, missingSourceId: sid });
    }
  }

  const titleEn = typeof entry.title === 'string' ? entry.title : entry.title?.en || entry.id;
  const tokens = String(titleEn)
    .toLowerCase()
    .replace(/screening|comparison|and|the|parameters|validity|forms|units|targeted|yield|calculation|reference|scope/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const matchedV2 = (v2Index.records || []).filter((ex) => {
    const exText = `${ex.knowledgeId} ${ex.titleEn} ${(ex.keywords || []).join(' ')}`.toLowerCase();
    return tokens.some((tok) => exText.includes(tok));
  });

  const matchedNutrientRules = (nutrientRulesKb.rules || []).filter((r) =>
    tokens.some((tok) => `${r.id} ${r.nutrientId}`.toLowerCase().includes(tok))
  );

  if (matchedV2.length > 0 || matchedNutrientRules.length > 0) {
    overlaps.push({
      ai32Id: entry.id,
      domain: entry.domain,
      title: titleEn,
      overlapsWithV2Ids: matchedV2.slice(0, 6).map((m) => m.knowledgeId),
      overlapsWithNutrientRuleCount: matchedNutrientRules.length,
      treatment: 'SUPPLEMENTAL_EVIDENCE_ONLY',
    });
  }
}

conflicts.push(
  {
    id: 'AI3_2_CONFLICT_STCR_NOYYAL',
    field: 'stcr_research_candidate',
    detail: 'Rice SRI Noyyal soil series (80 q/ha) coefficients are unvalidated research transcription; isolated with enabled=false and excluded from RAG.',
    severity: 'BLOCKED_FROM_EXECUTION',
  },
  {
    id: 'AI3_2_CONFLICT_GENERAL_VS_CROP_NUTRIENT',
    field: 'nutrient_deficiency_scope',
    detail: 'General nutrient deficiency symptoms (AI3_2_NU01..NU06) must never override crop-specific rules in krishiguard_nutrient_deficiency_knowledge_v1.json.',
    severity: 'SCOPE_ISOLATION_REQUIRED',
  },
  {
    id: 'AI3_2_CONFLICT_UNITS_AND_OXIDES',
    field: 'npk_forms_and_units',
    detail: 'Soil P/K (elemental, Olsen vs Bray, kg/ha vs ppm) must never be conflated with fertilizer P2O5/K2O grades or raw sensor NPK.',
    severity: 'SAFETY_INVARIANT',
  }
);

// 5. Write organized AI3.2 files under server/data/assistant/ai3_2/
fs.writeFileSync(path.join(AI3_2_OUT, 'soil_nutrients_knowledge.json'), JSON.stringify(soilKb, null, 2));
fs.writeFileSync(path.join(AI3_2_OUT, 'chemical_stcr_knowledge.json'), JSON.stringify(chemKb, null, 2));
fs.writeFileSync(path.join(AI3_2_OUT, 'organic_natural_knowledge.json'), JSON.stringify(orgKb, null, 2));
fs.writeFileSync(path.join(AI3_2_OUT, 'source_registry.json'), JSON.stringify(sources, null, 2));
fs.writeFileSync(path.join(AI3_2_OUT, 'fertilizer_grade_reference.json'), JSON.stringify(grades, null, 2));
fs.writeFileSync(
  path.join(AI3_2_OUT, 'stcr_research_candidates_DO_NOT_EXECUTE.json'),
  JSON.stringify(stcrCandidate, null, 2)
);
fs.writeFileSync(
  path.join(AI3_2_OUT, 'rag_chunks.jsonl'),
  ragChunks.map((r) => JSON.stringify(r)).join('\n') + '\n'
);

// Build 87 multilingual Q&A pairs
const qaPairs = [];
for (const entry of allNewEntries) {
  for (const lang of ['en', 'ta', 'tanglish']) {
    const q = entry.questions?.[lang];
    const a = entry.answers?.[lang];
    if (q && a) {
      qaPairs.push({
        id: `${entry.id}_${lang}`,
        knowledgeId: entry.id,
        cropId: entry.cropId || 'general',
        domain: entry.domain,
        language: lang,
        translationStatus: lang === 'en' ? 'SOURCE_PARAPHRASE' : 'DRAFT_UNREVIEWED',
        question: q,
        answer: a,
        clarificationFields: entry.clarificationFields || [],
        sourceIds: entry.sourceIds || [],
        evidenceStatus: entry.evidenceStatus || 'SOURCE_BACKED_NOT_EXPERT_VALIDATED',
        chemicalAdviceStatus: entry.chemicalAdviceStatus || 'COMPOSITION_OR_REFERENCE_ONLY_NO_DOSAGE',
        version: 'ai3_2_v1.0.0',
      });
    }
  }
}
fs.writeFileSync(
  path.join(AI3_2_OUT, 'multilingual_qa_87.jsonl'),
  qaPairs.map((r) => JSON.stringify(r)).join('\n') + '\n'
);

const auditReport = {
  version: 'ai3_2_v1.0.0',
  v2BaselineCount: v2Index.records.length,
  ai32EntriesCount: allNewEntries.length,
  qaPairsCount: qaPairs.length,
  ragChunksCount: ragChunks.length,
  sourcesCount: (sources.sources || []).length,
  fertilizerGradesCount: (grades.grades || []).length,
  disabledStcrCandidatesCount: (stcrCandidate.candidates || []).length,
  stcrLegacyRulesCount: Array.isArray(stcrLegacy) ? stcrLegacy.length : 0,
  missingSources,
  overlapsCount: overlaps.length,
  overlaps,
  conflictsCount: conflicts.length,
  conflicts,
};
fs.writeFileSync(
  path.join(AI3_2_OUT, 'audit_overlap_and_conflicts.json'),
  JSON.stringify(auditReport, null, 2)
);

// 6. Build krishiguard_chatbot_knowledge_index_v3.json (preserving v1 & v2 untouched)
const overlapMap = new Map(overlaps.map((o) => [o.ai32Id, o.overlapsWithV2Ids]));
const ai32Normalized = allNewEntries.map((entry) => {
  const titleEn = typeof entry.title === 'string' ? entry.title : entry.title?.en || entry.id;
  const titleTa = typeof entry.title === 'string' ? entry.title : entry.title?.ta || titleEn;
  return {
    knowledgeId: entry.id,
    domain: entry.domain,
    entityId: entry.cropId || 'general',
    titleEn,
    titleTa,
    contentEn: entry.answers?.en || '',
    contentTa: entry.answers?.ta || '',
    contentTanglish: entry.answers?.tanglish || '',
    keywords: [entry.id, entry.cropId || 'general', entry.domain, titleEn].filter(Boolean),
    aliases: [],
    evidenceSources: entry.sourceIds || [],
    verificationStatus: entry.evidenceStatus || 'SOURCE_BACKED_NOT_EXPERT_VALIDATED',
    chemicalAdviceStatus: entry.chemicalAdviceStatus || 'COMPOSITION_OR_REFERENCE_ONLY_NO_DOSAGE',
    clarificationFields: entry.clarificationFields || [],
    supplementalEvidence: overlapMap.has(entry.id),
    overlapsWithExistingIds: overlapMap.get(entry.id) || [],
    limitations: [
      'Source-backed reference only; not field or expert validated.',
      'Tamil and Tanglish are draft translations until independently reviewed.',
      'No automatic fertilizer or amendment dosage.',
    ],
    serviceId: 'ai3_2_knowledge_pack',
    knowledgeVersion: 'ai3_2_v1.0.0',
  };
});

const v3Index = {
  knowledgeVersion: 'ai3_2_combined_v3.0.0',
  baselineV2RecordsCount: v2Index.records.length,
  ai32RecordsCount: ai32Normalized.length,
  totalRecords: v2Index.records.length + ai32Normalized.length,
  records: [...v2Index.records, ...ai32Normalized],
};
fs.writeFileSync(
  path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'),
  JSON.stringify(v3Index, null, 2)
);

console.log(
  JSON.stringify({
    v2BaselineCount: v2Index.records.length,
    ai32Count: ai32Normalized.length,
    v3TotalCount: v3Index.totalRecords,
    qaPairsCount: qaPairs.length,
    ragChunksCount: ragChunks.length,
    overlapsCount: overlaps.length,
    conflictsCount: conflicts.length,
    missingSourcesCount: missingSources.length,
  })
);
