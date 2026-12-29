const fs = require('fs');
const path = require('path');

const SERVER = path.resolve(__dirname, '..');
const SRC_DIR = path.resolve(SERVER, '../docs/chatbot/AI3_3/AI3_3');
const ASSISTANT_DIR = path.join(SERVER, 'data/assistant');
const AI3_3_OUT = path.join(ASSISTANT_DIR, 'ai3_3');
fs.mkdirSync(AI3_3_OUT, { recursive: true });

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// 1. Load v3 baseline (232 records) & existing livestock baselines
const v3Index = readJson(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v3.json'));
const cattleCare = readJson(path.join(SERVER, 'data/livestock/cattle_care_knowledge_v1.json'));
const cattleFeedRules = readJson(path.join(SERVER, 'data/livestock/cattle_feed_rules_v1.json'));
const tnFeeds = readJson(path.join(SERVER, 'data/livestock/tamil_nadu_cattle_feed_v1.json'));

// 2. Load AI3.3 package
const irrKb = readJson(path.join(SRC_DIR, 'irrigation_knowledge.json'));
const lmKb = readJson(path.join(SRC_DIR, 'livestock_management_knowledge.json'));
const lhKb = readJson(path.join(SRC_DIR, 'livestock_health_knowledge.json'));
const sources = readJson(path.join(SRC_DIR, 'source_registry.json'));
const safetyContract = readJson(path.join(SRC_DIR, 'runtime_safety_contract.json'));
const ragChunks = fs
  .readFileSync(path.join(SRC_DIR, 'rag_chunks.jsonl'), 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((l) => JSON.parse(l));

const allNewEntries = [
  ...(irrKb.records || []),
  ...(lmKb.records || []),
  ...(lhKb.records || []),
];

// 3. Audit source IDs, overlaps, and conflicts
const validSourceIds = new Set((sources.sources || []).map((s) => s.sourceId || s.id));
const missingSources = [];
const overlaps = [];

for (const entry of allNewEntries) {
  for (const sid of entry.sourceIds || []) {
    if (!validSourceIds.has(sid)) {
      missingSources.push({ id: entry.id, missingSourceId: sid });
    }
  }

  const titleEn = typeof entry.title === 'string' ? entry.title : entry.title?.en || entry.id;
  const tokens = String(titleEn)
    .toLowerCase()
    .replace(/screening|warning|emergency|access|and|the|management|tracking|safety|signs|care/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4);

  const matchedV3 = (v3Index.records || []).filter((ex) => {
    const exText = `${ex.knowledgeId} ${ex.titleEn} ${(ex.keywords || []).join(' ')}`.toLowerCase();
    return tokens.some((tok) => exText.includes(tok));
  });

  if (matchedV3.length > 0) {
    overlaps.push({
      ai33Id: entry.id,
      domain: entry.domain,
      title: titleEn,
      overlapsWithV3Ids: matchedV3.slice(0, 6).map((m) => m.knowledgeId),
      treatment: 'SUPPLEMENTAL_EVIDENCE_ONLY',
    });
  }
}

const conflicts = [
  {
    id: 'AI3_3_CONFLICT_SENSOR_MOISTURE_THRESHOLD',
    detail: 'Relative IoT sensor moisture readings must not be treated as universal volumetric field-capacity thresholds across soil types.',
    severity: 'SAFETY_INVARIANT',
  },
  {
    id: 'AI3_3_CONFLICT_PADDY_VS_DRYLAND_WATER',
    detail: 'Flooded paddy water budgeting (seepage/percolation) must not be conflated with dryland ETc formulas.',
    severity: 'CROP_SYSTEM_SCOPE',
  },
  {
    id: 'AI3_3_CONFLICT_LIVESTOCK_PROTOTYPE_RATIONS',
    detail: 'Existing cattle_feed_rules_v1 (11 rules) and tamil_nadu_cattle_feed_v1 (30 feeds) are prototype references; never generate unvalidated exact animal rations or infer pregnancy from breeding dates alone.',
    severity: 'VETERINARY_SAFETY_GATE',
  },
];

// Audit actual dynamic farm data adapters
const dynamicDataAdapterAudit = [
  { capability: 'weather', routeFile: 'server/routes/weather.js', status: 'AVAILABLE', notes: 'Live & cached weather per farmId' },
  { capability: 'soil_moisture_iot', routeFile: 'server/routes/sensor.js', status: 'PARTIAL_RAW_SENSOR', notes: 'Sensor readings exist; calibration/unit validation required before irrigation decisions; no auto pump actuation' },
  { capability: 'irrigation_records', routeFile: 'server/routes/farmModules.js', status: 'AVAILABLE', notes: 'Farm irrigation logs & advisory service' },
  { capability: 'feed_inventory', routeFile: 'server/routes/feed.js', status: 'AVAILABLE', notes: 'Stock tracking & low-stock alerts; inventory math requires positive same-unit consumption' },
  { capability: 'herd_inventory', routeFile: 'server/routes/livestock.js', status: 'AVAILABLE', notes: 'Cattle profiles per user/farm' },
  { capability: 'milk_production', routeFile: 'server/routes/livestock.js', status: 'AVAILABLE', notes: 'Daily milk yield & dairy finance' },
  { capability: 'reproduction_records', routeFile: 'server/routes/reproductive.js', status: 'AVAILABLE', notes: 'Breeding/heat/calving logs; reminders are estimates, never pregnancy confirmation' },
  { capability: 'animal_health_records', routeFile: 'server/routes/livestock.js', status: 'PARTIAL_RECORDS_ONLY', notes: 'Health observations exist; no clinical diagnosis or drug prescription API' },
];

// 4. Write organized files under server/data/assistant/ai3_3/
fs.writeFileSync(path.join(AI3_3_OUT, 'irrigation_knowledge.json'), JSON.stringify(irrKb, null, 2));
fs.writeFileSync(path.join(AI3_3_OUT, 'livestock_management_knowledge.json'), JSON.stringify(lmKb, null, 2));
fs.writeFileSync(path.join(AI3_3_OUT, 'livestock_health_knowledge.json'), JSON.stringify(lhKb, null, 2));
fs.writeFileSync(path.join(AI3_3_OUT, 'source_registry.json'), JSON.stringify(sources, null, 2));
fs.writeFileSync(path.join(AI3_3_OUT, 'runtime_safety_contract.json'), JSON.stringify(safetyContract, null, 2));
fs.writeFileSync(path.join(AI3_3_OUT, 'rag_chunks.jsonl'), ragChunks.map((r) => JSON.stringify(r)).join('\n') + '\n');

// Build 84 multilingual Q&A pairs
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
        speciesScope: entry.speciesScope || 'none',
        domain: entry.domain,
        language: lang,
        translationStatus: entry.translationStatus || (lang === 'en' ? 'SOURCE_PARAPHRASE' : 'DRAFT_UNREVIEWED'),
        urgency: entry.urgency || 'NORMAL',
        urgentDoNotWaitForClarification: Boolean(entry.urgentDoNotWaitForClarification),
        question: q,
        answer: a,
        clarificationFields: entry.clarificationFields || [],
        sourceIds: entry.sourceIds || [],
        pumpControlAllowed: Boolean(entry.pumpControlAllowed),
        veterinaryPrescriptionAllowed: Boolean(entry.veterinaryPrescriptionAllowed),
        automaticRationAllowed: Boolean(entry.automaticRationAllowed),
        version: 'ai3_3_v1.0.0',
      });
    }
  }
}
fs.writeFileSync(path.join(AI3_3_OUT, 'multilingual_qa_84.jsonl'), qaPairs.map((r) => JSON.stringify(r)).join('\n') + '\n');

