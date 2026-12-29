const fs = require('fs');
const path = require('path');

const SERVER = path.resolve(__dirname, '..');
const SRC_DIR = path.resolve(SERVER, '../docs/chatbot/AI3_4/AI3_4');
const ASSISTANT_DIR = path.join(SERVER, 'data/assistant');
const AI3_4_OUT = path.join(ASSISTANT_DIR, 'ai3_4');
fs.mkdirSync(AI3_4_OUT, { recursive: true });

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readJsonl = (p) =>
  fs
    .readFileSync(p, 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));

// 1. Load authoritative v4 factual index (260 records) — DO NOT MODIFY
const v4Index = readJson(path.join(ASSISTANT_DIR, 'krishiguard_chatbot_knowledge_index_v4.json'));
const v4Ids = new Set((v4Index.records || []).map((r) => r.knowledgeId));

// 2. Load AI3.4 pack
const intentCatalog = readJson(path.join(SRC_DIR, 'intent_catalog.json'));
const devExamples = readJsonl(path.join(SRC_DIR, 'intent_development.jsonl'));
const heldoutExamples = readJsonl(path.join(SRC_DIR, 'intent_heldout.jsonl'));
const glossary = readJson(path.join(SRC_DIR, 'tamil_tanglish_glossary.json'));
const faq = readJson(path.join(SRC_DIR, 'general_farming_qa.json'));
const templates = readJson(path.join(SRC_DIR, 'response_templates.json'));
const toolRegistry = readJson(path.join(SRC_DIR, 'tool_routing_registry.json'));
const behaviorCases = readJsonl(path.join(SRC_DIR, 'behavior_acceptance_cases.jsonl'));

// 3. Validate disjointness between development and heldout
const normText = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const devSet = new Set(devExamples.map((e) => normText(e.utterance || e.text || e.query)));
const heldSet = new Set(heldoutExamples.map((e) => normText(e.utterance || e.text || e.query)));
let overlapUtterances = 0;
for (const u of devSet) {
  if (heldSet.has(u)) overlapUtterances++;
}

// 4. Validate FAQ targets against v4 factual index (260 records)
const invalidFaqTargets = [];
let faqLanguagePairs = 0;
for (const rec of faq.records || []) {
  const targetId = rec.targetRecordId || rec.targetKnowledgeId || rec.targetId;
  if (!v4Ids.has(targetId)) {
    invalidFaqTargets.push({ id: rec.id, targetId });
  }
  const qObj = rec.questions || rec.question || {};
  for (const lang of ['en', 'ta', 'tanglish']) {
    if (qObj[lang]) faqLanguagePairs++;
  }
}

// 5. Enrich tool registry with verified Express route audit (keeping chatbotDirectExecutionAllowed=false)
const VERIFIED_ROUTE_MAP = {
  get_farm_weather: { routeFile: 'server/routes/weather.js', verified: true, auth: true, ownership: true, note: 'Returns current, todayForecast, hourlyForecast, and openMeteo dailyForecast' },
  list_user_farms: { routeFile: 'server/routes/farms.js', verified: true, auth: true, ownership: true, note: 'User-scoped farm list' },
  list_active_crops: { routeFile: 'server/routes/farmModules.js', verified: true, auth: true, ownership: true, note: 'Active cultivation cycles per farmId' },
  get_farm_tasks: { routeFile: 'server/routes/farmModules.js', verified: true, auth: true, ownership: true, note: 'Tasks + summary per farmId' },
  create_confirmed_followup_task: { routeFile: 'server/routes/treatmentRecovery.js', verified: true, auth: true, ownership: true, note: 'Requires confirmed===true; blocks chemical spray tasks; deduplicates' },
  get_latest_soil_report: { routeFile: 'server/routes/soilHealth.js', verified: true, auth: true, ownership: true, note: 'Soil reports per farmId' },
  evaluate_crop_suitability: { routeFile: 'server/routes/tnCropRecommendations.js', verified: true, auth: true, ownership: true, note: 'Deterministic suitability engine; also available offline on mobile' },
  get_treatment_recovery_advisory: { routeFile: 'server/routes/treatmentRecovery.js', verified: true, auth: true, ownership: true, note: 'Deterministic TR advisory; chemical dosages withheld' },
  analyze_plant_disease: { routeFile: 'server/routes/toolsDisease.js', verified: true, auth: true, ownership: true, note: 'Requires image upload; screening only' },
  identify_crop_pest: { routeFile: 'server/routes/toolsPest.js', verified: true, auth: true, ownership: true, note: 'Requires image/symptoms; chemical guidance withheld' },
  get_livestock_summary: { routeFile: 'server/routes/livestock.js', verified: true, auth: true, ownership: true, note: 'Herd/milk summary; feed inventory is /api/feed and breeding is /api/reproductive' },
  get_market_prices: { routeFile: 'server/routes/market.js', verified: true, auth: false, ownership: false, note: 'Public market snapshot (/api/market/prices); /api/market/my-crops requires auth' },
  get_notifications: { routeFile: 'server/routes/notifications.js', verified: true, auth: true, ownership: false, note: 'User-scoped notifications and unread count' },
};

