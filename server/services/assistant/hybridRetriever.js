const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { embedText, getEmbeddingStatus } = require('./embeddingService');

const V4_INDEX_PATH = path.resolve(__dirname, '../../data/assistant/krishiguard_chatbot_knowledge_index_v4.json');
const FAQ_PATH = path.resolve(__dirname, '../../data/assistant/ai3_4/general_farming_qa.json');
const GLOSSARY_PATH = path.resolve(__dirname, '../../data/assistant/ai3_4/tamil_tanglish_glossary.json');
const VECTOR_CACHE_PATH = path.resolve(__dirname, '../../data/assistant/vector_cache_v4.json');

let _corpus = null;
let _bm25 = null;
let _vectorCache = null;

const INTENT_DOMAIN_PREFERENCES = {
  crop_cultivation: ['cultivation', 'crop_suitability'],
  planting_time: ['cultivation', 'crop_suitability'],
  crop_duration_general: ['cultivation', 'crop_suitability'],
  disease_screening: ['disease', 'disease_recovery', 'plant_diseases'],
  pest_screening: ['pest', 'pest_identification', 'crop_protection'],
  soil_education: ['soil_nutrients', 'soil_intelligence'],
  fertilizer_education: ['chemical_stcr', 'soil_nutrients'],
  organic_farming: ['organic_natural'],
  irrigation_guidance: ['irrigation'],
  livestock_health: ['livestock_health', 'livestock_management'],
  feed_guidance: ['livestock_management', 'livestock_care'],
};

const INTENT_EXCLUDED_DOMAINS = {
  planting_time: new Set(['disease', 'disease_recovery', 'plant_diseases', 'pest', 'pest_identification', 'crop_protection', 'livestock_health', 'livestock_management', 'livestock_care']),
  crop_duration_general: new Set(['disease', 'disease_recovery', 'plant_diseases', 'pest', 'pest_identification', 'crop_protection', 'livestock_health', 'livestock_management', 'livestock_care']),
  crop_cultivation: new Set(['disease', 'disease_recovery', 'plant_diseases', 'pest', 'pest_identification', 'livestock_health', 'livestock_management', 'livestock_care']),
};

function isMalformedRecord(r) {
  if (!r) return true;
  const text = `${r.contentEn || ''} ${r.contentTa || ''}`.trim();
  if (!text) return true;
  if (/\b(undefined|NaN)\b|\[object Object\]|Invalid Date|\{\{[^}]+\}\}/i.test(text)) return true;
  return false;
}

const TANGLISH_NORMALIZATIONS = [
  [/\btakkali\b|\bthakali\b/gi, 'thakkali tomato'],
  [/\bvengaiyam\b|\bvengaya\b/gi, 'vengayam onion'],
  [/\burulaikizhangu\b|\burulaikilangu\b/gi, 'potato'],
  [/\bmanpuzhu\b/gi, 'vermicompost'],
  [/\bthozhu\s*uram\b/gi, 'farmyard manure fym'],
  [/\bpaasanam\b/gi, 'irrigation'],
  [/\bilaippen\b/gi, 'thrips'],
  [/\bkarugal\b/gi, 'blight'],
  [/\bmann\b|\bman\b/gi, 'soil mann'],
  [/\bkaichal\b/gi, 'fever'],
  [/சாகுபடி/g, 'சாகுபடி cultivation'],
  [/நடவு/g, 'நடவு planting'],
  [/மண்புழு\s*உரம்/g, 'மண்புழு உரம் vermicompost'],
  [/தொழு\s*உரம்/g, 'தொழு உரம் farmyard manure'],
  [/சொட்டு\s*நீர்ப்பாசனம்|நீர்ப்பாசனம்|பாசனம்/g, 'பாசனம் irrigation drip'],
  [/இலைப்பேன்/g, 'இலைப்பேன் thrips'],
  [/வெள்ளை\s*ஈ/g, 'வெள்ளை ஈ whitefly'],
  [/கருகல்/g, 'கருகல் blight'],
  [/காரத்தன்மை/g, 'காரத்தன்மை alkalinity ph'],
];

function normalizeQueryForRetrieval(text) {
  let out = String(text || '').normalize('NFC').toLowerCase();
  for (const [re, rep] of TANGLISH_NORMALIZATIONS) {
    out = out.replace(re, rep);
  }
  return out;
}

function stemTamilToken(w) {
  if (!/[\u0B80-\u0BFF]/.test(w) || w.length < 5) return null;
  const stripped = w.replace(/(ில்|ுக்கு|க்கு|ால்|ுடன்|ின்|கள்|ை)$/, '');
  return stripped.length >= 3 && stripped !== w ? stripped : null;
}

