const scoringConfig = require('../../config/cropSuitabilityScoringConfig.json');
const {
  knowledgeBase,
  getCropEvidence,
  getCropSeason,
  getCropVarieties,
} = require('../cropKnowledgeService');

function scoreAndClassifyCrop({ input, cropKb, legacyCrop, factors, constraintResult }) {
  const totalConfiguredWeight = Object.values(scoringConfig.factorWeights).reduce(
    (sum, w) => sum + w,
    0
  );
  const evaluatedFactors = factors.filter((f) => f.evaluated && typeof f.score === 'number');
  const evaluatedWeight = evaluatedFactors.reduce((sum, f) => sum + f.weight, 0);

  const dataCoveragePct =
    totalConfiguredWeight > 0
      ? Math.round((evaluatedWeight / totalConfiguredWeight) * 100)
      : 0;

  const suitabilityScore =
    evaluatedWeight > 0
      ? Math.round(
          (evaluatedFactors.reduce((sum, f) => sum + f.score * f.weight, 0) /
            evaluatedWeight) *
            100
        )
      : null;

  const hasCriticalConstraint = constraintResult.criticalConstraints.length > 0;
  const thresholds = scoringConfig.groupThresholds;

  let recommendationGroup;
  let suitabilityCategory;

  if (hasCriticalConstraint) {
    recommendationGroup = 'NOT_RECOMMENDED_CONSTRAINTS';
    suitabilityCategory = 'NOT_SUITABLE';
  } else if (
    suitabilityScore === null ||
    dataCoveragePct < thresholds.INSUFFICIENT_INFORMATION.minCoveragePct ||
    !input.zone ||
    !input.season.sowingMonth ||
    !input.soil.texture ||
    input.soil.ph === null ||
    (legacyCrop?.requiresGoodDrainage && !input.soil.drainage)
  ) {
    recommendationGroup = 'INSUFFICIENT_INFORMATION';
    suitabilityCategory = 'INSUFFICIENT_DATA';
  } else if (
    suitabilityScore >= thresholds.HIGHLY_SUITABLE.minScore &&
    dataCoveragePct >= thresholds.HIGHLY_SUITABLE.minCoveragePct &&
    constraintResult.manageableRisks.filter((r) => r.severity === 'moderate').length === 0
  ) {
    recommendationGroup = 'HIGHLY_SUITABLE';
    suitabilityCategory = 'SUITABLE';
  } else if (
    suitabilityScore >= thresholds.SUITABLE_WITH_CONDITIONS.minScore &&
    dataCoveragePct >= thresholds.SUITABLE_WITH_CONDITIONS.minCoveragePct
  ) {
    recommendationGroup = 'SUITABLE_WITH_CONDITIONS';
    suitabilityCategory = 'CONDITIONALLY_SUITABLE';
  } else {
    recommendationGroup = 'LESS_SUITABLE';
    suitabilityCategory = 'CONDITIONALLY_SUITABLE';
  }

  const reasons = evaluatedFactors
    .filter((f) => f.score >= 0.7)
    .map((f) => f.explanation);

  const limitingFactors = [
    ...constraintResult.criticalConstraints.map((c) => c.message),
    ...constraintResult.manageableRisks.map((r) => r.message),
  ];

  const improvementActions = [];
  if (input.soil.ph === null) improvementActions.push('Record a laboratory or Soil Health Card pH test.');
  if (!input.soil.texture) improvementActions.push('Confirm farm soil texture.');
  if (!input.soil.drainage) improvementActions.push('Confirm field drainage condition.');
  if (!input.climate.weatherAvailable) {
    improvementActions.push('Refresh farm weather forecast before sowing.');
  }

  const seasonInfo = getCropSeason(cropKb.crop_id, { district: input.district });
  const varietyInfo = getCropVarieties(cropKb.crop_id);
  const evidenceInfo = getCropEvidence(cropKb.crop_id);

  return {
    cropId: cropKb.crop_id,
    englishName: cropKb.name.en,
    tamilName: cropKb.name.ta,
    scientificName: cropKb.scientific_name,
    category: cropKb.category,
    suitabilityScore,
    dataCoveragePct,
    recommendationGroup,
    suitabilityCategory,
    reasons,
    limitingFactors,
    requiredAdditionalInfo: constraintResult.missingInformation,
    improvementActions,
    factorScores: factors,
    sowingWindows: seasonInfo?.sowingWindows || [],
    sowingMonths: [...new Set((cropKb.sowing_windows || []).flatMap((w) => w.months || []))],
    varieties: varietyInfo?.varieties || [],
    varietyExamples: varietyInfo?.varietyExamples || [],
    durationDays: legacyCrop?.durationDays || '',
    waterNeed: legacyCrop?.waterNeed || 'MEDIUM',
    evidenceReferences: evidenceInfo?.sources || [],
    sourceUrl: evidenceInfo?.sources?.[0]?.url || legacyCrop?.sourceUrl || '',
    knowledgeBaseVersion: knowledgeBase.schema_version,
    scoringConfigVersion: scoringConfig.configVersion,
  };
}

function rankEvaluations(evaluations) {
  const groupPriority = {
    HIGHLY_SUITABLE: 0,
    SUITABLE_WITH_CONDITIONS: 1,
    LESS_SUITABLE: 2,
    INSUFFICIENT_INFORMATION: 3,
    NOT_RECOMMENDED_CONSTRAINTS: 4,
  };

  return [...evaluations].sort((a, b) => {
    const gDiff = groupPriority[a.recommendationGroup] - groupPriority[b.recommendationGroup];
    if (gDiff !== 0) return gDiff;
    const scoreA = a.suitabilityScore ?? -1;
    const scoreB = b.suitabilityScore ?? -1;
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (b.dataCoveragePct !== a.dataCoveragePct) return b.dataCoveragePct - a.dataCoveragePct;
    return 0;
  });
}

function buildAlternativeRecommendations(selectedCropId, rankedEvaluations) {
  if (!selectedCropId) return null;
  const selected = rankedEvaluations.find((c) => c.cropId === selectedCropId);
  if (!selected) return null;

  const needsAlternatives =
    selected.recommendationGroup === 'NOT_RECOMMENDED_CONSTRAINTS' ||
    selected.recommendationGroup === 'LESS_SUITABLE';

  if (!needsAlternatives) {
    return {
      selectedCropId,
      selectedStatus: selected.recommendationGroup,
      needsAlternatives: false,
      alternatives: [],
    };
  }

  const better = rankedEvaluations
    .filter(
      (c) =>
        c.cropId !== selectedCropId &&
        (c.recommendationGroup === 'HIGHLY_SUITABLE' ||
          c.recommendationGroup === 'SUITABLE_WITH_CONDITIONS')
    )
    .slice(0, 3)
    .map((alt) => ({
      cropId: alt.cropId,
      englishName: alt.englishName,
      tamilName: alt.tamilName,
      recommendationGroup: alt.recommendationGroup,
      suitabilityScore: alt.suitabilityScore,
      dataCoveragePct: alt.dataCoveragePct,
      whyBetter: alt.reasons.slice(0, 3),
    }));

  return {
    selectedCropId,
    selectedStatus: selected.recommendationGroup,
    selectedLimitingFactors: selected.limitingFactors,
    needsAlternatives: true,
    alternatives: better,
  };
}

module.exports = {
  scoreAndClassifyCrop,
  rankEvaluations,
  buildAlternativeRecommendations,
};
