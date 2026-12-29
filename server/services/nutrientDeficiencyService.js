const fs = require('fs');
const path = require('path');

const KB_PATH = path.resolve(
  __dirname,
  '../data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json'
);

let cachedKb = null;

function loadNutrientKnowledge() {
  if (cachedKb) return cachedKb;
  cachedKb = JSON.parse(fs.readFileSync(KB_PATH, 'utf8'));
  return cachedKb;
}

function normalizeCropId(cropName) {
  const raw = String(cropName || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('tomato') || raw === 'தக்காளி') return 'tomato';
  if (raw.includes('potato') || raw === 'உருளைக்கிழங்கு') return 'potato';
  if (raw.includes('onion') || raw === 'வெங்காயம்') return 'onion';
  if (raw.includes('garlic') || raw === 'பூண்டு') return 'garlic';
  if (raw.includes('carrot') || raw === 'கேரட்') return 'carrot';
  if (raw.includes('turmeric') || raw === 'மஞ்சள்') return 'turmeric';
  return raw;
}

function getSupportedCrops() {
  const kb = loadNutrientKnowledge();
  return {
    knowledgeVersion: kb.knowledgeVersion,
    crops: kb.crops || [],
    nutrients: kb.nutrients || {},
    summary: kb.summary || {},
  };
}

function getQuestionsForCrop(cropName) {
  const kb = loadNutrientKnowledge();
  const cropId = normalizeCropId(cropName);
  const cropMeta = (kb.crops || []).find((c) => c.id === cropId) || null;
  if (!cropMeta) {
    return { supported: false, cropId, crop: null, questions: [] };
  }
  return {
    supported: true,
    cropId,
    crop: cropMeta,
    knowledgeVersion: kb.knowledgeVersion,
    questions: kb.questions || [],
    tomatoBlossomEndObservation:
      cropId === 'tomato' ? kb.decisionPolicy?.tomatoBlossomEndObservation || null : null,
  };
}

function evaluateSoilEvidence(soilRecord, expectedFarmId) {
  if (!soilRecord) return null;
  if (expectedFarmId && soilRecord.farmId && String(soilRecord.farmId) !== String(expectedFarmId)) {
    return {
      valid: false,
      reason: 'SOIL_TEST_FARM_MISMATCH',
      note: 'Soil test belongs to a different farm and was excluded.',
    };
  }
  const unitSystem = soilRecord.unitSystem || soilRecord.unit || 'kg/ha';
  const allowedUnits = new Set(['kg/ha', 'kg_ha', 'ppm', 'mg/kg', '%', 'dS/m']);
  if (soilRecord.unit && !allowedUnits.has(soilRecord.unit)) {
    return {
      valid: false,
      reason: 'INCOMPATIBLE_SOIL_UNITS',
      note: `Unsupported soil measurement unit (${soilRecord.unit}).`,
    };
  }
  return {
    valid: true,
    soilTestRecordId: soilRecord.recordId || soilRecord._id?.toString() || null,
    sampleDate: soilRecord.testDate || soilRecord.sampleDate || null,
    unitSystem,
    nutrients: {
      nitrogen: soilRecord.nitrogen ?? null,
      phosphorus: soilRecord.phosphorus ?? null,
      potassium: soilRecord.potassium ?? null,
      ph: soilRecord.ph ?? null,
    },
    labInterpretation: soilRecord.interpretationSummary || soilRecord.labRating || null,
    note: 'Soil test evidence is displayed independently from leaf symptom observations.',
  };
}