function tokenize(text) {
  const clean = normalizeQueryForRetrieval(text);
  const words = clean
    .replace(/[^\p{L}\p{N}\s_]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const stems = [];
  const chars = [];
  for (const w of words) {
    const st = stemTamilToken(w);
    if (st) stems.push(st);
    if (w.length >= 4) {
      for (let i = 0; i <= w.length - 3; i++) {
        chars.push(`~${w.slice(i, i + 3)}`);
      }
    }
  }
  return [...words, ...stems, ...chars];
}

function loadCorpus() {
  if (_corpus) return _corpus;
  const raw = fs.readFileSync(V4_INDEX_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  const checksum = crypto.createHash('sha256').update(raw).digest('hex');

  // Exclude disabled STCR research candidates or unsafe entries (preserve all 260 v4 records)
  const records = (parsed.records || []).filter(
    (r) =>
      r.knowledgeId !== 'AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE' &&
      r.enabled !== false &&
      r.indexInRAG !== false
  );

  _corpus = {
    knowledgeVersion: parsed.knowledgeVersion || 'ai3_3_combined_v4.0.0',
    checksum,
    records,
  };
  return _corpus;
}

function buildBm25Index() {
  if (_bm25) return _bm25;
  const { records } = loadCorpus();

  // Index FAQ multilingual question aliases & glossary aliases onto their target records (without adding new factual records)
  const faqAliasesByTarget = new Map();
  try {
    const faq = JSON.parse(fs.readFileSync(FAQ_PATH, 'utf8'));
    for (const rec of faq.records || []) {
      const tid = rec.targetRecordId;
      const qList = Object.values(rec.questions || {});
      const prev = faqAliasesByTarget.get(tid) || [];
      faqAliasesByTarget.set(tid, [...prev, ...qList]);
    }
  } catch {
    // Ignore if absent
  }

  let glossaryTerms = [];
  try {
    glossaryTerms = JSON.parse(fs.readFileSync(GLOSSARY_PATH, 'utf8')).terms || [];
  } catch {
    glossaryTerms = [];
  }

  const docs = records.map((r) => {
    const baseText = [
      r.titleEn,
      r.titleTa,
      r.contentEn,
      r.contentTa,
      r.contentTanglish,
      r.entityId,
      r.domain,
      ...(r.keywords || []),
      ...(r.aliases || []),
      ...(faqAliasesByTarget.get(r.knowledgeId) || []),
    ]
      .filter(Boolean)
      .join(' ');

    const lowBase = baseText.toLowerCase();
    const matchedGlossaryAliases = [];
    for (const term of glossaryTerms) {
      if (term.english && lowBase.includes(String(term.english).toLowerCase())) {
        if (term.tamil) matchedGlossaryAliases.push(term.tamil);
        if (Array.isArray(term.tanglish)) matchedGlossaryAliases.push(...term.tanglish);
        else if (term.tanglish) matchedGlossaryAliases.push(term.tanglish);
      }
    }

    const fullText = `${baseText} ${matchedGlossaryAliases.join(' ')}`;
    const tokens = tokenize(fullText);
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { record: r, length: tokens.length, tf };
  });

  const N = docs.length;
  const avgdl = docs.reduce((acc, d) => acc + d.length, 0) / Math.max(1, N);
  const df = new Map();
  for (const d of docs) {
    for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  }

  _bm25 = { docs, N, avgdl, df };
  return _bm25;
}

function scoreBm25(queryText, options = {}) {
  const { docs, N, avgdl, df } = buildBm25Index();
  const qTokens = tokenize(queryText);
  const k1 = 1.5;
  const b = 0.75;
  const cropFilter = options.cropFilter ? String(options.cropFilter).toLowerCase() : null;

  const scored = [];
  for (const d of docs) {
    let score = 0;
    for (const qt of qTokens) {
      const f = d.tf.get(qt) || 0;
      if (f === 0) continue;
      const n = df.get(qt) || 0;
      const idf = Math.log((N - n + 0.5) / (n + 0.5) + 1);
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (d.length / avgdl))));
    }

    // Metadata crop/species compatibility boost & mismatch penalty
    if (cropFilter && d.record.entityId) {
      const ent = String(d.record.entityId).toLowerCase();
      if (ent === cropFilter || (cropFilter === 'small_onion' && ent === 'onion') || (cropFilter === 'rice' && ent === 'paddy')) {
        score *= 1.4;
      } else if (ent !== 'general' && ent !== 'multi' && ent !== 'none' && ent !== 'cattle') {
        score *= 0.35;
      }
    }

    // Domain-aware disambiguation when intent is known
    const preferredDomains = options.intent ? INTENT_DOMAIN_PREFERENCES[options.intent] : null;
    if (preferredDomains && d.record.domain) {
      if (preferredDomains.includes(d.record.domain)) {
        score *= 1.5;
      } else {
        score *= 0.72;
      }
    }

    if (score > 0) {
      scored.push({ record: d.record, score });
    }
  }

  scored.sort((a, b2) => b2.score - a.score);
  return scored;
}

