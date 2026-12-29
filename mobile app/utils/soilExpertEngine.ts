import {
  FERTILIZER_GUIDANCE_MAPPINGS,
  SOIL_ADVISORIES,
  SOIL_PARAMETERS,
  SOIL_RATING_RULES,
  SOIL_RULE_BUNDLE_VERSION,
  SOIL_SOURCES,
  STCR_STATUS_DEFAULT,
  type SoilRuleBand,
} from '../data/soilHealthKnowledge';
import type {
  SoilEvaluationResult,
  SoilParameterEvaluation,
  SoilParameterKey,
  SoilRecommendationsResult,
  SoilTestInput,
} from '../types/soilHealth';

const SHC_PARAM_KEYS: SoilParameterKey[] = ['ph', 'ec', 'oc', 'n', 'p', 'k', 's', 'zn', 'b', 'fe', 'mn', 'cu'];

function toOptionalNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : NaN;
}

function normalizeUnit(unit: string | undefined, paramKey: SoilParameterKey): string {
  const raw = String(unit || '').trim();
  if (!raw) {
    if (paramKey === 'ph') return 'pH';
    if (paramKey === 'ec') return 'dS/m';
    if (paramKey === 'oc') return '%';
    if (paramKey === 'n' || paramKey === 'p' || paramKey === 'k') return 'kg/ha';
    return 'ppm';
  }
  const lower = raw.toLowerCase();
  if (lower === 'ms/cm' || lower === 'ds/m') return 'dS/m';
  if (lower === 'mg/kg' || lower === 'ppm') return 'ppm';
  if (lower === 'kg/ha') return 'kg/ha';
  if (lower === '%' || lower === 'percent') return '%';
  if (lower === 'ph') return 'pH';
  return raw;
}

function matchBand(value: number, bands: SoilRuleBand[]): SoilRuleBand | null {
  for (const b of bands) {
    const minOk =
      (b.minInclusive === undefined || value >= b.minInclusive) &&
      (b.minExclusive === undefined || value > b.minExclusive);
    const maxOk =
      (b.maxInclusive === undefined || value <= b.maxInclusive) &&
      (b.maxExclusive === undefined || value < b.maxExclusive);
    if (minOk && maxOk) return b;
  }
  return null;
}

function normalizeLabLabel(label: string | null): string | null {
  if (!label) return null;
  const s = label.trim().toLowerCase();
  if (s === 'low' || s === 'deficient' || s === 'குறைவு') return 'low';
  if (s === 'medium' || s === 'moderate' || s === 'normal' || s === 'நடுத்தரம்') return 'medium';
  if (s === 'high' || s === 'sufficient' || s === 'அதிகம்') return 'high';
  return s;
}

