const fs = require('fs');
const path = require('path');

const KNOWLEDGE_PATH = path.resolve(
  __dirname,
  '../data/disease/disease_symptom_knowledge_v1.json'
);

let cachedKnowledge = null;

function loadSymptomKnowledge() {
  if (cachedKnowledge) return cachedKnowledge;
  cachedKnowledge = JSON.parse(fs.readFileSync(KNOWLEDGE_PATH, 'utf8'));
  return cachedKnowledge;
}

function isSymptomVerificationEnabled() {
  return (
    String(process.env.DISEASE_SYMPTOM_VERIFICATION_ENABLED ?? 'true').toLowerCase() !==
    'false'
  );
}

function getQuestionsForCrop(cropId) {
  const kb = loadSymptomKnowledge();
  const norm = String(cropId || '').trim().toLowerCase();
  const questions = (kb.questions && kb.questions[norm]) || [];
  const enabledDiseases = (kb.diseases || []).filter(
    (d) => d.cropId === norm && d.enabled === true && d.verificationStatus === 'VERIFIED_SOURCE_BACKED'
  );
  return {
    eligible: isSymptomVerificationEnabled() && questions.length > 0 && enabledDiseases.length > 0,
    cropId: norm,
    knowledgeVersion: kb.knowledgeVersion || '1.0.0-pilot',
    questions,
  };
}

function isDiagnosisEligibleForSymptomVerification(diag) {
  if (!isSymptomVerificationEnabled() || !diag) return false;
  const status = String(diag.predictionStatus || '').toLowerCase();
  if (status === 'invalid_image' || status === 'unsupported_crop') return false;
  if (diag.uncertaintyReason === 'LOW_IMAGE_QUALITY' || diag.decisionReason === 'LOW_IMAGE_QUALITY') {
    return false;
  }
  const eligibleStatuses = new Set(['uncertain', 'inconclusive', 'crop_mismatch']);
  if (!eligibleStatuses.has(status)) return false;
  const qMeta = getQuestionsForCrop(diag.cropId);
  return qMeta.eligible;
}

function normalizeAnswers(rawAnswers, questions) {
  const map = new Map();
  if (Array.isArray(rawAnswers)) {
    for (const item of rawAnswers) {
      if (item && item.questionId) {
        map.set(String(item.questionId), String(item.answer || 'not_sure').toLowerCase());
      }
    }
  } else if (rawAnswers && typeof rawAnswers === 'object') {
    for (const [k, v] of Object.entries(rawAnswers)) {
      map.set(String(k), String(v || 'not_sure').toLowerCase());
    }
  }

  const normalized = [];
  for (const q of questions) {
    const raw = map.get(q.questionId);
    const answer = raw === 'yes' || raw === 'no' ? raw : 'not_sure';
    normalized.push({
      questionId: q.questionId,
      symptomKey: q.symptomKey,
      questionEn: q.questionEn,
      questionTa: q.questionTa,
      answer,
    });
  }
  return normalized;
}

/**
 * Evaluate farmer symptom answers independently from AI image scores.
 * Never adds AI probabilities and symptom counts into an artificial confidence %.
 */