function dotProduct(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

async function getOrBuildVectorCache() {
  const corpus = loadCorpus();
  const embStatus = getEmbeddingStatus();
  if (!embStatus.semanticAvailable) return null;

  if (
    _vectorCache &&
    _vectorCache.knowledgeChecksum === corpus.checksum &&
    _vectorCache.modelId === embStatus.modelId
  ) {
    return _vectorCache;
  }

  if (fs.existsSync(VECTOR_CACHE_PATH)) {
    try {
      const disk = JSON.parse(fs.readFileSync(VECTOR_CACHE_PATH, 'utf8'));
      if (disk.knowledgeChecksum === corpus.checksum && disk.modelId === embStatus.modelId) {
        _vectorCache = disk;
        return _vectorCache;
      }
    } catch {
      // Rebuild stale/corrupt cache
    }
  }

  const vectors = [];
  for (const r of corpus.records) {
    const passage = `${r.titleEn}. ${r.contentEn} ${r.contentTa || ''}`.trim();
    const vec = await embedText(passage, 'passage');
    if (!vec) return null;
    vectors.push({
      knowledgeId: r.knowledgeId,
      evidenceSources: r.evidenceSources || [],
      vector: vec,
    });
  }

  _vectorCache = {
    modelId: embStatus.modelId,
    knowledgeVersion: corpus.knowledgeVersion,
    knowledgeChecksum: corpus.checksum,
    dimensions: embStatus.dimensions,
    createdAt: new Date().toISOString(),
    vectors,
  };
  fs.writeFileSync(VECTOR_CACHE_PATH, JSON.stringify(_vectorCache), 'utf8');
  return _vectorCache;
}

function normalizeRetrievalMode(mode) {
  const raw = String(mode || process.env.ASSISTANT_RETRIEVAL_MODE || 'adaptive')
    .trim()
    .toLowerCase();
  if (raw === 'bm25' || raw === 'bm25_only') return 'bm25';
  if (raw === 'semantic' || raw === 'semantic_only') return 'semantic';
  if (raw === 'hybrid') return 'hybrid';
  return 'adaptive';
}

function hasStrongBm25Evidence(bm25Results) {
  if (!bm25Results || bm25Results.length === 0) return false;
  const top1 = bm25Results[0];
  const top2 = bm25Results[1] || null;
  if (top1.score < 10.5) return false;
  if (top2 && top1.score - top2.score < 1.5) return false;
  return true;
}

async function retrieveKnowledge({ queryText, cropFilter = null, intent = null, attribute = null, topK = 5, mode = null }) {
  const corpus = loadCorpus();
  const normalizedMode = normalizeRetrievalMode(mode);
  const bm25Results =
    normalizedMode === 'semantic' ? [] : scoreBm25(queryText, { cropFilter, intent }).slice(0, topK * 4);

  let semanticResults = [];
  let actualMode = normalizedMode === 'bm25' ? 'BM25_ONLY' : 'BM25_ONLY_DEGRADED';

  const shouldRunSemantic =
    normalizedMode === 'semantic' ||
    normalizedMode === 'hybrid' ||
    (normalizedMode === 'adaptive' && !hasStrongBm25Evidence(bm25Results));

  if (normalizedMode === 'adaptive' && !shouldRunSemantic) {
    actualMode = 'ADAPTIVE_BM25_FAST';
  }

  if (shouldRunSemantic) {
    try {
      const qVec = await embedText(queryText, 'query');
      const cache = qVec ? await getOrBuildVectorCache() : null;
      if (qVec && cache) {
        actualMode =
          normalizedMode === 'semantic'
            ? 'SEMANTIC_ONLY'
            : normalizedMode === 'adaptive'
              ? 'ADAPTIVE_HYBRID_E5'
              : 'HYBRID_RRF';
        const byId = new Map(corpus.records.map((r) => [r.knowledgeId, r]));
        const cf = cropFilter ? String(cropFilter).toLowerCase() : null;
        const prefDoms = intent ? INTENT_DOMAIN_PREFERENCES[intent] : null;
        semanticResults = cache.vectors
          .map((v) => {
            const rec = byId.get(v.knowledgeId);
            if (!rec) return null;
            let sc = dotProduct(qVec, v.vector);
            if (cf && rec.entityId) {
              const ent = String(rec.entityId).toLowerCase();
              if (ent === cf || (cf === 'small_onion' && ent === 'onion') || (cf === 'rice' && ent === 'paddy')) {
                sc *= 1.25;
              } else if (ent !== 'general' && ent !== 'multi' && ent !== 'none' && ent !== 'cattle') {
                sc *= 0.5;
              }
            }
            if (prefDoms && rec.domain) {
              sc *= prefDoms.includes(rec.domain) ? 1.25 : 0.82;
            }
            return { record: rec, score: sc };
          })
          .filter(Boolean)
          .sort((a, b) => b.score - a.score)
          .slice(0, topK * 4);
      }
    } catch {
      actualMode = 'BM25_ONLY_DEGRADED';
    }
  }

  // Reciprocal Rank Fusion (RRF, k = 60)
  const rrfScores = new Map();
  const recordMap = new Map();
  const K = 60;

  if (actualMode !== 'SEMANTIC_ONLY') {
    bm25Results.forEach((item, idx) => {
      const id = item.record.knowledgeId;
      recordMap.set(id, item.record);
      rrfScores.set(id, (rrfScores.get(id) || 0) + 1 / (K + idx + 1));
    });
  }

  if (semanticResults.length > 0) {
    semanticResults.forEach((item, idx) => {
      const id = item.record.knowledgeId;
      recordMap.set(id, item.record);
      rrfScores.set(id, (rrfScores.get(id) || 0) + 1 / (K + idx + 1));
    });
  }

  const fusedAll = Array.from(rrfScores.entries())
    .map(([id, rrfScore]) => ({ record: recordMap.get(id), rrfScore }))
    .sort((a, b) => b.rrfScore - a.rrfScore);

  // Filter wrong-crop records when cropFilter is active and general/matching records exist, and deduplicate titles
  const cropFiltered = cropFilter
    ? fusedAll.filter((item) => {
        const ent = String(item.record?.entityId || 'general').toLowerCase();
        return (
          ent === cropFilter ||
          (cropFilter === 'small_onion' && ent === 'onion') ||
          (cropFilter === 'rice' && ent === 'paddy') ||
          ent === 'general' ||
          ent === 'multi' ||
          ent === 'none'
        );
      })
    : fusedAll;

  const candidatePool = cropFiltered.length >= 1 ? cropFiltered : fusedAll;
  const excludedDomains = intent ? INTENT_EXCLUDED_DOMAINS[intent] : null;
  const topicFiltered = (excludedDomains
    ? candidatePool.filter((item) => !excludedDomains.has(item.record?.domain))
    : candidatePool
  ).filter((item) => {
    if (isMalformedRecord(item.record)) return false;
    if (attribute === 'cultivation_duration' || attribute === 'harvest_duration') {
      const txt = `${item.record?.contentEn || ''} ${item.record?.contentTa || ''}`;
      if (!/\b(\d+\s*[-–]?\s*\d*\s*days|duration|maturity)\b|நாட்கள்|கால அளவு/i.test(txt)) {
        return false;
      }
    }
    return true;
  });

  const seenKeys = new Set();
  const fused = [];
  for (const item of topicFiltered) {
    const key = `${item.record?.domain || ''}:${String(item.record?.titleEn || item.record?.knowledgeId).toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    fused.push(item);
    if (fused.length >= topK) break;
  }

  // Deduplicate supplemental duplicates from counting as independent corroboration
  const selected = [];
  const seenPrimaryIds = new Set();
  for (const item of fused) {
    const rec = item.record;
    const isDupOfSelected =
      rec.supplementalEvidence &&
      Array.isArray(rec.overlapsWithExistingIds) &&
      rec.overlapsWithExistingIds.some((oid) => seenPrimaryIds.has(oid));
    if (!isDupOfSelected) {
      seenPrimaryIds.add(rec.knowledgeId);
      selected.push({ ...item, isSupplementalOnly: Boolean(rec.supplementalEvidence) });
    }
    if (selected.length >= topK) break;
  }

  return {
    retrievalMode: actualMode,
    knowledgeVersion: corpus.knowledgeVersion,
    matches: selected,
  };
}

module.exports = {
  loadCorpus,
  retrieveKnowledge,
  scoreBm25,
};
