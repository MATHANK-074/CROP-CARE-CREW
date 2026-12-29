const fs = require('fs');
const path = require('path');

const KB_V2_PATH = path.join(__dirname, '../data/pests/krishiguard_pest_knowledge_v2.json');
const KB_V1_PATH = path.join(__dirname, '../data/pests/krishiguard_pest_knowledge_v1.json');

const CROP_LABELS = {
  tomato: { en: 'Tomato', ta: 'தக்காளி' },
  potato: { en: 'Potato', ta: 'உருளைக்கிழங்கு' },
  onion: { en: 'Onion', ta: 'வெங்காயம்' },
  garlic: { en: 'Garlic', ta: 'பூண்டு' },
  carrot: { en: 'Carrot', ta: 'கேரட்' },
  turmeric: { en: 'Turmeric', ta: 'மஞ்சள்' },
};

const CROP_ALIASES = {
  tomato: 'tomato',
  'தக்காளி': 'tomato',
  potato: 'potato',
  'உருளைக்கிழங்கு': 'potato',
  onion: 'onion',
  'வெங்காயம்': 'onion',
  garlic: 'garlic',
  'பூண்டு': 'garlic',
  carrot: 'carrot',
  'கேரட்': 'carrot',
  turmeric: 'turmeric',
  'மஞ்சள்': 'turmeric',
};

const PART_LABELS = {
  leaf: { en: 'Leaf', ta: 'இலை' },
  fruit: { en: 'Fruit / Pod', ta: 'காய்' },
  shoot: { en: 'Shoot / Tip', ta: 'தளிர் / நுனி' },
  stem: { en: 'Stem', ta: 'தண்டு' },
  pseudostem: { en: 'Pseudostem', ta: 'போலித்தண்டு' },
  tuber: { en: 'Tuber', ta: 'கிழங்கு' },
  bulb: { en: 'Bulb / Clove', ta: 'பூண்டுப் பல் / கிழங்கு' },
  root: { en: 'Root', ta: 'வேர்' },
  rhizome: { en: 'Rhizome', ta: 'மஞ்சள் கிழங்கு' },
  seedling: { en: 'Seedling', ta: 'நாற்று' },
  flower: { en: 'Flower', ta: 'பூ' },
  not_sure: { en: 'Not sure', ta: 'தெரியவில்லை' },
};

const SYMPTOM_SIGNALS = {
  fruit_holes: {
    label: { en: 'Round holes in fruit', ta: 'காயில் வட்டத் துளைகள்' },
    parts: ['fruit'],
    pests: ['tomato_fruit_borer', 'tomato_pinworm'],
  },
  leaf_tunnels: {
    label: { en: 'Winding tunnels or mines in leaves', ta: 'இலையில் வளைந்த சுரங்கத் தடங்கள்' },
    parts: ['leaf'],
    pests: ['tomato_leafminer', 'tomato_pinworm', 'potato_tuber_moth'],
  },
  silvery_streaks: {
    label: { en: 'Silvery leaf scars or feeding streaks', ta: 'இலையில் வெள்ளி நிறத் தடங்கள்' },
    parts: ['leaf'],
    pests: ['onion_thrips', 'garlic_thrips', 'tomato_thrips', 'turmeric_thrips'],
  },
  sticky_honeydew: {
    label: { en: 'Sticky honeydew, curling, or distorted shoots', ta: 'ஒட்டும் தேன்பசை அல்லது இலை சுருளுதல்' },
    parts: ['leaf', 'shoot'],
    pests: ['tomato_whitefly', 'potato_aphid', 'potato_whitefly', 'tomato_striped_mealybug'],
  },
  cut_seedlings: {
    label: { en: 'Seedlings cut near soil level or chewed tubers', ta: 'மண் மட்டத்தில் வெட்டப்பட்ட நாற்று / கடித்த கிழங்கு' },
    parts: ['stem', 'tuber'],
    pests: ['potato_cutworm'],
  },
  tuber_tunnels: {
    label: { en: 'Tunnels near tuber eyes or stored tubers', ta: 'கிழங்கு முளைக்கண் அருகே சுரங்கங்கள்' },
    parts: ['tuber', 'leaf', 'stem'],
    pests: ['potato_tuber_moth'],
  },
  wilting_shoot_frass: {
    label: { en: 'Bore hole with frass and drying central shoot', ta: 'துளையில் புழுக் கழிவு மற்றும் நடுத்தளிர் காய்தல்' },
    parts: ['pseudostem', 'leaf'],
    pests: ['turmeric_shoot_borer'],
  },
  folded_leaves: {
    label: { en: 'Folded or rolled leaves with larva inside', ta: 'மடிந்த இலைகளுக்குள் புழு' },
    parts: ['leaf'],
    pests: ['turmeric_leaf_roller'],
  },
  rhizome_scales: {
    label: { en: 'Small scale coverings or shrivelling on rhizomes', ta: 'கிழங்கில் சிறிய செதில் பூச்சிகள் அல்லது சுருக்கம்' },
    parts: ['rhizome'],
    pests: ['turmeric_rhizome_scale'],
  },
  root_galls: {
    label: { en: 'Root galls or knotted roots', ta: 'வேரில் முடிச்சுகள்' },
    parts: ['root'],
    pests: ['carrot_root_knot'],
  },
};

let cachedKb = null;
let cachedV1Ids = null;

