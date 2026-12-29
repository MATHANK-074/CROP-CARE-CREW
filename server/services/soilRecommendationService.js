const { getKnowledgeBase, getSourceById } = require('./agriculturalKnowledgeService');

const FASTAPI_BASE_URL = (process.env.DISEASE_API_V2_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const SEMANTIC_RETRIEVAL_ENABLED = process.env.SOIL_SEMANTIC_RETRIEVAL_ENABLED === 'true';

async function tryOptionalSemanticRetrieval(queryText, language = 'en') {
  if (!SEMANTIC_RETRIEVAL_ENABLED || !queryText) {
    return { used: false, mode: 'deterministic_only', matches: [] };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${FASTAPI_BASE_URL}/api/v2/soil/retrieve-guidance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: queryText, language, top_k: 3 }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { used: false, mode: 'deterministic_fallback', matches: [] };
    const data = await res.json();
    return {
      used: Boolean(data && data.used),
      mode: data?.mode || 'semantic_e5_small',
      matches: Array.isArray(data?.matches) ? data.matches : [],
    };
  } catch {
    return { used: false, mode: 'deterministic_fallback', matches: [] };
  }
}

/**
 * Engine C: Deterministic Knowledge-Based Soil Improvement Recommendation Engine
 * + Engine D STCR-IPNS interface (auto-dosage disabled)
 * + Optional Engine B semantic retrieval with deterministic fallback.
 */
async function buildSoilRecommendations(evaluation, context = {}) {
  const kb = getKnowledgeBase();
  const activeSet = new Set(evaluation.activeConditions || []);
  const allAdvisories = kb.advisories.advisories || [];
  const allMappings = kb.fertilizerGuidance.mappings || [];

  const matchedAdvisories = allAdvisories
    .filter((adv) => activeSet.has(adv.triggerCondition))
    .map((adv) => {
      const src = getSourceById(adv.sourceId);
      return {
        ...adv,
        sourceName: src?.shortName || adv.sourceId,
        sourceUrl: src?.url || null,
      };
    });

  // Contraindication-aware fertilizer & organic candidate matching (no invented dosages)
  const organicIds = new Set();
  const chemicalIds = new Set();
  const fertilizerNotes = [];
  const excludedCandidates = [];

  for (const mapping of allMappings) {
    if (!activeSet.has(mapping.condition)) continue;

    const blockedBy = (mapping.excludeWhen || []).filter((cond) => activeSet.has(cond));
    if (blockedBy.length > 0) {
      excludedCandidates.push({
        condition: mapping.condition,
        blockedBy,
        chemicalCandidateIds: mapping.chemicalCandidateIds,
        reasonEn: 'Excluded due to high soil salinity (EC > 2.0 dS/m) to avoid salt stress.',
        reasonTa: 'மண் உப்புத் தன்மை (EC > 2.0 dS/m) அதிகமாக உள்ளதால் உப்பு அழுத்தத்தைத் தவிர்க்க நீக்கப்பட்டது.',
      });
      (mapping.organicCandidateIds || []).forEach((id) => organicIds.add(id));
      continue;
    }

    (mapping.organicCandidateIds || []).forEach((id) => organicIds.add(id));
    (mapping.chemicalCandidateIds || []).forEach((id) => chemicalIds.add(id));
    fertilizerNotes.push({
      condition: mapping.condition,
      guidanceEn: mapping.guidanceEn,
      guidanceTa: mapping.guidanceTa,
    });
  }

  // Optional semantic enrichment (never required, always deterministic fallback)
  const semanticQuery = [
    context.cropName || '',
    context.soilTexture || '',
    ...(evaluation.activeConditions || []),
  ]
    .filter(Boolean)
    .join(' ');
  const retrieval = await tryOptionalSemanticRetrieval(semanticQuery, context.language || 'en');

  // Engine D STCR-IPNS status (automatic dosage disabled)
  const stcrStatus = {
    automaticDosageGenerationEnabled: Boolean(kb.stcrRegistry.automaticDosageGenerationEnabled),
    status: kb.stcrRegistry.status,
    descriptionEn: kb.stcrRegistry.descriptionEn,
    descriptionTa: kb.stcrRegistry.descriptionTa,
    preservedLabPrescription: evaluation.labFertilizerPrescription || null,
  };

  // Deduplicated source citations used
  const usedSourceIds = new Set([
    ...matchedAdvisories.map((a) => a.sourceId),
    ...(evaluation.parameterEvaluations || []).map((p) => p.sourceId).filter(Boolean),
  ]);
  const citations = Array.from(usedSourceIds)
    .map((id) => getSourceById(id))
    .filter(Boolean);

  return {
    advisories: matchedAdvisories,
    organicCandidateIds: Array.from(organicIds),
    chemicalCandidateIds: Array.from(chemicalIds),
    fertilizerNotes,
    excludedCandidates,
    stcrStatus,
    retrieval,
    citations,
  };
}

module.exports = {
  buildSoilRecommendations,
};