const auditReport = {
  version: 'ai3_3_v1.0.0',
  v3BaselineCount: v3Index.records.length,
  existingLivestockCounts: {
    cattleCareTemplates: (cattleCare.templates || []).length,
    cattleFeedRules: (cattleFeedRules.rules || []).length,
    tamilNaduCattleFeeds: (tnFeeds.feeds || []).length,
  },
  ai33EntriesCount: allNewEntries.length,
  qaPairsCount: qaPairs.length,
  ragChunksCount: ragChunks.length,
  sourcesCount: (sources.sources || []).length,
  missingSources,
  overlapsCount: overlaps.length,
  overlaps,
  conflictsCount: conflicts.length,
  conflicts,
  dynamicDataAdapterAudit,
};
fs.writeFileSync(path.join(AI3_3_OUT, 'audit_overlap_and_conflicts.json'), JSON.stringify(auditReport, null, 2));

// 5. Build krishiguard_chatbot_knowledge_index_v4.json (preserving v1, v2, v3 untouched)
const overlapMap = new Map(overlaps.map((o) => [o.ai33Id, o.overlapsWithV3Ids]));
const ai33Normalized = allNewEntries.map((entry) => {
  const titleEn = typeof entry.title === 'string' ? entry.title : entry.title?.en || entry.id;
  const titleTa = typeof entry.title === 'string' ? entry.title : entry.title?.ta || titleEn;
  return {
    knowledgeId: entry.id,
    domain: entry.domain,
    entityId: entry.cropId || entry.speciesScope || 'general',
    speciesScope: entry.speciesScope || null,
    titleEn,
    titleTa,
    contentEn: entry.answers?.en || '',
    contentTa: entry.answers?.ta || '',
    contentTanglish: entry.answers?.tanglish || '',
    keywords: [entry.id, entry.cropId, entry.speciesScope, entry.domain, titleEn].filter(Boolean),
    aliases: [],
    evidenceSources: entry.sourceIds || [],
    verificationStatus: entry.evidenceStatus || 'SOURCE_BACKED_NOT_EXPERT_VALIDATED',
    urgency: entry.urgency || 'NORMAL',
    urgentDoNotWaitForClarification: Boolean(entry.urgentDoNotWaitForClarification),
    pumpControlAllowed: false,
    veterinaryPrescriptionAllowed: false,
    automaticRationAllowed: false,
    clarificationFields: entry.clarificationFields || [],
    supplementalEvidence: overlapMap.has(entry.id),
    overlapsWithExistingIds: overlapMap.get(entry.id) || [],
    limitations: [
      'Source-backed reference only; not independently validated by an agronomist or veterinarian.',
      'No automatic pump commands, ration prescriptions, medicines, or vaccine orders.',
    ],
    serviceId: 'ai3_3_knowledge_pack',
    knowledgeVersion: 'ai3_3_v1.0.0',
  };
});

const v4Index = {
  knowledgeVersion: 'ai3_3_combined_v4.0.0',
  baselineV3RecordsCount: v3Index.records.length,
  ai33RecordsCount: ai33Normalized.length,
  totalRecords: v3Index.records.length + ai33Normalized.length,
  records: [...v3Index.records, ...ai33Normalized],
};
fs.writeFileSync(
  path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v4.json'),
  JSON.stringify(v4Index, null, 2)
);

console.log(
  JSON.stringify({
    v3BaselineCount: v3Index.records.length,
    ai33Count: ai33Normalized.length,
    v4TotalCount: v4Index.totalRecords,
    qaPairsCount: qaPairs.length,
    ragChunksCount: ragChunks.length,
    overlapsCount: overlaps.length,
    conflictsCount: conflicts.length,
    missingSourcesCount: missingSources.length,
  })
);