function loadV1Ids() {
  if (cachedV1Ids) return cachedV1Ids;
  try {
    const raw = fs.readFileSync(KB_V1_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    cachedV1Ids = (parsed.records || []).map((r) => r.id);
  } catch {
    cachedV1Ids = [];
  }
  return cachedV1Ids;
}

function loadPestKnowledgeBase() {
  if (cachedKb) return cachedKb;
  const raw = fs.readFileSync(KB_V2_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  const validation = validatePestKnowledgeBase(parsed);
  if (!validation.valid) {
    throw new Error(`Invalid pest knowledge base V2: ${validation.errors.join('; ')}`);
  }
  cachedKb = parsed;
  return cachedKb;
}

function validatePestKnowledgeBase(kb) {
  const errors = [];
  if (!kb || typeof kb !== 'object') {
    return { valid: false, errors: ['Knowledge base root is not an object'] };
  }
  if (!Array.isArray(kb.crops) || kb.crops.length === 0) {
    errors.push('Missing crops array');
  }
  if (!Array.isArray(kb.records) || kb.records.length === 0) {
    errors.push('Missing records array');
  }
  if (!Array.isArray(kb.beneficialOrganisms)) {
    errors.push('Missing beneficialOrganisms array');
  }

  const seenIds = new Set();
  const cropSet = new Set(kb.crops || []);
  const sources = kb.sources || {};
  let screeningCount = 0;
  let referenceOnlyCount = 0;

  for (const rec of kb.records || []) {
    if (!rec.id) errors.push('Record missing id');
    if (seenIds.has(rec.id)) errors.push(`Duplicate record id: ${rec.id}`);
    seenIds.add(rec.id);
    if (!cropSet.has(rec.cropId)) errors.push(`Record ${rec.id} has unknown cropId ${rec.cropId}`);
    if (rec.status === 'SOURCE_BACKED_SCREENING') screeningCount += 1;
    else if (rec.status === 'REFERENCE_ONLY_LOCAL_REVIEW') referenceOnlyCount += 1;
    else errors.push(`Record ${rec.id} has invalid status ${rec.status}`);

    if (!rec.overview?.en || !rec.overview?.ta) {
      errors.push(`Record ${rec.id} missing bilingual overview`);
    }
    if (!rec.possibleImpact?.en || !rec.possibleImpact?.ta) {
      errors.push(`Record ${rec.id} missing bilingual possibleImpact`);
    }
    if (rec.management?.chemical !== null) {
      errors.push(`Record ${rec.id} must have chemical: null`);
    }
    if (rec.status === 'REFERENCE_ONLY_LOCAL_REVIEW' && rec.localManagementEligible === true) {
      errors.push(`Reference-only record ${rec.id} cannot have localManagementEligible=true`);
    }
    if (rec.regionalStatus === 'INDIA_REPORTED_ABSENT' && rec.localManagementEligible === true) {
      errors.push(`INDIA_REPORTED_ABSENT record ${rec.id} cannot have localManagementEligible=true`);
    }

    for (const sid of rec.sourceIds || []) {
      if (!sources[sid]) errors.push(`Record ${rec.id} references missing source ${sid}`);
    }
  }

  for (const ben of kb.beneficialOrganisms || []) {
    if (!ben.id) errors.push('Beneficial record missing id');
    if (seenIds.has(ben.id)) errors.push(`Duplicate beneficial id: ${ben.id}`);
    seenIds.add(ben.id);
    if (ben.pesticideRecommendation !== null) {
      errors.push(`Beneficial record ${ben.id} must have pesticideRecommendation: null`);
    }
    for (const sid of ben.sourceIds || []) {
      if (!sources[sid]) errors.push(`Beneficial ${ben.id} references missing source ${sid}`);
    }
  }

  const v1Ids = loadV1Ids();
  const missingV1 = v1Ids.filter((id) => !seenIds.has(id));
  if (missingV1.length > 0) {
    errors.push(`Missing V1 IDs in V2: ${missingV1.join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    counts: {
      crops: (kb.crops || []).length,
      totalRecords: (kb.records || []).length,
      screeningRecords: screeningCount,
      referenceOnlyRecords: referenceOnlyCount,
      beneficialGroups: (kb.beneficialOrganisms || []).length,
      sources: Object.keys(sources).length,
      v1IdsPreserved: v1Ids.length - missingV1.length,
    },
  };
}

function normalizeCropId(rawCrop) {
  if (!rawCrop || typeof rawCrop !== 'string') return null;
  const cleaned = rawCrop.trim().toLowerCase();
  if (CROP_ALIASES[cleaned]) return CROP_ALIASES[cleaned];
  for (const [alias, canonical] of Object.entries(CROP_ALIASES)) {
    if (cleaned.includes(alias)) return canonical;
  }
  return null;
}

function getKnowledgeBaseSummary() {
  const kb = loadPestKnowledgeBase();
  const validation = validatePestKnowledgeBase(kb);
  return {
    version: kb.version,
    status: kb.status,
    parentVersion: kb.parentVersion,
    ...validation.counts,
  };
}

function getSupportedCrops() {
  const kb = loadPestKnowledgeBase();
  return kb.crops.map((cropId) => ({
    cropId,
    name: CROP_LABELS[cropId] || { en: cropId, ta: cropId },
    screeningCount: kb.records.filter(
      (r) => r.cropId === cropId && r.status === 'SOURCE_BACKED_SCREENING'
    ).length,
    referenceOnlyCount: kb.records.filter(
      (r) => r.cropId === cropId && r.status === 'REFERENCE_ONLY_LOCAL_REVIEW'
    ).length,
    totalCount: kb.records.filter((r) => r.cropId === cropId).length,
  }));
}

function getEligibleCandidatesForCrop(rawCrop) {
  const kb = loadPestKnowledgeBase();
  const cropId = normalizeCropId(rawCrop);
  if (!cropId) return [];
  return kb.records.filter(
    (r) => r.cropId === cropId && r.status === 'SOURCE_BACKED_SCREENING'
  );
}

function getAllRecordsForCrop(rawCrop) {
  const kb = loadPestKnowledgeBase();
  const cropId = normalizeCropId(rawCrop);
  if (!cropId) return [];
  return kb.records.filter((r) => r.cropId === cropId);
}

function resolveSources(sourceIds, sourcesMap) {
  return (sourceIds || [])
    .map((sid) => {
      const s = sourcesMap[sid];
      if (!s) return null;
      return {
        sourceId: sid,
        publisher: s.publisher,
        url: s.url,
        scope: s.scope,
        reviewedDate: s.reviewedDate,
        localApplicability: s.localApplicability || null,
      };
    })
    .filter(Boolean);
}

function buildManagementGuidance(record, { isBeneficial = false, isAbsent = false } = {}) {
  const chemicalUnavailable = {
    available: false,
    status: 'CURRENT_INDIA_LABEL_NOT_VERIFIED',
    messageEn:
      'Verified chemical treatment guidance is currently unavailable. Consult an agricultural officer before applying pesticides.',
    messageTa:
      'சரிபார்க்கப்பட்ட ரசாயன பூச்சிக்கொல்லி வழிகாட்டுதல் தற்போது இல்லை. பூச்சிக்கொல்லி பயன்படுத்துவதற்கு முன் வேளாண் அலுவலரை அணுகவும்.',
    safetyNoteEn:
      'Always follow registered product labels, wear protective equipment, and protect pollinators.',
    safetyNoteTa:
      'அங்கீகரிக்கப்பட்ட மருந்து லேபிள் விதிகளைப் பின்பற்றி, பாதுகாப்பு உபகரணங்கள் அணிந்து தேனீக்களைப் பாதுகாக்கவும்.',
  };

  if (isBeneficial) {
    return {
      organic: {
        available: true,
        itemsEn: [
          'Conserve beneficial insects, pollinators, and natural predators in the field.',
          'Preserve flowering field borders that support natural pest suppression.',
        ],
        itemsTa: [
          'வயலில் நன்மை செய்யும் பூச்சிகள், மகரந்தச் சேர்க்கையாளர்கள் மற்றும் இயற்கை எதிரிகளைப் பாதுகாக்கவும்.',
          'இயற்கை பூச்சி கட்டுப்பாட்டிற்கு உதவும் வரப்பு செடிகளைப் பாதுகாக்கவும்.',
        ],
      },
      chemical: {
        available: false,
        status: 'BENEFICIAL_INSECT_NO_SPRAY',
        messageEn: 'Do not apply insecticides — this appears to be a beneficial organism.',
        messageTa: 'பூச்சிக்கொல்லி தெளிக்க வேண்டாம் — இது நன்மை செய்யும் உயிரினமாக இருக்கலாம்.',
      },
      ipm: {
        available: true,
        itemsEn: [
          'Avoid broad-spectrum sprays that harm natural enemies.',
          'Confirm species with an agricultural officer if unsure.',
        ],
        itemsTa: [
          'இயற்கை எதிரிகளை பாதிக்கும் மருந்து தெளிப்பைத் தவிர்க்கவும்.',
          'சந்தேகம் இருந்தால் வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.',
        ],
      },
    };
  }

  if (!record) {
    return {
      organic: {
        available: false,
        itemsEn: [],
        itemsTa: [],
        noteEn: 'Verified organic management guidance is unavailable for this identification.',
        noteTa: 'இந்த அடையாளத்திற்கு சரிபார்க்கப்பட்ட இயற்கை மேலாண்மை வழிகாட்டல் இல்லை.',
      },
      chemical: chemicalUnavailable,
      ipm: {
        available: false,
        itemsEn: [],
        itemsTa: [],
      },
    };
  }

  if (isAbsent || record.regionalStatus === 'INDIA_REPORTED_ABSENT') {
    return {
      organic: {
        available: false,
        itemsEn: [],
        itemsTa: [],
        noteEn:
          'Local treatment is withheld. Do not move the specimen; contact a local plant-health official.',
        noteTa:
          'உள்ளூர் கட்டுப்பாடு பரிந்துரைக்கப்படவில்லை. மாதிரியை வேறு இடத்திற்கு எடுத்துச் செல்லாமல் பயிர் பாதுகாப்பு அலுவலரை அணுகவும்.',
      },
      chemical: {
        available: false,
        status: 'INDIA_REPORTED_ABSENT',
        messageEn:
          'Local chemical treatment is not recommended. EPPO reports this species absent in India; contact a plant-health official for confirmation.',
        messageTa:
          'உள்ளூர் ரசாயன மருந்து பரிந்துரைக்கப்படவில்லை. இந்த இனம் இந்தியாவில் இல்லை என EPPO குறிப்பிடுகிறது; பயிர் பாதுகாப்பு அலுவலரை அணுகவும்.',
      },
      ipm: {
        available: true,
        itemsEn: [record.management?.ipm?.en || record.regionalNotice?.en].filter(Boolean),
        itemsTa: [record.management?.ipm?.ta || record.regionalNotice?.ta].filter(Boolean),
      },
    };
  }

  if (!record.localManagementEligible || record.status === 'REFERENCE_ONLY_LOCAL_REVIEW') {
    return {
      organic: {
        available: false,
        itemsEn: [],
        itemsTa: [],
        noteEn:
          record.regionalNotice?.en ||
          'Reference-only entry: local treatment guidance requires agricultural officer review.',
        noteTa:
          record.regionalNotice?.ta ||
          'குறிப்பு பதிவு மட்டுமே: உள்ளூர் மேலாண்மைக்கு வேளாண் அலுவலரின் ஆய்வு தேவை.',
      },
      chemical: chemicalUnavailable,
      ipm: {
        available: Boolean(record.inspection?.en || record.management?.ipm?.en),
        itemsEn: [record.inspection?.en, record.management?.ipm?.en].filter(Boolean),
        itemsTa: [record.inspection?.ta, record.management?.ipm?.ta].filter(Boolean),
      },
    };
  }

  const culturalEn = (record.management?.culturalMechanical || []).map((x) => x.en);
  const culturalTa = (record.management?.culturalMechanical || []).map((x) => x.ta);
  const bioEn = (record.management?.biological || []).map((x) => x.en);
  const bioTa = (record.management?.biological || []).map((x) => x.ta);

  return {
    organic: {
      available: culturalEn.length > 0 || bioEn.length > 0,
      itemsEn: [...culturalEn, ...bioEn],
      itemsTa: [...culturalTa, ...bioTa],
      noteEn:
        'Non-chemical cultural/biological steps are not organic certification and do not prescribe biological product doses.',
      noteTa:
        'ரசாயனமற்ற முறைகள் இயற்கை சான்றிதழ் அல்ல; உயிரியல் மருந்து அளவுகள் தன்னிச்சையாகப் பரிந்துரைக்கப்படவில்லை.',
    },
    chemical: chemicalUnavailable,
    ipm: {
      available: true,
      itemsEn: [record.inspection?.en, record.management?.ipm?.en].filter(Boolean),
      itemsTa: [record.inspection?.ta, record.management?.ipm?.ta].filter(Boolean),
    },
  };
}

function getPestById(id) {
  const kb = loadPestKnowledgeBase();
  const clean = String(id || '').trim();
  if (!clean) return null;
  const rec = kb.records.find((r) => r.id === clean);
  if (rec) return { kind: 'pest', record: rec };
  const ben = kb.beneficialOrganisms.find((b) => b.id === clean);
  if (ben) return { kind: 'beneficial', record: ben };
  return null;
}

function getPestByScientificName(sci, cropId) {
  const kb = loadPestKnowledgeBase();
  const clean = String(sci || '').trim().toLowerCase();
  if (!clean) return { match: null, ambiguous: false };
  const matches = kb.records.filter((r) => r.scientificName.toLowerCase() === clean);
  if (matches.length === 0) return { match: null, ambiguous: false };
  if (matches.length === 1) return { match: matches[0], ambiguous: false };
  if (cropId) {
    const scoped = matches.filter((r) => r.cropId === cropId);
    if (scoped.length === 1) return { match: scoped[0], ambiguous: false };
  }
  return { match: null, ambiguous: true, candidates: matches };
}

function getPestByAlias(alias, cropId) {
  const kb = loadPestKnowledgeBase();
  const clean = String(alias || '').trim().toLowerCase();
  if (!clean) return { match: null, ambiguous: false };
  const matches = kb.records.filter((r) => {
    const allAliases = [
      r.name.en,
      r.name.ta,
      ...(Array.isArray(r.aliases) ? r.aliases : []),
    ].map((a) => String(a).trim().toLowerCase());
    return allAliases.includes(clean);
  });
  if (matches.length === 0) return { match: null, ambiguous: false };
  if (matches.length === 1) return { match: matches[0], ambiguous: false };
  if (cropId) {
    const scoped = matches.filter((r) => r.cropId === cropId);
    if (scoped.length === 1) return { match: scoped[0], ambiguous: false };
    if (scoped.length > 1) return { match: null, ambiguous: true, candidates: scoped };
  }
  return { match: null, ambiguous: true, candidates: matches };
}

function findBeneficialMatch(kb, aiResult) {
  const sci = String(aiResult.scientificName || '').trim().toLowerCase();
  const nameEn = String(aiResult.pestName?.en || '').trim().toLowerCase();
  const candidateId = String(aiResult.matchedCandidateId || '').trim().toLowerCase();
  const list = kb.beneficialOrganisms || [];

  if (candidateId) {
    const byId = list.find((b) => b.id.toLowerCase() === candidateId);
    if (byId) return byId;
  }
  if (sci) {
    const bySci = list.find(
      (b) =>
        b.scientificName.toLowerCase() === sci ||
        b.scientificName.toLowerCase().startsWith(`${sci} `)
    );
    if (bySci) return bySci;
  }
  if (nameEn) {
    const byName = list.find(
      (b) =>
        b.name.en.toLowerCase() === nameEn ||
        nameEn.includes(b.name.en.toLowerCase().replace(/^predatory\s+/i, ''))
    );
    if (byName) return byName;
  }
  return null;
}

function findCanonicalMatch(kb, aiResult, selectedCropId) {
  const candidateId = String(aiResult.matchedCandidateId || '').trim();
  if (candidateId) {
    const exactId = kb.records.find((r) => r.id.toLowerCase() === candidateId.toLowerCase());
    if (exactId) return { match: exactId, ambiguous: false };
  }

  // Scientific name takes priority over common names
  if (aiResult.scientificName) {
    const bySci = getPestByScientificName(aiResult.scientificName, selectedCropId);
    if (bySci.match || bySci.ambiguous) return bySci;
  }

  // Exact approved alias / name lookup
  if (aiResult.pestName?.en) {
    const byAlias = getPestByAlias(aiResult.pestName.en, selectedCropId);
    if (byAlias.match || byAlias.ambiguous) return byAlias;
  }

  return { match: null, ambiguous: false };
}

function isPartCompatibleWithRequirement(normalizedPart, reqPart) {
  if (!reqPart || !normalizedPart) return true;
  if (reqPart === 'root') return normalizedPart === 'root';
  if (reqPart === 'rhizome') return normalizedPart === 'rhizome';
  if (reqPart === 'bulb_or_root') {
    return ['bulb', 'root', 'seedling'].includes(normalizedPart);
  }
  return true;
}

function matchPestIdentification({ selectedCrop, aiResult, affectedPlantPart }) {
  const kb = loadPestKnowledgeBase();
  const cropId = normalizeCropId(selectedCrop);

  // Beneficial organism handling (kept strictly separate from harmful pests)
  const benMatch = findBeneficialMatch(kb, aiResult);
  if (
    aiResult.status === 'beneficial_insect' ||
    ['beneficial_insect', 'pollinator', 'natural_predator'].includes(aiResult.organismCategory) ||
    benMatch
  ) {
    const isAmbiguous =
      aiResult.assessmentCertainty === 'low' &&
      (aiResult.uncertaintyReasons || []).some((u) => /ambiguous|harmful|unclear/i.test(u));

    if (isAmbiguous) {
      return {
        status: 'inconclusive',
        canonicalPestId: null,
        knowledgeBaseVersion: kb.version,
        cropCompatibility: 'not_applicable',
        regionalStatus: null,
        regionalNotice: null,
        localManagementEligible: false,
        referenceOnly: false,
        verifiedGuidanceAvailable: false,
        pestName: {
          en: 'Unable to Confirm Beneficial vs Harmful Organism',
          ta: 'நன்மை செய்யும் உயிரினமா என உறுதிப்படுத்த முடியவில்லை',
        },
        scientificName: null,
        organismCategory: 'unknown',
        assessmentCertainty: 'low',
        overview: null,
        possibleImpact: null,
        kbSymptoms: { en: [], ta: [] },
        visibleCharacteristics: aiResult.visibleCharacteristics,
        observedCropDamage: aiResult.observedCropDamage,
        alternativeIdentifications: aiResult.alternativeIdentifications || [],
        recommendedNextSteps: {
          en: [
            'Take a closer photo in clear daylight before deciding on any spray.',
            'Consult your local agricultural officer.',
          ],
          ta: [
            'மருந்து தெளிப்பதற்கு முன் தெளிவான வெளிச்சத்தில் அருகிலிருந்து படம் எடுக்கவும்.',
            'உள்ளூர் வேளாண் அலுவலரை அணுகவும்.',
          ],
        },
        managementGuidance: buildManagementGuidance(null, { isBeneficial: true }),
        sourceReferences: [],
        requiresExpertConfirmation: true,
      };
    }

    return {
      status: 'beneficial_insect',
      canonicalPestId: benMatch?.id || null,
      knowledgeBaseVersion: kb.version,
      cropCompatibility: 'not_applicable',
      regionalStatus: benMatch ? 'BENEFICIAL_REFERENCE_ONLY' : null,
      regionalNotice: benMatch?.guidance || null,
      localManagementEligible: false,
      referenceOnly: Boolean(benMatch),
      verifiedGuidanceAvailable: Boolean(benMatch),
      pestName: benMatch?.name || (aiResult.pestName?.en ? aiResult.pestName : {
        en: 'Possible Beneficial Organism',
        ta: 'நன்மை செய்யும் உயிரினமாக இருக்கலாம்',
      }),
      scientificName: benMatch?.scientificName || aiResult.scientificName || null,
      organismCategory:
        aiResult.organismCategory === 'unknown' ? 'beneficial_insect' : aiResult.organismCategory,
      assessmentCertainty: aiResult.assessmentCertainty || 'medium',
      overview: benMatch?.overview || null,
      possibleImpact: null,
      kbSymptoms: { en: [], ta: [] },
      visibleCharacteristics: aiResult.visibleCharacteristics,
      observedCropDamage: aiResult.observedCropDamage,
      alternativeIdentifications: aiResult.alternativeIdentifications || [],
      recommendedNextSteps: benMatch
        ? { en: [benMatch.guidance.en], ta: [benMatch.guidance.ta] }
        : {
            en: ['Do not apply chemical insecticides.', 'Conserve natural enemies.'],
            ta: ['ரசாயன பூச்சிக்கொல்லி தெளிக்க வேண்டாம்.', 'இயற்கை எதிரிகளைப் பாதுகாக்கவும்.'],
          },
      managementGuidance: buildManagementGuidance(null, { isBeneficial: true }),
      sourceReferences: benMatch ? resolveSources(benMatch.sourceIds, kb.sources) : [],
      requiresExpertConfirmation: benMatch ? benMatch.speciesConfirmationRequired !== false : true,
    };
  }

  // Invalid image, inconclusive, or non-pest
  if (
    aiResult.status === 'invalid_image' ||
    aiResult.status === 'inconclusive' ||
    aiResult.status === 'non_pest'
  ) {
    return {
      status: aiResult.status,
      canonicalPestId: null,
      knowledgeBaseVersion: kb.version,
      cropCompatibility: aiResult.cropCompatibility || 'unknown',
      regionalStatus: null,
      regionalNotice: null,
      localManagementEligible: false,
      referenceOnly: false,
      verifiedGuidanceAvailable: false,
      pestName: aiResult.pestName,
      scientificName: aiResult.scientificName || null,
      organismCategory: aiResult.organismCategory || 'unknown',
      assessmentCertainty: 'low',
      overview: null,
      possibleImpact: null,
      kbSymptoms: { en: [], ta: [] },
      visibleCharacteristics: aiResult.visibleCharacteristics,
      observedCropDamage: aiResult.observedCropDamage,
      alternativeIdentifications: aiResult.alternativeIdentifications || [],
      recommendedNextSteps: aiResult.recommendedNextSteps,
      managementGuidance: buildManagementGuidance(null),
      sourceReferences: [],
      requiresExpertConfirmation: true,
    };
  }

  // Canonical / scientific / approved-alias match
  const lookup = findCanonicalMatch(kb, aiResult, cropId);

  if (lookup.ambiguous) {
    return {
      status: 'inconclusive',
      canonicalPestId: null,
      knowledgeBaseVersion: kb.version,
      cropCompatibility: cropId ? 'compatible' : 'unknown',
      regionalStatus: null,
      regionalNotice: null,
      localManagementEligible: false,
      referenceOnly: true,
      verifiedGuidanceAvailable: false,
      pestName: {
        en: 'Ambiguous Pest Group — Confirmation Needed',
        ta: 'பல இனங்கள் சாத்தியம் — உறுதிப்படுத்தல் தேவை',
      },
      scientificName: null,
      organismCategory: 'unknown',
      assessmentCertainty: 'low',
      overview: {
        en: 'The reported common name applies to more than one species and cannot be resolved without closer examination.',
        ta: 'குறிப்பிடப்பட்ட பொதுப் பெயர் ஒன்றுக்கு மேற்பட்ட இனங்களுக்குப் பொருந்தும்; நெருக்கமான ஆய்வு தேவை.',
      },
      possibleImpact: null,
      kbSymptoms: { en: [], ta: [] },
      visibleCharacteristics: aiResult.visibleCharacteristics,
      observedCropDamage: aiResult.observedCropDamage,
      alternativeIdentifications: (lookup.candidates || []).slice(0, 4).map((c) => ({
        en: `${c.name.en} (${c.scientificName})`,
        ta: `${c.name.ta} (${c.scientificName})`,
      })),
      recommendedNextSteps: {
        en: ['Take a clearer close-up photo or consult an agricultural officer.'],
        ta: ['தெளிவான நெருக்கப் படம் எடுக்கவும் அல்லது வேளாண் அலுவலரை அணுகவும்.'],
      },
      managementGuidance: buildManagementGuidance(null),
      sourceReferences: [],
      requiresExpertConfirmation: true,
    };
  }

  const matched = lookup.match;

  if (!matched) {
    // Unknown or external pest outside V2 KB
    return {
      status: aiResult.status,
      canonicalPestId: null,
      knowledgeBaseVersion: kb.version,
      cropCompatibility: cropId ? 'unknown' : 'not_applicable',
      regionalStatus: null,
      regionalNotice: null,
      localManagementEligible: false,
      referenceOnly: false,
      verifiedGuidanceAvailable: false,
      pestName: aiResult.pestName,
      scientificName: aiResult.scientificName || null,
      organismCategory: aiResult.organismCategory || 'harmful_pest',
      assessmentCertainty: aiResult.assessmentCertainty || 'low',
      overview: null,
      possibleImpact: null,
      kbSymptoms: { en: [], ta: [] },
      visibleCharacteristics: aiResult.visibleCharacteristics,
      observedCropDamage: aiResult.observedCropDamage,
      alternativeIdentifications: aiResult.alternativeIdentifications || [],
      recommendedNextSteps: {
        en: [
          'This possible identification is outside the verified KrishiGuard V2 pest catalogue.',
          'Verified management guidance is unavailable; confirm with your local agricultural officer.',
        ],
        ta: [
          'இந்த சாத்தியமான அடையாளம் சரிபார்க்கப்பட்ட KrishiGuard V2 பூச்சி பட்டியலுக்கு வெளியே உள்ளது.',
          'சரிபார்க்கப்பட்ட மேலாண்மை வழிகாட்டுதல் இல்லை; வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.',
        ],
      },
      managementGuidance: buildManagementGuidance(null),
      sourceReferences: [],
      requiresExpertConfirmation: true,
    };
  }

  // Crop-pest compatibility validation
  if (cropId && matched.cropId !== cropId) {
    return {
      status: 'inconclusive',
      canonicalPestId: null,
      knowledgeBaseVersion: kb.version,
      cropCompatibility: 'incompatible',
      regionalStatus: null,
      regionalNotice: null,
      localManagementEligible: false,
      referenceOnly: false,
      verifiedGuidanceAvailable: false,
      pestName: {
        en: 'Crop–Pest Compatibility Mismatch',
        ta: 'பயிர் – பூச்சி பொருந்தாமை',
      },
      scientificName: null,
      organismCategory: 'unknown',
      assessmentCertainty: 'low',
      overview: null,
      possibleImpact: null,
      kbSymptoms: { en: [], ta: [] },
      visibleCharacteristics: aiResult.visibleCharacteristics,
      observedCropDamage: aiResult.observedCropDamage,
      alternativeIdentifications: [
        {
          en: `Visual features resembled ${matched.name.en} (${matched.cropId}), not a verified ${cropId} pest record.`,
          ta: `படத்தின் அறிகுறி ${matched.name.ta} (${matched.cropId}) போன்றது; ${cropId} பயிருக்கான சரிபார்க்கப்பட்ட பதிவோடு பொருந்தவில்லை.`,
        },
      ],
      recommendedNextSteps: {
        en: [
          'Verify that the selected crop matches the photographed plant.',
          'Upload a clearer close-up or use Identify from Symptoms.',
        ],
        ta: [
          'தேர்வு செய்த பயிரும் புகைப்படத்தில் உள்ள பயிரும் ஒன்றா என சரிபார்க்கவும்.',
          'தெளிவான படம் எடுக்கவும் அல்லது அறிகுறிகள் மூலம் கண்டறிதலைப் பயன்படுத்தவும்.',
        ],
      },
      managementGuidance: buildManagementGuidance(null),
      sourceReferences: [],
      requiresExpertConfirmation: true,
    };
  }

  // Below-ground / plant-part requirement safeguard (e.g. root-knot nematode, bulb mites, rhizome pests)
  const normalizedPart = String(affectedPlantPart || aiResult.affectedPlantPart || '')
    .trim()
    .toLowerCase();
  const reqPart = matched.identificationRequirements?.requiredAffectedPart;
  if (reqPart && normalizedPart && !isPartCompatibleWithRequirement(normalizedPart, reqPart)) {
    return {
      status: 'inconclusive',
      canonicalPestId: null,
      knowledgeBaseVersion: kb.version,
      cropCompatibility: 'compatible',
      regionalStatus: matched.regionalStatus,
      regionalNotice: matched.regionalNotice,
      localManagementEligible: false,
      referenceOnly: true,
      verifiedGuidanceAvailable: false,
      pestName: {
        en: `${matched.name.en} — Direct Tissue Inspection Required`,
        ta: `${matched.name.ta} — நேரடி பகுதி ஆய்வு தேவை`,
      },
      scientificName: matched.scientificName,
      organismCategory: 'unknown',
      assessmentCertainty: 'low',
      overview: matched.overview,
      possibleImpact: matched.possibleImpact,
      kbSymptoms: {
        en: matched.symptoms.map((s) => s.en),
        ta: matched.symptoms.map((s) => s.ta),
      },
      visibleCharacteristics: aiResult.visibleCharacteristics,
      observedCropDamage: aiResult.observedCropDamage,
      alternativeIdentifications: [],
      recommendedNextSteps: {
        en: [matched.inspection.en],
        ta: [matched.inspection.ta],
      },
      managementGuidance: buildManagementGuidance(matched),
      sourceReferences: resolveSources(matched.sourceIds, kb.sources),
      requiresExpertConfirmation: true,
    };
  }

  const isAbsent = matched.regionalStatus === 'INDIA_REPORTED_ABSENT';
  const isRefOnly = matched.status === 'REFERENCE_ONLY_LOCAL_REVIEW';
  const isMgmtEligible = Boolean(matched.localManagementEligible) && !isAbsent && !isRefOnly;

  return {
    status: aiResult.status === 'possible_pest_damage' ? 'possible_pest_damage' : 'possible_pest',
    canonicalPestId: matched.id,
    knowledgeBaseVersion: kb.version,
    cropCompatibility: 'compatible',
    regionalStatus: matched.regionalStatus,
    regionalNotice: matched.regionalNotice,
    localManagementEligible: isMgmtEligible,
    referenceOnly: isRefOnly || isAbsent,
    verifiedGuidanceAvailable: Boolean(matched.overviewAvailable),
    pestName: matched.name,
    scientificName: matched.scientificName,
    organismCategory: 'harmful_pest',
    assessmentCertainty: isRefOnly || isAbsent ? 'low' : aiResult.assessmentCertainty || 'medium',
    overview: matched.overview,
    possibleImpact: matched.possibleImpact,
    kbSymptoms: {
      en: matched.symptoms.map((s) => s.en),
      ta: matched.symptoms.map((s) => s.ta),
    },
    visibleCharacteristics: aiResult.visibleCharacteristics || { en: [], ta: [] },
    observedCropDamage: aiResult.observedCropDamage || { en: [], ta: [] },
    alternativeIdentifications: aiResult.alternativeIdentifications || [],
    recommendedNextSteps: {
      en: [
        matched.inspection.en,
        matched.regionalNotice?.en,
        matched.management?.ipm?.en,
      ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx),
      ta: [
        matched.inspection.ta,
        matched.regionalNotice?.ta,
        matched.management?.ipm?.ta,
      ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx),
    },
    managementGuidance: buildManagementGuidance(matched, { isAbsent }),
    sourceReferences: resolveSources(matched.sourceIds, kb.sources),
    requiresExpertConfirmation: matched.speciesConfirmationRequired !== false,
  };
}

function searchPestLibrary({
  cropId,
  query,
  status,
  regionalStatus,
  includeBeneficial = false,
  onlyBeneficial = false,
  page = 1,
  limit = 50,
}) {
  const kb = loadPestKnowledgeBase();
  const normCrop = cropId && cropId !== 'all' ? normalizeCropId(cropId) : null;
  const q = String(query || '').trim().toLowerCase();

  let pestEntries = onlyBeneficial
    ? []
    : kb.records.filter((rec) => {
        if (normCrop && rec.cropId !== normCrop) return false;
        if (status && status !== 'all' && rec.status !== status) return false;
        if (regionalStatus && regionalStatus !== 'all' && rec.regionalStatus !== regionalStatus) {
          return false;
        }
        if (!q) return true;
        const haystack = [
          rec.id,
          rec.cropId,
          rec.name.en,
          rec.name.ta,
          rec.scientificName,
          ...(rec.aliases || []),
          rec.overview?.en || '',
          rec.overview?.ta || '',
          ...rec.symptoms.map((s) => `${s.en} ${s.ta}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }).map((rec) => ({
        entryType: 'pest',
        id: rec.id,
        cropId: rec.cropId,
        cropName: CROP_LABELS[rec.cropId] || { en: rec.cropId, ta: rec.cropId },
        name: rec.name,
        scientificName: rec.scientificName,
        affectedParts: rec.affectedParts,
        overview: rec.overview,
        possibleImpact: rec.possibleImpact,
        symptoms: rec.symptoms,
        inspection: rec.inspection,
        status: rec.status,
        regionalStatus: rec.regionalStatus,
        regionalNotice: rec.regionalNotice,
        localManagementEligible: Boolean(rec.localManagementEligible),
        referenceOnly: rec.status === 'REFERENCE_ONLY_LOCAL_REVIEW',
        managementGuidance: buildManagementGuidance(rec, {
          isAbsent: rec.regionalStatus === 'INDIA_REPORTED_ABSENT',
        }),
        sourceReferences: resolveSources(rec.sourceIds, kb.sources),
      }));

  let beneficialEntries =
    includeBeneficial || onlyBeneficial
      ? kb.beneficialOrganisms
          .filter((ben) => {
            if (!q) return true;
            const haystack = [
              ben.id,
              ben.name.en,
              ben.name.ta,
              ben.scientificName,
              ben.overview?.en || '',
              ben.overview?.ta || '',
            ]
              .join(' ')
              .toLowerCase();
            return haystack.includes(q);
          })
          .map((ben) => ({
            entryType: 'beneficial',
            id: ben.id,
            cropId: 'all',
            cropName: { en: 'Beneficial Organism', ta: 'நன்மை செய்யும் உயிரினம்' },
            name: ben.name,
            scientificName: ben.scientificName,
            affectedParts: [],
            overview: ben.overview,
            possibleImpact: null,
            symptoms: [],
            inspection: ben.guidance,
            status: ben.status,
            regionalStatus: 'BENEFICIAL_REFERENCE_ONLY',
            regionalNotice: ben.guidance,
            localManagementEligible: false,
            referenceOnly: true,
            managementGuidance: buildManagementGuidance(null, { isBeneficial: true }),
            sourceReferences: resolveSources(ben.sourceIds, kb.sources),
          }))
      : [];

  let combined = [...pestEntries, ...beneficialEntries];
  const total = combined.length;
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const safePage = Math.max(1, Number(page) || 1);
  const start = (safePage - 1) * safeLimit;
  combined = combined.slice(start, start + safeLimit);

  return {
    version: kb.version,
    total,
    page: safePage,
    limit: safeLimit,
    items: combined,
  };
}

function getSymptomQuestions(rawCrop) {
  const kb = loadPestKnowledgeBase();
  const cropId = normalizeCropId(rawCrop);
  if (!cropId) {
    return { valid: false, error: 'Unsupported crop for pest symptom assessment.' };
  }
  const eligibleRecords = kb.records.filter(
    (r) =>
      r.cropId === cropId &&
      (r.status === 'SOURCE_BACKED_SCREENING' || r.id === 'carrot_root_knot')
  );
  const partIds = Array.from(
    new Set(
      (eligibleRecords.length ? eligibleRecords : kb.records.filter((r) => r.cropId === cropId))
        .flatMap((r) => r.affectedParts)
    )
  );

  const relevantSymptoms = Object.entries(SYMPTOM_SIGNALS)
    .filter(([, cfg]) => cfg.pests.some((pid) => eligibleRecords.some((r) => r.id === pid)))
    .map(([id, cfg]) => ({ id, label: cfg.label }));

  return {
    valid: true,
    cropId,
    cropName: CROP_LABELS[cropId],
    questions: [
      {
        id: 'affectedPlantPart',
        question: {
          en: '1. Which plant part is affected?',
          ta: '1. செடியின் எந்தப் பகுதி பாதிக்கப்பட்டுள்ளது?',
        },
        options: [
          ...partIds.map((pid) => ({
            id: pid,
            label: PART_LABELS[pid] || { en: pid, ta: pid },
          })),
          { id: 'not_sure', label: PART_LABELS.not_sure },
        ],
      },
      {
        id: 'damageType',
        question: {
          en: '2. What type of damage is visible?',
          ta: '2. எந்த வகையான சேதம் தெரிகிறது?',
        },
        options: [
          { id: 'holes', label: { en: 'Holes or chewed tissue', ta: 'துளைகள் அல்லது கடித்த சேதம்' } },
          { id: 'tunnels', label: { en: 'Tunnels or mines', ta: 'சுரங்கங்கள் அல்லது தடங்கள்' } },
          { id: 'sucking_curling', label: { en: 'Streaks, sticky honeydew, or curling', ta: 'தடங்கள், ஒட்டும் தேன்பசை அல்லது சுருளுதல்' } },
          { id: 'root_or_bulb_damage', label: { en: 'Root, bulb, or rhizome damage', ta: 'வேர் அல்லது கிழங்கு சேதம்' } },
          { id: 'not_sure', label: PART_LABELS.not_sure },
        ],
      },
      {
        id: 'insectVisibility',
        question: {
          en: '3. Are insects, larvae, eggs, or webbing visible?',
          ta: '3. பூச்சிகள், புழுக்கள், முட்டைகள் அல்லது வலை தெரிகிறதா?',
        },
        options: [
          { id: 'yes_insects_larvae', label: { en: 'Yes, insects or larvae visible', ta: 'ஆம், பூச்சி அல்லது புழு தெரிகிறது' } },
          { id: 'damage_only', label: { en: 'Only plant damage is visible', ta: 'செடி சேதம் மட்டுமே தெரிகிறது' } },
          { id: 'not_sure', label: PART_LABELS.not_sure },
        ],
      },
      {
        id: 'distinguishingSymptoms',
        question: {
          en: '4. Are any specific symptoms present?',
          ta: '4. கீழ்க்கண்ட சிறப்பு அறிகுறிகள் உள்ளதா?',
        },
        options: [
          ...relevantSymptoms,
          { id: 'not_sure', label: PART_LABELS.not_sure },
        ],
      },
    ],
  };
}

function assessPestBySymptoms({
  cropId: rawCrop,
  affectedPlantPart = 'not_sure',
  damageType = 'not_sure',
  insectVisibility = 'not_sure',
  distinguishingSymptoms = [],
  notes = '',
}) {
  const kb = loadPestKnowledgeBase();
  const cropId = normalizeCropId(rawCrop);
  if (!cropId) {
    return { valid: false, error: 'Unsupported crop for symptom assessment.' };
  }

  const part = String(affectedPlantPart || 'not_sure').trim().toLowerCase();
  const dmg = String(damageType || 'not_sure').trim().toLowerCase();
  const vis = String(insectVisibility || 'not_sure').trim().toLowerCase();
  const symList = Array.isArray(distinguishingSymptoms)
    ? distinguishingSymptoms.map((s) => String(s).trim()).filter((s) => s && s !== 'not_sure')
    : [];

  if (part === 'not_sure' && dmg === 'not_sure' && symList.length === 0) {
    return {
      valid: true,
      result: {
        status: 'inconclusive',
        canonicalPestId: null,
        knowledgeBaseVersion: kb.version,
        cropId,
        cropName: CROP_LABELS[cropId],
        cropCompatibility: 'compatible',
        regionalStatus: null,
        regionalNotice: null,
        localManagementEligible: false,
        referenceOnly: false,
        verifiedGuidanceAvailable: false,
        pestName: {
          en: 'Insufficient Symptom Evidence',
          ta: 'போதுமான அறிகுறி விவரங்கள் இல்லை',
        },
        scientificName: null,
        organismCategory: 'unknown',
        assessmentCertainty: 'low',
        overview: null,
        possibleImpact: null,
        kbSymptoms: { en: [], ta: [] },
        visibleCharacteristics: { en: [], ta: [] },
        observedCropDamage: { en: [], ta: [] },
        alternativeIdentifications: [],
        recommendedNextSteps: {
          en: ['Select the affected plant part and at least one visible symptom, or upload a clear photograph.'],
          ta: ['பாதிக்கப்பட்ட பகுதி மற்றும் குறைந்தது ஒரு அறிகுறியைத் தேர்வு செய்யவும் அல்லது தெளிவான படம் பதிவேற்றவும்.'],
        },
        managementGuidance: buildManagementGuidance(null),
        sourceReferences: [],
        requiresExpertConfirmation: true,
      },
    };
  }

  for (const symId of symList) {
    const sig = SYMPTOM_SIGNALS[symId];
    if (sig && part !== 'not_sure' && !sig.parts.includes(part)) {
      return {
        valid: true,
        result: {
          status: 'inconclusive',
          canonicalPestId: null,
          knowledgeBaseVersion: kb.version,
          cropId,
          cropName: CROP_LABELS[cropId],
          cropCompatibility: 'compatible',
          regionalStatus: null,
          regionalNotice: null,
          localManagementEligible: false,
          referenceOnly: false,
          verifiedGuidanceAvailable: false,
          pestName: {
            en: 'Conflicting Symptom Observations',
            ta: 'முரண்பட்ட அறிகுறி தகவல்கள்',
          },
          scientificName: null,
          organismCategory: 'unknown',
          assessmentCertainty: 'low',
          overview: null,
          possibleImpact: null,
          kbSymptoms: { en: [], ta: [] },
          visibleCharacteristics: { en: [], ta: [] },
          observedCropDamage: { en: [], ta: [] },
          alternativeIdentifications: [],
          recommendedNextSteps: {
            en: ['The selected plant part and specific symptom do not match the same pest pattern. Re-check the plant or upload a photo.'],
            ta: ['தேர்வு செய்த செடிப் பகுதியும் அறிகுறியும் ஒரே பூச்சிக்குப் பொருந்தவில்லை. செடியை மீண்டும் சரிபார்க்கவும் அல்லது படம் எடுக்கவும்.'],
          },
          managementGuidance: buildManagementGuidance(null),
          sourceReferences: [],
          requiresExpertConfirmation: true,
        },
      };
    }
  }

  // Only SOURCE_BACKED_SCREENING records (plus carrot_root_knot when root is observed) participate in symptom rules
  const cropRecords = kb.records.filter(
    (r) =>
      r.cropId === cropId &&
      (r.status === 'SOURCE_BACKED_SCREENING' || r.id === 'carrot_root_knot')
  );
  const scored = [];

  for (const rec of cropRecords) {
    if (rec.id === 'carrot_root_knot' && part !== 'root' && !symList.includes('root_galls')) {
      continue;
    }

    let score = 0;
    if (part !== 'not_sure' && rec.affectedParts.includes(part)) score += 1;

    for (const symId of symList) {
      const sig = SYMPTOM_SIGNALS[symId];
      if (sig && sig.pests.includes(rec.id)) score += 3;
    }

    if (dmg !== 'not_sure') {
      const symText = rec.symptoms.map((s) => s.en.toLowerCase()).join(' ');
      if (dmg === 'holes' && /hole|chew|cut/.test(symText)) score += 2;
      if (dmg === 'tunnels' && /tunnel|mine|bore/.test(symText)) score += 2;
      if (dmg === 'sucking_curling' && /honeydew|curl|streak|scar|sap|aphid/.test(symText)) score += 2;
      if (dmg === 'root_or_bulb_damage' && /root|bulb|clove|rhizome|tuber/.test(symText)) score += 2;
    }

    if (score >= 3) {
      scored.push({ rec, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      valid: true,
      result: {
        status: 'inconclusive',
        canonicalPestId: null,
        knowledgeBaseVersion: kb.version,
        cropId,
        cropName: CROP_LABELS[cropId],
        cropCompatibility: 'compatible',
        regionalStatus: null,
        regionalNotice: null,
        localManagementEligible: false,
        referenceOnly: false,
        verifiedGuidanceAvailable: false,
        pestName: {
          en: 'No Strong Pest Match from Symptoms',
          ta: 'அறிகுறிகளால் உறுதியான பூச்சி பொருத்தம் கிடைக்கவில்லை',
        },
        scientificName: null,
        organismCategory: 'unknown',
        assessmentCertainty: 'low',
        overview: null,
        possibleImpact: null,
        kbSymptoms: { en: [], ta: [] },
        visibleCharacteristics: { en: [], ta: [] },
        observedCropDamage: notes ? { en: [notes], ta: [notes] } : { en: [], ta: [] },
        alternativeIdentifications: [],
        recommendedNextSteps: {
          en: ['The reported symptoms are not distinctive enough to narrow down a single pest.'],
          ta: ['குறிப்பிட்ட அறிகுறிகள் ஒரு பூச்சியைத் தனியாக அடையாளம் காணப் போதுமானதாக இல்லை.'],
        },
        managementGuidance: buildManagementGuidance(null),
        sourceReferences: [],
        requiresExpertConfirmation: true,
      },
    };
  }

  const top = scored[0].rec;
  const isRefOnly = top.status === 'REFERENCE_ONLY_LOCAL_REVIEW';
  const alternatives = scored.slice(1, 4).map((s) => ({
    en: s.rec.name.en,
    ta: s.rec.name.ta,
  }));

  return {
    valid: true,
    result: {
      status: vis === 'damage_only' ? 'possible_pest_damage' : 'possible_pest',
      canonicalPestId: top.id,
      knowledgeBaseVersion: kb.version,
      cropId,
      cropName: CROP_LABELS[cropId],
      cropCompatibility: 'compatible',
      regionalStatus: top.regionalStatus,
      regionalNotice: top.regionalNotice,
      localManagementEligible: Boolean(top.localManagementEligible) && !isRefOnly,
      referenceOnly: isRefOnly,
      verifiedGuidanceAvailable: true,
      pestName: top.name,
      scientificName: top.scientificName,
      organismCategory: 'harmful_pest',
      assessmentCertainty: 'low',
      overview: top.overview,
      possibleImpact: top.possibleImpact,
      kbSymptoms: {
        en: top.symptoms.map((s) => s.en),
        ta: top.symptoms.map((s) => s.ta),
      },
      visibleCharacteristics: { en: [], ta: [] },
      observedCropDamage: {
        en: top.symptoms.map((s) => s.en),
        ta: top.symptoms.map((s) => s.ta),
      },
      alternativeIdentifications: alternatives,
      recommendedNextSteps: {
        en: [top.inspection.en, top.management.ipm.en],
        ta: [top.inspection.ta, top.management.ipm.ta],
      },
      managementGuidance: buildManagementGuidance(top),
      sourceReferences: resolveSources(top.sourceIds, kb.sources),
      requiresExpertConfirmation: true,
    },
  };
}

module.exports = {
  loadPestKnowledgeBase,
  validatePestKnowledgeBase,
  normalizeCropId,
  getKnowledgeBaseSummary,
  getSupportedCrops,
  getEligibleCandidatesForCrop,
  getAllRecordsForCrop,
  getPestById,
  getPestByScientificName,
  getPestByAlias,
  searchPestLibrary,
  matchPestIdentification,
  getSymptomQuestions,
  assessPestBySymptoms,
  buildManagementGuidance,
};