export function evaluateSoilTestOffline(input: SoilTestInput): {
  evaluation: SoilEvaluationResult;
  recommendations: SoilRecommendationsResult;
} {
  const mode = input.mode === 'no_soil_test' ? 'no_soil_test' : 'soil_test';
  const paramMetaMap = Object.fromEntries(SOIL_PARAMETERS.map((p) => [p.key, p]));
  const ruleByParam = Object.fromEntries(SOIL_RATING_RULES.map((r) => [r.parameter, r]));
  const sourceById = Object.fromEntries(SOIL_SOURCES.map((s) => [s.id, s]));

  const ecUnit = normalizeUnit(input.ecUnit, 'ec');
  const npkUnit = normalizeUnit(input.npkUnit, 'n');

  const extracted: Record<SoilParameterKey, { value: number | null; unit: string }> = {
    ph: { value: toOptionalNumber(input.ph), unit: 'pH' },
    ec: { value: toOptionalNumber(input.ec), unit: ecUnit },
    oc: { value: toOptionalNumber(input.oc), unit: '%' },
    n: { value: toOptionalNumber(input.n), unit: npkUnit },
    p: { value: toOptionalNumber(input.p), unit: npkUnit },
    k: { value: toOptionalNumber(input.k), unit: npkUnit },
    s: { value: toOptionalNumber(input.s), unit: 'ppm' },
    zn: { value: toOptionalNumber(input.zn), unit: 'ppm' },
    b: { value: toOptionalNumber(input.b), unit: 'ppm' },
    fe: { value: toOptionalNumber(input.fe), unit: 'ppm' },
    mn: { value: toOptionalNumber(input.mn), unit: 'ppm' },
    cu: { value: toOptionalNumber(input.cu), unit: 'ppm' },
  };

  const errors: Array<{ field: string; messageEn: string; messageTa: string }> = [];
  const plausibilityWarnings: SoilEvaluationResult['plausibilityWarnings'] = [];

  for (const key of SHC_PARAM_KEYS) {
    const meta = paramMetaMap[key];
    const { value, unit } = extracted[key];
    if (value === null) continue;
    if (Number.isNaN(value)) {
      errors.push({
        field: key,
        messageEn: `${meta.nameEn} must be a valid number.`,
        messageTa: `${meta.nameTa} சரியான எண்ணாக இருக்க வேண்டும்.`,
      });
      continue;
    }
    if (value < meta.minValid || value > meta.maxValid) {
      errors.push({
        field: key,
        messageEn: `${meta.nameEn} must be between ${meta.minValid} and ${meta.maxValid} ${meta.canonicalUnit}.`,
        messageTa: `${meta.nameTa} மதிப்பு ${meta.minValid} முதல் ${meta.maxValid} ${meta.canonicalUnit}க்குள் இருக்க வேண்டும்.`,
      });
      continue;
    }
    if (value < meta.plausibleMin || value > meta.plausibleMax) {
      plausibilityWarnings.push({
        field: key,
        value,
        unit,
        messageEn: `${meta.nameEn} (${value} ${unit}) is outside typical field range (${meta.plausibleMin}–${meta.plausibleMax}).`,
        messageTa: `${meta.nameTa} (${value} ${unit}) வழக்கமான வயல் வரம்பிற்கு (${meta.plausibleMin}–${meta.plausibleMax}) வெளியே உள்ளது.`,
      });
    }
  }

  if (errors.length > 0) {
    return {
      evaluation: {
        valid: false,
        mode,
        ruleBundleVersion: SOIL_RULE_BUNDLE_VERSION,
        completenessStatus: 'no_test',
        providedParameterCount: 0,
        totalStandardParameters: SHC_PARAM_KEYS.length,
        evaluatedCount: 0,
        parameterEvaluations: [],
        activeConditions: [],
        pendingReviewNotices: [],
        discrepancies: [],
        plausibilityWarnings,
        labFertilizerPrescription: input.labFertilizerPrescription?.trim() || null,
        errors,
      },
      recommendations: {
        advisories: [],
        organicCandidateIds: [],
        chemicalCandidateIds: [],
        fertilizerNotes: [],
        excludedCandidates: [],
        stcrStatus: { ...STCR_STATUS_DEFAULT, preservedLabPrescription: null },
        retrieval: { used: false, mode: 'offline_deterministic', matches: [] },
        citations: [],
      },
    };
  }

  const parameterEvaluations: SoilParameterEvaluation[] = [];
  const activeConditions: string[] = [];
  const pendingReviewNotices: SoilEvaluationResult['pendingReviewNotices'] = [];
  const discrepancies: SoilEvaluationResult['discrepancies'] = [];
  let providedCount = 0;
  let evaluatedCount = 0;

  if (mode === 'no_soil_test') {
    activeConditions.push('mode:no_soil_test');
  } else {
    for (const key of SHC_PARAM_KEYS) {
      const meta = paramMetaMap[key];
      const { value, unit } = extracted[key];
      const rule = ruleByParam[key];
      const labRatingRaw = input.labInterpretation?.[key]?.trim() || null;

      if (value === null) {
        parameterEvaluations.push({
          parameter: key,
          nameEn: meta.nameEn,
          nameTa: meta.nameTa,
          value: null,
          unit,
          rating: null,
          ratingStatus: 'missing',
          labelEn: 'Not Tested',
          labelTa: 'பரிசோதிக்கப்படவில்லை',
          labRating: labRatingRaw,
          discrepancyWithLab: false,
          ruleId: rule?.ruleId || null,
          sourceId: rule?.sourceId || null,
        });
        continue;
      }

      providedCount += 1;

      if (!rule.enabled || rule.reviewStatus !== 'approved') {
        pendingReviewNotices.push({
          parameter: key,
          ruleId: rule.ruleId,
          reviewStatus: rule.reviewStatus,
          reasonEn: rule.ambiguityReasonEn || 'Rule pending agronomist review.',
          reasonTa: rule.ambiguityReasonTa || 'விதி வேளாண் வல்லுநர் ஆய்வில் உள்ளது.',
        });
        parameterEvaluations.push({
          parameter: key,
          nameEn: meta.nameEn,
          nameTa: meta.nameTa,
          value,
          unit,
          rating: null,
          ratingStatus: 'unverified_rule_pending_review',
          labelEn: labRatingRaw ? `Lab: ${labRatingRaw}` : 'Pending Rule Review',
          labelTa: labRatingRaw ? `ஆய்வகம்: ${labRatingRaw}` : 'விதி ஆய்வு நிலுவையில்',
          labRating: labRatingRaw,
          discrepancyWithLab: false,
          ruleId: rule.ruleId,
          sourceId: rule.sourceId,
          noteEn: rule.ambiguityReasonEn,
          noteTa: rule.ambiguityReasonTa,
        });
        continue;
      }

      if (rule.unit !== unit) {
        parameterEvaluations.push({
          parameter: key,
          nameEn: meta.nameEn,
          nameTa: meta.nameTa,
          value,
          unit,
          rating: null,
          ratingStatus: 'unit_mismatch_not_evaluated',
          labelEn: `Recorded (${unit})`,
          labelTa: `பதிவு (${unit})`,
          labRating: labRatingRaw,
          discrepancyWithLab: false,
          ruleId: rule.ruleId,
          sourceId: rule.sourceId,
          noteEn: `Threshold is defined in ${rule.unit}; ${unit} value preserved without assumed conversion.`,
          noteTa: `அளவுகோல் ${rule.unit}-ல் உள்ளது; ${unit} மதிப்பு மாற்றமின்றி பாதுகாக்கப்பட்டது.`,
        });
        continue;
      }

      const band = matchBand(value, rule.bands);
      if (band) {
        evaluatedCount += 1;
        activeConditions.push(`${key}:${band.rating}`);
      }

      let discrepancyWithLab = false;
      if (band && labRatingRaw) {
        const normLab = normalizeLabLabel(labRatingRaw);
        const normEngine = band.rating === 'deficient' ? 'low' : band.rating === 'sufficient' ? 'high' : band.rating;
        if (normLab && normLab !== normEngine) {
          discrepancyWithLab = true;
          discrepancies.push({
            parameter: key,
            labRating: labRatingRaw,
            engineRating: band.labelEn,
            messageEn: `${meta.nameEn}: Lab states "${labRatingRaw}", standard band indicates "${band.labelEn}". Both preserved.`,
            messageTa: `${meta.nameTa}: ஆய்வகம் "${labRatingRaw}", நிலையான விதி "${band.labelTa}". இரண்டும் பாதுகாக்கப்பட்டன.`,
          });
        }
      }

      parameterEvaluations.push({
        parameter: key,
        nameEn: meta.nameEn,
        nameTa: meta.nameTa,
        value,
        unit,
        rating: band ? band.rating : null,
        ratingStatus: band ? 'evaluated' : 'out_of_band',
        labelEn: band ? band.labelEn : 'Recorded',
        labelTa: band ? band.labelTa : 'பதிவு',
        labRating: labRatingRaw,
        discrepancyWithLab,
        ruleId: rule.ruleId,
        sourceId: rule.sourceId,
        sourceName: sourceById[rule.sourceId]?.shortName || rule.sourceId,
      });
    }
  }

  const activeSet = new Set(activeConditions);
  const advisories = SOIL_ADVISORIES.filter((a) => activeSet.has(a.triggerCondition)).map((a) => ({
    ...a,
    sourceName: sourceById[a.sourceId]?.shortName || a.sourceId,
    sourceUrl: sourceById[a.sourceId]?.url || null,
  }));

  const organicIds = new Set<string>();
  const chemicalIds = new Set<string>();
  const fertilizerNotes: SoilRecommendationsResult['fertilizerNotes'] = [];
  const excludedCandidates: SoilRecommendationsResult['excludedCandidates'] = [];

  for (const mapping of FERTILIZER_GUIDANCE_MAPPINGS) {
    if (!activeSet.has(mapping.condition)) continue;
    const blockedBy = mapping.excludeWhen.filter((c) => activeSet.has(c));
    if (blockedBy.length > 0) {
      excludedCandidates.push({
        condition: mapping.condition,
        blockedBy,
        chemicalCandidateIds: mapping.chemicalCandidateIds,
        reasonEn: 'Excluded due to high soil salinity (EC > 2.0 dS/m) to avoid salt stress.',
        reasonTa: 'மண் உப்புத் தன்மை (EC > 2.0 dS/m) அதிகமாக உள்ளதால் உப்பு அழுத்தத்தைத் தவிர்க்க நீக்கப்பட்டது.',
      });
      mapping.organicCandidateIds.forEach((id) => organicIds.add(id));
      continue;
    }
    mapping.organicCandidateIds.forEach((id) => organicIds.add(id));
    mapping.chemicalCandidateIds.forEach((id) => chemicalIds.add(id));
    fertilizerNotes.push({
      condition: mapping.condition,
      guidanceEn: mapping.guidanceEn,
      guidanceTa: mapping.guidanceTa,
    });
  }

  const usedSourceIds = new Set([
    ...advisories.map((a) => a.sourceId),
    ...parameterEvaluations.map((p) => p.sourceId).filter((x): x is string => Boolean(x)),
  ]);
  const citations = Array.from(usedSourceIds)
    .map((id) => sourceById[id])
    .filter(Boolean);

  const labRx = input.labFertilizerPrescription?.trim() || null;

  return {
    evaluation: {
      valid: true,
      mode,
      ruleBundleVersion: SOIL_RULE_BUNDLE_VERSION,
      completenessStatus:
        mode === 'no_soil_test' || providedCount === 0
          ? 'no_test'
          : providedCount === SHC_PARAM_KEYS.length
          ? 'complete'
          : 'partial',
      providedParameterCount: providedCount,
      totalStandardParameters: SHC_PARAM_KEYS.length,
      evaluatedCount,
      parameterEvaluations,
      activeConditions,
      pendingReviewNotices,
      discrepancies,
      plausibilityWarnings,
      labFertilizerPrescription: labRx,
    },
    recommendations: {
      advisories,
      organicCandidateIds: Array.from(organicIds),
      chemicalCandidateIds: Array.from(chemicalIds),
      fertilizerNotes,
      excludedCandidates,
      stcrStatus: {
        ...STCR_STATUS_DEFAULT,
        preservedLabPrescription: labRx,
      },
      retrieval: { used: false, mode: 'offline_deterministic', matches: [] },
      citations,
    },
  };
}

