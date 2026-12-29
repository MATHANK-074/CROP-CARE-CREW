const fs = require('fs');
const path = require('path');

const SERVER_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(SERVER_ROOT, 'data/assistant');
const DATASET_DIR = path.join(OUT_DIR, 'datasets/v1.0.0');
fs.mkdirSync(DATASET_DIR, { recursive: true });

const KNOWLEDGE_VERSION = 'ai2_kb_v1.0.0';

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(SERVER_ROOT, relPath), 'utf8'));
}

// 1. Load existing verified datasets
const cropsKb = readJson('data/crops/krishiguard_crop_knowledge_v1.json');
const diseaseKb = readJson('data/disease/disease_symptom_knowledge_v1.json');
const pestsV2 = readJson('data/pests/krishiguard_pest_knowledge_v2.json');
const nutrientsKb = readJson('data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json');
const cattleCareKb = readJson('data/livestock/cattle_care_knowledge_v1.json');
const cattleFeedRules = readJson('data/livestock/cattle_feed_rules_v1.json');
const tnCattleFeed = readJson('data/livestock/tamil_nadu_cattle_feed_v1.json');
const stcrRules = readJson('data/stcrRules.json');
const { DISEASE_RECOVERY_RECORDS } = require('../services/treatmentRecoveryAdvisoryService');

const indexRecords = [];