const auditedTools = (toolRegistry.tools || []).map((t) => ({
  ...t,
  chatbotDirectExecutionAllowed: false,
  repoAudit: VERIFIED_ROUTE_MAP[t.toolName] || { verified: false },
}));

// 6. Write organized AI3.4 artifacts under server/data/assistant/ai3_4/
fs.writeFileSync(path.join(AI3_4_OUT, 'intent_catalog.json'), JSON.stringify(intentCatalog, null, 2));
fs.writeFileSync(
  path.join(AI3_4_OUT, 'intent_development.jsonl'),
  devExamples.map((r) => JSON.stringify({ ...r, split: 'development', translationStatus: 'DRAFT_UNREVIEWED' })).join('\n') + '\n'
);
fs.writeFileSync(
  path.join(AI3_4_OUT, 'intent_heldout.jsonl'),
  heldoutExamples.map((r) => JSON.stringify({ ...r, split: 'heldout', doNotTrain: true, translationStatus: 'DRAFT_UNREVIEWED' })).join('\n') + '\n'
);
fs.writeFileSync(path.join(AI3_4_OUT, 'tamil_tanglish_glossary.json'), JSON.stringify(glossary, null, 2));
fs.writeFileSync(path.join(AI3_4_OUT, 'general_farming_qa.json'), JSON.stringify({ ...faq, isFactualAddition: false }, null, 2));
fs.writeFileSync(path.join(AI3_4_OUT, 'response_templates.json'), JSON.stringify(templates, null, 2));
fs.writeFileSync(
  path.join(AI3_4_OUT, 'tool_routing_registry.json'),
  JSON.stringify({ ...toolRegistry, status: 'REPO_AUDITED_EXECUTION_DISABLED', tools: auditedTools }, null, 2)
);
fs.writeFileSync(
  path.join(AI3_4_OUT, 'behavior_acceptance_cases.jsonl'),
  behaviorCases.map((b) => JSON.stringify({ ...b, executionStatus: 'NOT_RUN' })).join('\n') + '\n'
);

const auditSummary = {
  version: 'ai3_4_v1.0.0',
  authoritativeFactualIndexCount: v4Index.records.length,
  intentsCount: (intentCatalog.intents || []).length,
  developmentExamplesCount: devExamples.length,
  heldoutExamplesCount: heldoutExamples.length,
  devHeldoutOverlapCount: overlapUtterances,
  glossaryTermsCount: (glossary.terms || []).length,
  faqAliasesCount: (faq.records || []).length,
  faqLanguagePairsCount: faqLanguagePairs,
  invalidFaqTargets,
  responseTemplatesCount: (templates.templates || []).length,
  toolCandidatesCount: auditedTools.length,
  behaviorCasesCount: behaviorCases.length,
};
fs.writeFileSync(path.join(AI3_4_OUT, 'audit_ai3_4_validation.json'), JSON.stringify(auditSummary, null, 2));

console.log(JSON.stringify(auditSummary));