function assessNutrientDeficiency({
  cropId,
  onsetAge,
  patterns = [],
  support = [],
  confounders = [],
  soilRecord = null,
  expectedFarmId = null,
}) {
  const kb = loadNutrientKnowledge();
  const normCrop = normalizeCropId(cropId);
  const cropMeta = (kb.crops || []).find((c) => c.id === normCrop);
  const soilEvidence = evaluateSoilEvidence(soilRecord, expectedFarmId);

  if (!cropMeta) {
    return {
      assessmentStatus: 'UNSUPPORTED_CROP',
      rawDecisionStatus: 'unsupported_crop',
      cropId: normCrop,
      possibleConditions: [],
      supportingEvidence: [],
      conflictingEvidence: [],
      missingInformation: [],
      differentials: [],
      suggestDiseaseCheck: false,
      soilEvidence,
      guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
      knowledgeVersion: kb.knowledgeVersion,
      sourceReferences: [],
    };
  }

  const pList = Array.isArray(patterns) ? patterns.filter(Boolean) : [];
  const sList = Array.isArray(support) ? support.filter(Boolean) : [];
  const cList = Array.isArray(confounders) ? confounders.filter(Boolean) : [];

  const missingInfo = [];
  if (!onsetAge || onsetAge === 'unknown') missingInfo.push('Affected leaf age (onsetAge) not specified.');
  if (pList.length === 0 || pList.includes('unknown') || pList.includes('none')) {
    missingInfo.push('Clear leaf discoloration pattern not confirmed.');
  }
  if (sList.length === 0 || sList.includes('unknown') || sList.includes('none')) {
    missingInfo.push('Supporting plant/growth observations not confirmed.');
  }
  if (cList.length === 0 || cList.includes('unknown')) {
    missingInfo.push('Field stress/pest confounders not checked.');
  }

  const activeConfounders = cList.filter((c) => c !== 'none_observed' && c !== 'unknown');
  const suggestDiseaseCheck = activeConfounders.includes('pests_or_lesions');
  const differentials = (kb.decisionPolicy?.additionalDifferentials || []).filter((d) =>
    pList.includes(d.pattern)
  );

  // Confounders present -> POSSIBLE_NON_NUTRIENT_STRESS
  if (activeConfounders.length > 0) {
    return {
      assessmentStatus: 'POSSIBLE_NON_NUTRIENT_STRESS',
      rawDecisionStatus: 'inconclusive',
      cropId: normCrop,
      possibleConditions: [],
      supportingEvidence: [],
      conflictingEvidence: activeConfounders.map((c) => `Reported field confounder: ${c.replace(/_/g, ' ')}`),
      missingInformation: missingInfo,
      differentials,
      suggestDiseaseCheck,
      soilEvidence,
      guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
      knowledgeVersion: kb.knowledgeVersion,
      sourceReferences: ['tnau_general', 'umn_water'].map((id) => kb.sources[id]).filter(Boolean),
    };
  }

  // Missing required inputs -> INSUFFICIENT_EVIDENCE
  if (missingInfo.length > 0) {
    return {
      assessmentStatus: 'INSUFFICIENT_EVIDENCE',
      rawDecisionStatus: 'inconclusive',
      cropId: normCrop,
      possibleConditions: [],
      supportingEvidence: [],
      conflictingEvidence: [],
      missingInformation: missingInfo,
      differentials,
      suggestDiseaseCheck: false,
      soilEvidence,
      guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
      knowledgeVersion: kb.knowledgeVersion,
      sourceReferences: [kb.sources.tnau_general].filter(Boolean),
    };
  }

  const cropRules = (kb.rules || []).filter((r) => r.cropId === normCrop);
  const matchedScreening = [];
  const matchedReferenceOnly = [];
  const conflictingNotes = [];

  for (const rule of cropRules) {
    if (rule.status === 'NOT_SOURCE_SUPPORTED') continue;
    const m = rule.match || {};
    const onsetOk = !m.onsetAgeAny || m.onsetAgeAny.includes(onsetAge);
    const patOk = !m.patternAny || m.patternAny.some((p) => pList.includes(p));
    const supMatches = (m.supportAny || []).filter((s) => sList.includes(s));
    const minSup = Number(m.minimumSupport || 1);
    const supOk = supMatches.length >= minSup;

    if (onsetOk && patOk && supOk) {
      if (rule.status === 'SCREENING_ELIGIBLE') {
        matchedScreening.push({ rule, supMatches });
      } else if (rule.status === 'REFERENCE_ONLY') {
        matchedReferenceOnly.push({ rule, supMatches });
      }
    } else if (patOk && supOk && !onsetOk) {
      conflictingNotes.push(
        `Pattern matches ${rule.nutrientId}, but onset age '${onsetAge}' conflicts with expected '${(m.onsetAgeAny || []).join('/')}'`
      );
    }
  }

  const formatCandidate = ({ rule, supMatches }) => {
    const nut = kb.nutrients[rule.nutrientId] || {};
    return {
      ruleId: rule.id,
      nutrientId: rule.nutrientId,
      nameEn: nut.en || rule.nutrientId,
      nameTa: nut.ta || rule.nutrientId,
      status: rule.status,
      reviewNote: rule.reviewNote,
      matchedSupport: supMatches,
      evidence: rule.evidence || [],
      fertilizerDose: null,
    };
  };

  if (matchedScreening.length === 1 && matchedReferenceOnly.length === 0) {
    const winner = formatCandidate(matchedScreening[0]);
    const srcIds = Array.from(new Set(winner.evidence.map((e) => e.sourceId)));
    return {
      assessmentStatus: 'POSSIBLE_DEFICIENCY',
      rawDecisionStatus: 'possible_nutrient_stress',
      cropId: normCrop,
      possibleConditions: [winner],
      supportingEvidence: [
        `Affected leaf age: ${onsetAge}`,
        `Patterns: ${pList.join(', ')}`,
        `Supporting observations: ${matchedScreening[0].supMatches.join(', ')}`,
      ],
      conflictingEvidence: [],
      missingInformation: [],
      differentials,
      suggestDiseaseCheck: false,
      soilEvidence,
      guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
      knowledgeVersion: kb.knowledgeVersion,
      sourceReferences: srcIds.map((id) => kb.sources[id]).filter(Boolean),
    };
  }

  if (matchedScreening.length > 1 || (matchedScreening.length >= 1 && matchedReferenceOnly.length >= 1)) {
    const allCands = [...matchedScreening, ...matchedReferenceOnly].map(formatCandidate);
    const srcIds = Array.from(new Set(allCands.flatMap((c) => c.evidence.map((e) => e.sourceId))));
    return {
      assessmentStatus: 'MULTIPLE_POSSIBLE_CONDITIONS',
      rawDecisionStatus: 'inconclusive',
      cropId: normCrop,
      possibleConditions: allCands,
      supportingEvidence: [`Multiple plausible conditions matched (${allCands.map((c) => c.nutrientId).join(', ')})`],
      conflictingEvidence: [],
      missingInformation: [],
      differentials,
      suggestDiseaseCheck: false,
      soilEvidence,
      guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
      knowledgeVersion: kb.knowledgeVersion,
      sourceReferences: srcIds.map((id) => kb.sources[id]).filter(Boolean),
    };
  }

  if (conflictingNotes.length > 0) {
    return {
      assessmentStatus: 'CONFLICTING_SYMPTOMS',
      rawDecisionStatus: 'inconclusive',
      cropId: normCrop,
      possibleConditions: [],
      supportingEvidence: [],
      conflictingEvidence: conflictingNotes,
      missingInformation: [],
      differentials,
      suggestDiseaseCheck: false,
      soilEvidence,
      guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
      knowledgeVersion: kb.knowledgeVersion,
      sourceReferences: [kb.sources.tnau_general].filter(Boolean),
    };
  }

  // Reference-only match alone or zero matches -> INSUFFICIENT_EVIDENCE
  return {
    assessmentStatus: 'INSUFFICIENT_EVIDENCE',
    rawDecisionStatus: 'inconclusive',
    cropId: normCrop,
    possibleConditions: matchedReferenceOnly.map(formatCandidate),
    supportingEvidence: [],
    conflictingEvidence: [],
    missingInformation: ['No screening-eligible crop-nutrient rule matched the reported combination.'],
    differentials,
    suggestDiseaseCheck: false,
    soilEvidence,
    guidanceSnapshot: kb.decisionPolicy?.confirmationAdvice || null,
    knowledgeVersion: kb.knowledgeVersion,
    sourceReferences: [kb.sources.tnau_general].filter(Boolean),
  };
}

module.exports = {
  loadNutrientKnowledge,
  normalizeCropId,
  getSupportedCrops,
  getQuestionsForCrop,
  evaluateSoilEvidence,
  assessNutrientDeficiency,
};