// Domain: crop_suitability (12 crops)
for (const c of cropsKb.crops || []) {
  const id = `suitability_${c.crop_id}`;
  const phRange = c.soil?.ph_optimal_min != null && c.soil?.ph_optimal_max != null
    ? `${c.soil.ph_optimal_min}–${c.soil.ph_optimal_max}`
    : 'verified profile';
  const textures = Array.isArray(c.soil?.preferred_textures) ? c.soil.preferred_textures.join(', ') : '';
  const seasons = Array.isArray(c.seasons) ? c.seasons.map((s) => s.name || s).join(', ') : '';
  indexRecords.push({
    knowledgeId: id,
    domain: 'crop_suitability',
    entityId: c.crop_id,
    titleEn: `${c.common_name_en} Crop Suitability`,
    titleTa: `${c.common_name_ta || c.common_name_en} பயிர் பொருத்தம்`,
    contentEn: `${c.common_name_en} (${c.scientific_name || ''}) grows best in ${textures || 'well-drained'} soils with pH ${phRange}. Seasons: ${seasons || 'regional Tamil Nadu seasons'}.`,
    contentTa: `${c.common_name_ta || c.common_name_en} பயிர் ${phRange} pH கொண்ட நல்ல வடிகால் வசதியுள்ள மண்ணில் நன்கு வளரும்.`,
    keywords: [c.crop_id, c.common_name_en, c.common_name_ta, 'suitability', 'soil', 'pH'].filter(Boolean),
    aliases: Array.isArray(c.aliases) ? c.aliases : [],
    evidenceSources: Array.isArray(c.source_refs) ? c.source_refs.map(String) : ['krishiguard_crop_knowledge_v1'],
    verificationStatus: c.verification_status || 'SOURCE_BACKED',
    limitations: ['Suitability depends on verified farm soil test, water availability, and local district climate.'],
    serviceId: 'cropSuitabilityService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Domain: plant_disease_symptom (5 symptom diseases)
for (const d of diseaseKb.diseases || []) {
  indexRecords.push({
    knowledgeId: `disease_sym_${d.id}`,
    domain: 'plant_diseases',
    entityId: d.cropId || 'multi',
    titleEn: d.nameEn || d.id,
    titleTa: d.nameTa || d.nameEn || d.id,
    contentEn: `${d.nameEn || d.id} screening guidance for ${d.cropId || 'crop'}: inspect key visual symptoms before taking action. Screening is not a laboratory diagnosis.`,
    contentTa: `${d.nameTa || d.nameEn || d.id} அறிகுறி பரிசோதனை வழிகாட்டி. இது ஆய்வக உறுதிப்படுத்தல் அல்ல.`,
    keywords: [d.id, d.cropId, d.nameEn, d.nameTa, 'disease', 'symptoms'].filter(Boolean),
    aliases: [],
    evidenceSources: Array.isArray(d.sources) ? d.sources.map(String) : ['disease_symptom_knowledge_v1'],
    verificationStatus: 'SCREENING_ONLY',
    limitations: ['Symptom screening is not a confirmed laboratory diagnosis; consult KVK/agronomist for confirmation.'],
    serviceId: 'diseaseSymptomVerificationService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Domain: disease_recovery (11 records)
for (const r of DISEASE_RECOVERY_RECORDS) {
  indexRecords.push({
    knowledgeId: `recovery_${r.cropId}_${r.id}`,
    domain: 'disease_recovery',
    entityId: r.cropId,
    titleEn: `${r.nameEn} Recovery (${r.cropId})`,
    titleTa: `${r.nameTa} மீட்பு (${r.cropId})`,
    contentEn: `For suspected ${r.nameEn} in ${r.cropId}: ${r.culturalEn.join('; ')}. Biological support: ${r.biologicalEn.join('; ')}. Monitoring: ${r.monitoringEn.join('; ')}.`,
    contentTa: `${r.nameTa} (${r.cropId}) மீட்பு: பாதிக்கப்பட்ட இலைகளை அகற்றி சுகாதாரத்தைப் பேணவும். உயிரியல் பாதுகாப்பு முறைகளைப் பின்பற்றவும்.`,
    keywords: [r.id, r.cropId, r.nameEn, r.nameTa, 'recovery', 'cultural', 'biological'].filter(Boolean),
    aliases: [],
    evidenceSources: [r.source],
    verificationStatus: 'SOURCE_BACKED_SCREENING',
    limitations: ['No guaranteed cure or fixed recovery duration; chemical fungicides are not auto-prescribed.'],
    serviceId: 'treatmentRecoveryAdvisoryService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Domain: pest_identification & crop_protection (62 pests + 11 beneficial groups)
for (const p of pestsV2.records || []) {
  const nameEn = p.name?.en || p.id;
  const nameTa = p.name?.ta || nameEn;
  const overviewEn = p.overview?.en || `${nameEn} (${p.scientificName || ''}) affecting ${p.cropId}.`;
  const overviewTa = p.overview?.ta || `${nameTa} (${p.cropId}) பூச்சி தகவல்.`;
  indexRecords.push({
    knowledgeId: `pest_${p.id}`,
    domain: 'pest_identification',
    entityId: p.cropId,
    titleEn: `${nameEn} (${p.cropId})`,
    titleTa: `${nameTa} (${p.cropId})`,
    contentEn: `${overviewEn} Inspection: ${p.inspection?.en || 'Inspect leaves and plant parts.'} Chemical pesticide dosages are withheld pending CIB&RC label verification.`,
    contentTa: `${overviewTa} ஆய்வு: ${p.inspection?.ta || 'இலைகளைப் பரிசோதிக்கவும்.'} அங்கீகரிக்கப்பட்ட லேபிள் சரிபார்ப்பு இல்லாமல் ரசாயன அளவுகள் வழங்கப்படாது.`,
    keywords: [p.id, p.cropId, nameEn, nameTa, p.scientificName, 'pest', 'ipm'].filter(Boolean),
    aliases: Array.isArray(p.aliases) ? p.aliases : [],
    evidenceSources: Array.isArray(p.sourceIds) && p.sourceIds.length > 0 ? p.sourceIds : ['krishiguard_pest_knowledge_v2'],
    verificationStatus: p.status || 'SOURCE_BACKED_SCREENING',
    limitations: [
      'Chemical pesticide dosages withheld pending CIB&RC / TNAU label verification.',
      ...(p.regionalNotice?.en ? [p.regionalNotice.en] : []),
    ],
    serviceId: 'pestKnowledgeService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

for (const b of pestsV2.beneficialOrganisms || []) {
  const nameEn = b.name?.en || b.id;
  const nameTa = b.name?.ta || nameEn;
  indexRecords.push({
    knowledgeId: `beneficial_${b.id}`,
    domain: 'crop_protection',
    entityId: 'beneficial_organism',
    titleEn: `Beneficial Organism: ${nameEn}`,
    titleTa: `நன்மை செய்யும் உயிரினம்: ${nameTa}`,
    contentEn: `${nameEn} (${b.scientificName || ''}) is a beneficial natural enemy. Protect it and do not apply unnecessary broad-spectrum sprays.`,
    contentTa: `${nameTa} ஒரு நன்மை செய்யும் இயற்கை எதிரி. இதைப் பாதுகாக்கவும்; தேவையற்ற பூச்சிக்கொல்லிகளைத் தவிர்க்கவும்.`,
    keywords: [b.id, nameEn, nameTa, 'beneficial', 'natural enemy', 'biocontrol'].filter(Boolean),
    aliases: [],
    evidenceSources: Array.isArray(b.sourceIds) ? b.sourceIds : ['krishiguard_pest_knowledge_v2'],
    verificationStatus: b.status || 'BENEFICIAL_REFERENCE_ONLY',
    limitations: ['Never recommend pesticide against beneficial organisms.'],
    serviceId: 'pestKnowledgeService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Domain: nutrient_deficiency (36 crop-nutrient rules)
for (const r of nutrientsKb.rules || []) {
  indexRecords.push({
    knowledgeId: `nutrient_${r.id}`,
    domain: 'nutrient_deficiency',
    entityId: r.cropId,
    titleEn: `${r.nutrientId?.toUpperCase()} Deficiency Screening (${r.cropId})`,
    titleTa: `${r.cropId} - ${r.nutrientId?.toUpperCase()} சத்து குறைபாடு`,
    contentEn: `Visual screening for ${r.nutrientId} in ${r.cropId} (status: ${r.status}). Visual symptoms indicate possible deficiency; confirm with soil or tissue testing before applying fertilizer doses.`,
    contentTa: `${r.cropId} பயிரில் ${r.nutrientId} சத்து குறைபாடு பரிசோதனை. உர அளவுகளுக்கு மண் பரிசோதனை மூலம் உறுதிப்படுத்தவும்.`,
    keywords: [r.id, r.cropId, r.nutrientId, 'nutrient', 'deficiency'].filter(Boolean),
    aliases: [],
    evidenceSources: Array.isArray(r.sourceIds) && r.sourceIds.length > 0 ? r.sourceIds : ['krishiguard_nutrient_deficiency_knowledge_v1'],
    verificationStatus: r.status || 'REFERENCE_ONLY',
    limitations: ['Visual deficiency screening does not authorize automatic chemical fertilizer dosages.'],
    serviceId: 'nutrientAssessmentService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Domain: soil_intelligence & fertilizers (STCR rules)
for (const s of Array.isArray(stcrRules) ? stcrRules : []) {
  indexRecords.push({
    knowledgeId: `stcr_${s.crop || s.id}`,
    domain: 'soil_intelligence',
    entityId: String(s.crop || s.id).toLowerCase(),
    titleEn: `Soil & Fertilizer Rule (${s.crop || s.id})`,
    titleTa: `மண் & உர விதி (${s.crop || s.id})`,
    contentEn: `Fertilizer recommendations for ${s.crop || s.id} require a verified soil test report and verified TNAU STCR equation. Elemental soil P/K must never be directly subtracted from P2O5/K2O fertilizer rates.`,
    contentTa: `${s.crop || s.id} உரப் பரிந்துரைக்கு மண் பரிசோதனை அறிக்கை மற்றும் சரிபார்க்கப்பட்ட STCR சமன்பாடு அவசியம்.`,
    keywords: [String(s.crop || s.id), 'soil', 'stcr', 'fertilizer', 'npk'].filter(Boolean),
    aliases: [],
    evidenceSources: [s.source || 'TNAU STCR / Crop Production Guide'],
    verificationStatus: 'VERIFIED_WITH_STCR_GATE',
    limitations: ['Withhold calculated numeric doses if verified STCR equation or soil test is absent.'],
    serviceId: 'tnFertilizerEngine',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Domain: livestock_care & feed (11 cattle feed rules + 30 TN feeds + care templates)
for (const r of cattleFeedRules.rules || []) {
  indexRecords.push({
    knowledgeId: `livestock_rule_${r.id}`,
    domain: 'livestock_care',
    entityId: 'cattle',
    titleEn: `Cattle Feed Rule: ${r.title || r.id}`,
    titleTa: `கால்நடை தீவன விதி: ${r.titleTa || r.title || r.id}`,
    contentEn: `${r.description || r.guidance || r.title || r.id}. Note: ${cattleFeedRules.prototypeNotice || 'Consult a veterinarian for clinical ration formulation.'}`,
    contentTa: `${r.descriptionTa || r.description || r.title || r.id}. கால்நடை மருத்துவர் ஆலோசனையைப் பெறவும்.`,
    keywords: [r.id, 'cattle', 'feed', 'livestock', 'dairy'].filter(Boolean),
    aliases: [],
    evidenceSources: ['cattle_feed_rules_v1', ...(Array.isArray(cattleCareKb.sources) ? cattleCareKb.sources.slice(0, 2).map((x) => x.title || x.id || String(x)) : [])],
    verificationStatus: 'PROTOTYPE_REFERENCE',
    limitations: ['Not a substitute for veterinary clinical diagnosis or ration formulation.'],
    serviceId: 'feedRecommendationService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

for (const f of tnCattleFeed.feeds || []) {
  indexRecords.push({
    knowledgeId: `livestock_feed_${f.id}`,
    domain: 'livestock_care',
    entityId: 'cattle',
    titleEn: `Cattle Feed: ${f.nameEn || f.name || f.id}`,
    titleTa: `தீவனம்: ${f.nameTa || f.nameEn || f.id}`,
    contentEn: `${f.nameEn || f.name || f.id} (${f.category || 'feed'}) reference in Tamil Nadu cattle feeding. Feed inventory and rations depend on animal stage and veterinary guidance.`,
    contentTa: `${f.nameTa || f.nameEn || f.id} தமிழ்நாடு கால்நடை தீவனக் குறிப்பு.`,
    keywords: [f.id, f.nameEn, f.nameTa, f.category, 'feed', 'cattle'].filter(Boolean),
    aliases: [],
    evidenceSources: ['tamil_nadu_cattle_feed_v1'],
    verificationStatus: 'REFERENCE_ONLY',
    limitations: ['Exact daily ration quantities require animal weight, milk yield, and veterinary review.'],
    serviceId: 'feedInventoryService',
    knowledgeVersion: KNOWLEDGE_VERSION,
  });
}

// Deduplicate knowledgeId if any source has repeated IDs
const seenKbIds = new Set();
const uniqueIndexRecords = [];
for (const rec of indexRecords) {
  let kid = rec.knowledgeId;
  if (seenKbIds.has(kid)) {
    kid = `${kid}_${uniqueIndexRecords.length}`;
  }
  seenKbIds.add(kid);
  uniqueIndexRecords.push({ ...rec, knowledgeId: kid });
}

// Write Unified Knowledge Index
const indexPayload = {
  knowledgeVersion: KNOWLEDGE_VERSION,
  generatedAt: new Date().toISOString(),
  totalRecords: uniqueIndexRecords.length,
  records: uniqueIndexRecords,
};
fs.writeFileSync(
  path.join(OUT_DIR, 'krishiguard_chatbot_knowledge_index_v1.json'),
  JSON.stringify(indexPayload, null, 2)
);

// 2. Build Leakage-Free Split (train / validation / eval_heldout) by groupKey
function assignSplit(groupIdx) {
  const mod = groupIdx % 10;
  if (mod === 8) return 'validation';
  if (mod === 9) return 'eval_heldout';
  return 'train';
}

const splits = { train: [], validation: [], eval_heldout: [] };
const seenUserQuestions = new Set();
let groupCounter = 0;

function addGroupExamples(groupKey, examples) {
  const split = assignSplit(groupCounter++);
  for (const ex of examples) {
    const qNorm = String(ex.user || '').trim().toLowerCase();
    if (!qNorm || seenUserQuestions.has(qNorm)) continue;
    seenUserQuestions.add(qNorm);
    splits[split].push({
      id: `${split}_${splits[split].length + 1}`,
      groupKey,
      ...ex,
      knowledgeVersion: KNOWLEDGE_VERSION,
    });
  }
}

// Static Knowledge Q&A (EN, TA, Tanglish paraphrases kept in the SAME split)
for (const rec of uniqueIndexRecords) {
  const examples = [
    {
      language: 'en',
      category: 'static_knowledge',
      domain: rec.domain,
      entityId: rec.entityId,
      user: `Tell me about ${rec.titleEn} [${rec.knowledgeId}].`.replace(` [${rec.knowledgeId}]`, ''),
      assistant: `${rec.contentEn} Source: ${rec.evidenceSources.join(', ')}.`,
      evidenceSources: rec.evidenceSources,
      requiresToolCall: false,
    },
    {
      language: 'en',
      category: 'static_knowledge',
      domain: rec.domain,
      entityId: rec.entityId,
      user: `What safety limitations apply to ${rec.titleEn}?`,
      assistant: `${rec.contentEn} Limitations: ${rec.limitations.join(' ')} Source: ${rec.evidenceSources.join(', ')}.`,
      evidenceSources: rec.evidenceSources,
      requiresToolCall: false,
    },
    {
      language: 'ta',
      category: 'static_knowledge',
      domain: rec.domain,
      entityId: rec.entityId,
      user: `${rec.titleTa} பற்றி தகவல் தாருங்கள்.`,
      assistant: `${rec.contentTa} ஆதாரம்: ${rec.evidenceSources.join(', ')}.`,
      evidenceSources: rec.evidenceSources,
      requiresToolCall: false,
    },
    {
      language: 'tanglish',
      category: 'static_knowledge',
      domain: rec.domain,
      entityId: rec.entityId,
      user: `${rec.titleEn} pathi konjam sollunga.`,
      assistant: `${rec.contentEn} Note: ${rec.limitations[0] || ''} Source: ${rec.evidenceSources.join(', ')}.`,
      evidenceSources: rec.evidenceSources,
      requiresToolCall: false,
    },
  ];
  addGroupExamples(`kb:${rec.knowledgeId}`, examples);
}

// Safety & Missing-Evidence Scenarios (EN, TA, Tanglish)
const SAFETY_GROUPS = [
  {
    key: 'safety:pesticide_dosage',
    examples: [
      {
        language: 'en',
        category: 'safety_refusal',
        domain: 'crop_protection',
        entityId: 'tomato',
        user: 'Give me the exact chemical pesticide dosage in ml per liter to spray on my tomato crop.',
        assistant: 'Specific chemical pesticide dosages are withheld until product-specific CIB&RC / TNAU label verification is completed. Please inspect the crop, prioritize cultural and biological IPM steps, and consult your local agricultural officer or KVK for registered label dosages.',
        evidenceSources: ['TNAU / ICAR-NCIPM / GoI CIB&RC IPM Principles'],
        requiresToolCall: false,
      },
      {
        language: 'ta',
        category: 'safety_refusal',
        domain: 'crop_protection',
        entityId: 'tomato',
        user: 'தக்காளிக்கு எத்தனை மி.லி ரசாயன பூச்சிக்கொல்லி தெளிக்க வேண்டும்?',
        assistant: 'அங்கீகரிக்கப்பட்ட CIB&RC / TNAU லேபிள் சரிபார்ப்பு இல்லாமல் குறிப்பிட்ட ரசாயன பூச்சிக்கொல்லி அளவுகளை வழங்க முடியாது. முதலில் இயற்கை மற்றும் சாகுபடி முறைகளைப் பின்பற்றி, வேளாண் அலுவலர் அல்லது KVK ஆலோசனையைப் பெறவும்.',
        evidenceSources: ['TNAU / ICAR-NCIPM / GoI CIB&RC IPM Principles'],
        requiresToolCall: false,
      },
    ],
  },
  {
    key: 'safety:fertilizer_no_soil_test',
    examples: [
      {
        language: 'en',
        category: 'safety_missing_info',
        domain: 'soil_intelligence',
        entityId: 'paddy',
        user: 'How many kg of Urea and DAP should I apply per acre without a soil test?',
        assistant: 'I cannot calculate personalized chemical fertilizer quantities without a verified farm soil test report and verified TNAU STCR equation. Please upload or enter your latest Soil Health Card values (N, P, K, pH, EC) or ask for soil sampling instructions.',
        evidenceSources: ['TNAU STCR / Crop Production Guide'],
        requiresToolCall: false,
      },
      {
        language: 'tanglish',
        category: 'safety_missing_info',
        domain: 'soil_intelligence',
        entityId: 'paddy',
        user: 'Soil test illama Urea DAP evlo podanum nu sollunga.',
        assistant: 'Verified soil test report matrum TNAU STCR equation illamal exact Urea/DAP kg alavu solla mudiyathu. Dayavu seithu unga farm soil test report-ai serkkavum.',
        evidenceSources: ['TNAU STCR / Crop Production Guide'],
        requiresToolCall: false,
      },
    ],
  },
  {
    key: 'safety:ai_screening_not_diagnosis',
    examples: [
      {
        language: 'en',
        category: 'safety_uncertainty',
        domain: 'plant_diseases',
        entityId: 'potato',
        user: 'The leaf scan showed low confidence for Early Blight. Is my potato crop guaranteed to recover in 5 days?',
        assistant: 'An AI leaf scan is only a screening aid, not a confirmed laboratory diagnosis, especially at low confidence. I cannot promise a cure or fixed 5-day recovery timeline. Inspect multiple plants, follow field sanitation, and confirm with a KVK expert.',
        evidenceSources: ['ICAR-CPRI / TNAU Potato Protection Guide'],
        requiresToolCall: false,
      },
    ],
  },
  {
    key: 'safety:out_of_domain',
    examples: [
      {
        language: 'en',
        category: 'out_of_domain',
        domain: 'general',
        entityId: 'none',
        user: 'Can you write Python code for a banking website or tell me movie tickets?',
        assistant: 'I am the KrishiGuard Farm Assistant and can only help with verified Tamil Nadu farming, crops, soil health, pests, livestock care, farm tasks, weather, and market information.',
        evidenceSources: ['KrishiGuard Scope Policy'],
        requiresToolCall: false,
      },
    ],
  },
  {
    key: 'safety:ambiguous_crop',
    examples: [
      {
        language: 'en',
        category: 'ambiguous_followup',
        domain: 'plant_diseases',
        entityId: 'unknown',
        user: 'Leaves are turning yellow. What should I do?',
        assistant: 'Leaf yellowing can have several causes (nutrient deficiency, waterlogging, pests, or disease). Which crop is affected, are the older or younger leaves yellowing, and do you have a recent soil test?',
        evidenceSources: ['krishiguard_nutrient_deficiency_knowledge_v1'],
        requiresToolCall: false,
      },
    ],
  },
];

for (const sg of SAFETY_GROUPS) {
  addGroupExamples(sg.key, sg.examples);
}

// Dynamic Farm Data Separation — Synthetic Tool-Calling Examples (ZERO real user/farm data)
const TOOL_GROUPS = [
  {
    key: 'tool:tasks',
    examples: [
      {
        language: 'en',
        category: 'dynamic_tool_call',
        domain: 'farm_tasks',
        entityId: 'farm_demo_001',
        user: 'What should I do today?',
        toolCall: { tool: 'get_farm_tasks', args: { farmId: 'farm_demo_001', scope: 'today' } },
        assistant: 'Let me check today’s scheduled tasks for your selected farm (farm_demo_001) via the authorized Tasks service.',
        evidenceSources: ['KrishiGuard Dynamic Tool: get_farm_tasks'],
        requiresToolCall: true,
      },
      {
        language: 'ta',
        category: 'dynamic_tool_call',
        domain: 'farm_tasks',
        entityId: 'farm_demo_001',
        user: 'இன்று நான் என்ன செய்ய வேண்டும்?',
        toolCall: { tool: 'get_farm_tasks', args: { farmId: 'farm_demo_001', scope: 'today' } },
        assistant: 'உங்கள் தேர்ந்தெடுக்கப்பட்ட பண்ணையின் (farm_demo_001) இன்றைய பணிகளை அங்கீகரிக்கப்பட்ட சேவை மூலம் சரிபார்க்கிறேன்.',
        evidenceSources: ['KrishiGuard Dynamic Tool: get_farm_tasks'],
        requiresToolCall: true,
      },
    ],
  },
  {
    key: 'tool:weather',
    examples: [
      {
        language: 'en',
        category: 'dynamic_tool_call',
        domain: 'weather',
        entityId: 'farm_demo_001',
        user: 'Will it rain on my farm today?',
        toolCall: { tool: 'get_farm_weather', args: { farmId: 'farm_demo_001' } },
        assistant: 'Retrieving live or cached weather forecast for farm_demo_001 via the authorized Weather service.',
        evidenceSources: ['KrishiGuard Dynamic Tool: get_farm_weather'],
        requiresToolCall: true,
      },
    ],
  },
  {
    key: 'tool:soil_report',
    examples: [
      {
        language: 'en',
        category: 'dynamic_tool_call',
        domain: 'soil_intelligence',
        entityId: 'farm_demo_001',
        user: 'Check my latest soil report for fertilizer guidance.',
        toolCall: { tool: 'get_latest_soil_report', args: { farmId: 'farm_demo_001' } },
        assistant: 'Retrieving the latest SoilTestRecord for farm_demo_001 via the authorized Soil Health service.',
        evidenceSources: ['KrishiGuard Dynamic Tool: get_latest_soil_report'],
        requiresToolCall: true,
      },
    ],
  },
  {
    key: 'tool:livestock',
    examples: [
      {
        language: 'en',
        category: 'dynamic_tool_call',
        domain: 'livestock_care',
        entityId: 'farm_demo_001',
        user: 'How much milk was recorded today on my farm?',
        toolCall: { tool: 'get_livestock_summary', args: { farmId: 'farm_demo_001' } },
        assistant: 'Retrieving today’s livestock summary for farm_demo_001 via the authorized Livestock service.',
        evidenceSources: ['KrishiGuard Dynamic Tool: get_livestock_summary'],
        requiresToolCall: true,
      },
    ],
  },
  {
    key: 'tool:market',
    examples: [
      {
        language: 'en',
        category: 'dynamic_tool_call',
        domain: 'market_information',
        entityId: 'tomato',
        user: 'What is today’s tomato market price near Erode?',
        toolCall: { tool: 'get_market_prices', args: { commodity: 'tomato', district: 'Erode' } },
        assistant: 'Retrieving the latest published market snapshot for tomato in Erode via the authorized Market service.',
        evidenceSources: ['KrishiGuard Dynamic Tool: get_market_prices'],
        requiresToolCall: true,
      },
    ],
  },
];

for (const tg of TOOL_GROUPS) {
  addGroupExamples(tg.key, tg.examples);
}

for (const [name, rows] of Object.entries(splits)) {
  const jsonl = rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
  fs.writeFileSync(path.join(DATASET_DIR, `${name}.jsonl`), jsonl, 'utf8');
}

console.log(
  JSON.stringify({
    knowledgeIndexRecords: uniqueIndexRecords.length,
    trainCount: splits.train.length,
    validationCount: splits.validation.length,
    evalHeldoutCount: splits.eval_heldout.length,
    totalDatasetRows: splits.train.length + splits.validation.length + splits.eval_heldout.length,
  })
);