function evaluateSymptomVerification({
  cropId,
  predictionStatus,
  uncertaintyReason = null,
  decisionReason = null,
  answers,
}) {
  if (!isSymptomVerificationEnabled()) {
    return {
      assessmentStatus: 'feature_disabled',
      decisionReason: 'SYMPTOM_VERIFICATION_DISABLED',
      supportedCandidates: [],
      matchingSymptoms: [],
      conflictingSymptoms: [],
      missingObservations: [],
      alternativeExplanations: [],
      sourceReferences: [],
      ruleVersion: null,
      normalizedAnswers: [],
    };
  }

  const kb = loadSymptomKnowledge();
  const normCrop = String(cropId || '').trim().toLowerCase();
  const status = String(predictionStatus || '').toLowerCase();

  if (status === 'invalid_image' || uncertaintyReason === 'LOW_IMAGE_QUALITY' || decisionReason === 'LOW_IMAGE_QUALITY') {
    return {
      assessmentStatus: 'inconclusive',
      decisionReason: 'INVALID_OR_LOW_QUALITY_IMAGE',
      supportedCandidates: [],
      matchingSymptoms: [],
      conflictingSymptoms: [],
      missingObservations: [],
      alternativeExplanations: ['Capture a sharp, well-lit photograph of the affected leaf before assessment.'],
      sourceReferences: [],
      ruleVersion: kb.knowledgeVersion,
      normalizedAnswers: [],
    };
  }

  const questions = (kb.questions && kb.questions[normCrop]) || [];
  const enabledRules = (kb.diseases || []).filter(
    (d) =>
      d.cropId === normCrop &&
      d.enabled === true &&
      d.verificationStatus === 'VERIFIED_SOURCE_BACKED'
  );

  if (questions.length === 0 || enabledRules.length === 0) {
    return {
      assessmentStatus: 'unsupported_crop',
      decisionReason: 'NO_VERIFIED_SYMPTOM_RULES_FOR_CROP',
      supportedCandidates: [],
      matchingSymptoms: [],
      conflictingSymptoms: [],
      missingObservations: [],
      alternativeExplanations: ['Consult a local agricultural officer for field inspection.'],
      sourceReferences: [],
      ruleVersion: kb.knowledgeVersion,
      normalizedAnswers: [],
    };
  }

  const normAnswers = normalizeAnswers(answers, questions);
  const ansBySymptom = new Map(normAnswers.map((a) => [a.symptomKey, a]));

  const evaluated = enabledRules.map((rule) => {
    const matching = [];
    const conflicting = [];
    const missing = [];

    for (const sym of rule.characteristicSymptoms) {
      const a = ansBySymptom.get(sym);
      if (!a || a.answer === 'not_sure') {
        missing.push(a ? a.questionEn : sym);
      } else if (a.answer === 'yes') {
        matching.push({ symptomKey: sym, labelEn: a.questionEn, labelTa: a.questionTa });
      } else if (a.answer === 'no' && rule.distinguishingSymptoms.includes(sym)) {
        conflicting.push({ symptomKey: sym, labelEn: `Absent: ${a.questionEn}`, labelTa: `இல்லை: ${a.questionTa}` });
      }
    }

    for (const cSym of rule.conflictingSymptoms || []) {
      const a = ansBySymptom.get(cSym);
      if (a && a.answer === 'yes') {
        conflicting.push({ symptomKey: cSym, labelEn: a.questionEn, labelTa: a.questionTa });
      }
    }

    const distinguishingMatches = matching.filter((m) =>
      rule.distinguishingSymptoms.includes(m.symptomKey)
    ).length;

    return {
      rule,
      matching,
      conflicting,
      missing,
      matchCount: matching.length,
      distinguishingMatches,
      conflictCount: conflicting.length,
      netScore: matching.length - conflicting.length,
    };
  });

  evaluated.sort((a, b) => b.netScore - a.netScore || b.distinguishingMatches - a.distinguishingMatches);

  const yesCount = normAnswers.filter((a) => a.answer === 'yes').length;
  const top = evaluated[0];
  const runnerUp = evaluated[1] || null;
  const allRefs = Array.from(
    new Set(enabledRules.flatMap((r) => r.referenceUrls || []))
  );

  // Level 3: Insufficient observations (all unknown/missing or <2 yes answers)
  if (yesCount < 2 || top.matchCount < 2) {
    return {
      assessmentStatus: 'inconclusive',
      decisionReason: 'INSUFFICIENT_SYMPTOM_OBSERVATIONS',
      supportedCandidates: [],
      matchingSymptoms: top.matching,
      conflictingSymptoms: top.conflicting,
      missingObservations: top.missing,
      alternativeExplanations: [
        'Symptoms reported so far are insufficient to distinguish Early Blight, Late Blight, or non-disease stress (such as nutrient deficiency or pest damage).',
      ],
      sourceReferences: allRefs,
      ruleVersion: kb.knowledgeVersion,
      normalizedAnswers: normAnswers,
    };
  }

  // Level 3: Multiple plausible conditions or conflicting symptoms on top candidate
  const multiplePlausible =
    runnerUp && runnerUp.matchCount >= 2 && top.netScore - runnerUp.netScore < 2;
  if (multiplePlausible || top.conflictCount > 0) {
    const plausible = evaluated
      .filter((e) => e.matchCount >= 2)
      .map((e) => ({
        diseaseId: e.rule.diseaseId,
        canonicalNameEn: e.rule.canonicalNameEn,
        canonicalNameTa: e.rule.canonicalNameTa,
        pathogen: e.rule.pathogen,
        matchCount: e.matchCount,
        conflictCount: e.conflictCount,
      }));
    return {
      assessmentStatus: 'inconclusive',
      decisionReason: top.conflictCount > 0 ? 'CONFLICTING_SYMPTOMS' : 'MULTIPLE_PLAUSIBLE_CONDITIONS',
      supportedCandidates: plausible,
      matchingSymptoms: top.matching,
      conflictingSymptoms: top.conflicting,
      missingObservations: top.missing,
      alternativeExplanations: top.rule.similarConditions || [],
      sourceReferences: allRefs,
      ruleVersion: kb.knowledgeVersion,
      normalizedAnswers: normAnswers,
    };
  }

  // Level 2: Symptom-Assisted Possible Condition (requires >=2 matches, 0 conflicts, clear lead)
  return {
    assessmentStatus: 'symptom_assisted_possible_condition',
    decisionReason: 'SYMPTOM_PATTERN_SUPPORTS_INVESTIGATION',
    supportedCandidates: [
      {
        diseaseId: top.rule.diseaseId,
        canonicalNameEn: top.rule.canonicalNameEn,
        canonicalNameTa: top.rule.canonicalNameTa,
        pathogen: top.rule.pathogen,
        matchCount: top.matchCount,
        conflictCount: top.conflictCount,
      },
    ],
    matchingSymptoms: top.matching,
    conflictingSymptoms: top.conflicting,
    missingObservations: top.missing,
    alternativeExplanations: top.rule.similarConditions || [],
    sourceReferences: top.rule.referenceUrls || allRefs,
    ruleVersion: kb.knowledgeVersion,
    normalizedAnswers: normAnswers,
  };
}

module.exports = {
  loadSymptomKnowledge,
  isSymptomVerificationEnabled,
  getQuestionsForCrop,
  isDiagnosisEligibleForSymptomVerification,
  evaluateSymptomVerification,
};
