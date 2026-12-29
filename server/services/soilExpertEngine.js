const { getKnowledgeBase, getSourceById } = require('./agriculturalKnowledgeService');

const SHC_PARAM_KEYS = ['ph', 'ec', 'oc', 'n', 'p', 'k', 's', 'zn', 'b', 'fe', 'mn', 'cu'];

function toOptionalNumber(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : NaN;
}

function normalizeUnit(unit, paramKey) {
  const raw = String(unit || '').trim();
  if (!raw) {
    if (paramKey === 'ph') return 'pH';
    if (paramKey === 'ec') return 'dS/m';
    if (paramKey === 'oc') return '%';
    if (['n', 'p', 'k'].includes(paramKey)) return 'kg/ha';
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

/**
 * Extracts normalized 12-parameter map from flat or SoilTestRecord-shaped input.
 * Never replaces missing values with 0.
 */
function extractSoilParameters(input = {}) {
  const micro = input.micronutrients || {};
  const ecUnit = normalizeUnit(input.ecUnit, 'ec');
  const npkUnit = normalizeUnit(input.npkUnit, 'n');

  return {
    ph: { value: toOptionalNumber(input.ph), unit: 'pH' },
    ec: { value: toOptionalNumber(input.ec), unit: ecUnit },
    oc: { value: toOptionalNumber(input.oc !== undefined ? input.oc : input.organicCarbon), unit: '%' },
    n: { value: toOptionalNumber(input.n !== undefined ? input.n : input.nitrogenKgHa), unit: npkUnit },
    p: { value: toOptionalNumber(input.p !== undefined ? input.p : input.phosphorusKgHa), unit: npkUnit },
    k: { value: toOptionalNumber(input.k !== undefined ? input.k : input.potassiumKgHa), unit: npkUnit },
    s: { value: toOptionalNumber(input.s !== undefined ? input.s : micro.sulphurPpm), unit: 'ppm' },
    zn: { value: toOptionalNumber(input.zn !== undefined ? input.zn : micro.zincPpm), unit: 'ppm' },
    b: { value: toOptionalNumber(input.b !== undefined ? input.b : micro.boronPpm), unit: 'ppm' },
    fe: { value: toOptionalNumber(input.fe !== undefined ? input.fe : micro.ironPpm), unit: 'ppm' },
    mn: { value: toOptionalNumber(input.mn !== undefined ? input.mn : micro.manganesePpm), unit: 'ppm' },
    cu: { value: toOptionalNumber(input.cu !== undefined ? input.cu : micro.copperPpm), unit: 'ppm' },
  };
}

function validateSoilInput(input = {}) {
  const kb = getKnowledgeBase();
  const paramMetaMap = Object.fromEntries((kb.parameters.parameters || []).map((p) => [p.key, p]));
  const extracted = extractSoilParameters(input);
  const errors = [];
  const plausibilityWarnings = [];

  for (const key of SHC_PARAM_KEYS) {
    const meta = paramMetaMap[key];
    const { value, unit } = extracted[key];
    if (value === null) continue;

    if (Number.isNaN(value)) {
      errors.push({
        field: key,
        messageEn: `${meta ? meta.nameEn : key} must be a valid number.`,
        messageTa: `${meta ? meta.nameTa : key} சரியான எண்ணாக இருக்க வேண்டும்.`,
      });
      continue;
    }

    if (meta && (value < meta.minValid || value > meta.maxValid)) {
      errors.push({
        field: key,
        messageEn: `${meta.nameEn} must be between ${meta.minValid} and ${meta.maxValid} ${meta.canonicalUnit}.`,
        messageTa: `${meta.nameTa} மதிப்பு ${meta.minValid} முதல் ${meta.maxValid} ${meta.canonicalUnit}க்குள் இருக்க வேண்டும்.`,
      });
      continue;
    }

    if (meta && !meta.acceptedUnits.includes(unit)) {
      errors.push({
        field: key,
        messageEn: `Unsupported unit "${unit}" for ${meta.nameEn}. Accepted: ${meta.acceptedUnits.join(', ')}.`,
        messageTa: `${meta.nameTa} அலகான "${unit}" ஏற்கப்படவில்லை.`,
      });
    }

    if (meta && (value < meta.plausibleMin || value > meta.plausibleMax)) {
      plausibilityWarnings.push({
        field: key,
        value,
        unit,
        messageEn: `${meta.nameEn} (${value} ${unit}) is outside typical agricultural field range (${meta.plausibleMin}–${meta.plausibleMax}). Please verify your lab report.`,
        messageTa: `${meta.nameTa} (${value} ${unit}) வழக்கமான வயல் வரம்பிற்கு (${meta.plausibleMin}–${meta.plausibleMax}) வெளியே உள்ளது. ஆய்வக அறிக்கையைச் சரிபார்க்கவும்.`,
      });
    }
  }

  const depth = toOptionalNumber(input.sampleDepthCm);
  if (depth !== null && (Number.isNaN(depth) || depth < 0 || depth > 300)) {
    errors.push({
      field: 'sampleDepthCm',
      messageEn: 'Sampling depth must be between 0 and 300 cm.',
      messageTa: 'மண் மாதிரி ஆழம் 0 முதல் 300 செ.மீ வரை இருக்க வேண்டும்.',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    plausibilityWarnings,
    extracted,
  };
}

function matchBand(value, bands) {
  for (const b of bands || []) {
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

function normalizeLabLabel(label) {
  if (!label) return null;
  const s = String(label).trim().toLowerCase();
  if (['low', 'deficient', 'குறைவு'].includes(s)) return 'low';
  if (['medium', 'moderate', 'normal', 'நடுத்தரம்'].includes(s)) return 'medium';
  if (['high', 'sufficient', 'அதிகம்'].includes(s)) return 'high';
  return s;
}

/**
 * Deterministic Engine A evaluation.
 * Never fabricates scores, never silently repairs ambiguous rules, never discards lab ratings.
 */
function evaluateSoilTest(input = {}, options = {}) {
  const kb = getKnowledgeBase();
  const mode = options.mode || (input.mode === 'no_soil_test' ? 'no_soil_test' : 'soil_test');
  const validation = validateSoilInput(input);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      plausibilityWarnings: validation.plausibilityWarnings,
    };
  }

  const paramMetaMap = Object.fromEntries((kb.parameters.parameters || []).map((p) => [p.key, p]));
  const ruleByParam = Object.fromEntries((kb.ratingRules.rules || []).map((r) => [r.parameter, r]));
  const labInterpretations = input.labInterpretation || {};

  const parameterEvaluations = [];
  const activeConditions = [];
  const pendingReviewNotices = [];
  const discrepancies = [];
  let providedCount = 0;
  let evaluatedCount = 0;

  if (mode === 'no_soil_test') {
    activeConditions.push('mode:no_soil_test');
  } else {
    for (const key of SHC_PARAM_KEYS) {
      const meta = paramMetaMap[key];
      const { value, unit } = validation.extracted[key];
      const rule = ruleByParam[key];
      const labRatingRaw = labInterpretations[key] ? String(labInterpretations[key]).trim() : null;

      if (value === null) {
        parameterEvaluations.push({
          parameter: key,
          nameEn: meta?.nameEn || key,
          nameTa: meta?.nameTa || key,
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

      if (!rule) {
        parameterEvaluations.push({
          parameter: key,
          nameEn: meta?.nameEn || key,
          nameTa: meta?.nameTa || key,
          value,
          unit,
          rating: null,
          ratingStatus: 'no_rule',
          labelEn: 'Recorded (No Rule)',
          labelTa: 'பதிவு செய்யப்பட்டது',
          labRating: labRatingRaw,
          discrepancyWithLab: false,
          ruleId: null,
          sourceId: null,
        });
        continue;
      }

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
          nameEn: meta?.nameEn || key,
          nameTa: meta?.nameTa || key,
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
          nameEn: meta?.nameEn || key,
          nameTa: meta?.nameTa || key,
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
          noteEn: `Threshold is defined in ${rule.unit}; value entered in ${unit} is preserved without assumed bulk-density conversion.`,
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
            messageEn: `${meta?.nameEn || key}: Lab card states "${labRatingRaw}", whereas ${rule.sourceId} standard band indicates "${band.labelEn}". Both are preserved.`,
            messageTa: `${meta?.nameTa || key}: ஆய்வக அட்டை "${labRatingRaw}" எனக் குறிப்பிடுகிறது; நிலையான விதி "${band.labelTa}" எனக் காட்டுகிறது. இரண்டும் பாதுகாக்கப்பட்டுள்ளன.`,
          });
        }
      }

      const src = getSourceById(rule.sourceId);
      parameterEvaluations.push({
        parameter: key,
        nameEn: meta?.nameEn || key,
        nameTa: meta?.nameTa || key,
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
        sourceName: src?.shortName || rule.sourceId,
      });
    }
  }

  const completenessStatus =
    mode === 'no_soil_test' || providedCount === 0
      ? 'no_test'
      : providedCount === SHC_PARAM_KEYS.length
      ? 'complete'
      : 'partial';

  return {
    valid: true,
    mode,
    ruleBundleVersion: kb.ratingRules.version,
    completenessStatus,
    providedParameterCount: providedCount,
    totalStandardParameters: SHC_PARAM_KEYS.length,
    evaluatedCount,
    parameterEvaluations,
    activeConditions,
    pendingReviewNotices,
    discrepancies,
    plausibilityWarnings: validation.plausibilityWarnings,
    labFertilizerPrescription: input.labFertilizerPrescription
      ? String(input.labFertilizerPrescription).trim()
      : null,
  };
}

/**
 * Historical comparison guard: only compare when plot, depth, units, and lab method match.
 */
function compareSoilTests(previousTest, currentTest) {
  if (!previousTest || !currentTest) {
    return {
      comparable: false,
      mismatchReasonsEn: ['Two soil tests are required for historical comparison.'],
      mismatchReasonsTa: ['வரலாற்று ஒப்பீட்டிற்கு இரண்டு மண் பரிசோதனைகள் தேவை.'],
      deltas: [],
    };
  }

  const reasonsEn = [];
  const reasonsTa = [];

  const prevPlot = String(previousTest.plotId || previousTest.sampleLocation || '').trim().toLowerCase();
  const currPlot = String(currentTest.plotId || currentTest.sampleLocation || '').trim().toLowerCase();
  if (prevPlot !== currPlot) {
    reasonsEn.push('Plot or sample location does not match between the two tests.');
    reasonsTa.push('இரு பரிசோதனைகளுக்கும் வயல் அல்லது மாதிரி எடுத்த இடம் பொருந்தவில்லை.');
  }

  if (
    previousTest.sampleDepthCm != null &&
    currentTest.sampleDepthCm != null &&
    Number(previousTest.sampleDepthCm) !== Number(currentTest.sampleDepthCm)
  ) {
    reasonsEn.push(`Sampling depth differs (${previousTest.sampleDepthCm} cm vs ${currentTest.sampleDepthCm} cm).`);
    reasonsTa.push(`மண் மாதிரி ஆழம் வேறுபடுகிறது (${previousTest.sampleDepthCm} செ.மீ vs ${currentTest.sampleDepthCm} செ.மீ).`);
  }

  if (normalizeUnit(previousTest.npkUnit, 'n') !== normalizeUnit(currentTest.npkUnit, 'n')) {
    reasonsEn.push('NPK measurement units differ between tests.');
    reasonsTa.push('NPK அளவீட்டு அலகுகள் வேறுபடுகின்றன.');
  }

  if (
    previousTest.measurementMethod &&
    currentTest.measurementMethod &&
    previousTest.measurementMethod !== currentTest.measurementMethod
  ) {
    reasonsEn.push('Laboratory measurement methods differ between tests.');
    reasonsTa.push('ஆய்வக பரிசோதனை முறைகள் வேறுபடுகின்றன.');
  }

  if (reasonsEn.length > 0) {
    return {
      comparable: false,
      mismatchReasonsEn: reasonsEn,
      mismatchReasonsTa: reasonsTa,
      deltas: [],
    };
  }

  const prevParams = extractSoilParameters(previousTest);
  const currParams = extractSoilParameters(currentTest);
  const deltas = [];

  for (const key of SHC_PARAM_KEYS) {
    const a = prevParams[key].value;
    const b = currParams[key].value;
    if (a !== null && b !== null) {
      deltas.push({
        parameter: key,
        previousValue: a,
        currentValue: b,
        delta: Number((b - a).toFixed(3)),
        unit: currParams[key].unit,
      });
    }
  }

  return {
    comparable: true,
    mismatchReasonsEn: [],
    mismatchReasonsTa: [],
    deltas,
  };
}

module.exports = {
  SHC_PARAM_KEYS,
  extractSoilParameters,
  validateSoilInput,
  evaluateSoilTest,
  compareSoilTests,
};

