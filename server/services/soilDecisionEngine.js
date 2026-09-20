// server/services/soilDecisionEngine.js

/**
 * Adaptive Soil + Nutrient + Fertilizer Decision Engine
 * Normalizes inputs from Sensor, Soil Report, or Questionnaire and generates
 * crop-stage-aware agronomic guidance with safe hedged language.
 */

// Optimal soil parameter benchmarks for common crops
const CROP_BENCHMARKS = {
  default: { nMin: 30, nMax: 60, pMin: 15, pMax: 35, kMin: 120, kMax: 250, phMin: 6.0, phMax: 7.5 },
  rice: { nMin: 35, nMax: 70, pMin: 15, pMax: 30, kMin: 100, kMax: 200, phMin: 5.5, phMax: 7.0 },
  wheat: { nMin: 30, nMax: 60, pMin: 15, pMax: 35, kMin: 110, kMax: 220, phMin: 6.0, phMax: 7.5 },
  maize: { nMin: 40, nMax: 75, pMin: 20, pMax: 40, kMin: 130, kMax: 250, phMin: 5.8, phMax: 7.2 },
  tomato: { nMin: 35, nMax: 65, pMin: 25, pMax: 45, kMin: 150, kMax: 280, phMin: 6.0, phMax: 7.0 },
  potato: { nMin: 30, nMax: 60, pMin: 20, pMax: 40, kMin: 140, kMax: 260, phMin: 5.2, phMax: 6.5 },
  chilli: { nMin: 30, nMax: 55, pMin: 20, pMax: 40, kMin: 130, kMax: 240, phMin: 6.0, phMax: 7.0 },
  onion: { nMin: 25, nMax: 50, pMin: 20, pMax: 35, kMin: 120, kMax: 220, phMin: 6.0, phMax: 7.0 },
  brinjal: { nMin: 30, nMax: 60, pMin: 20, pMax: 40, kMin: 130, kMax: 250, phMin: 6.0, phMax: 7.0 },
  cotton: { nMin: 35, nMax: 70, pMin: 15, pMax: 35, kMin: 140, kMax: 270, phMin: 6.0, phMax: 8.0 },
  groundnut: { nMin: 20, nMax: 40, pMin: 20, pMax: 40, kMin: 100, kMax: 200, phMin: 6.0, phMax: 7.5 },
  banana: { nMin: 45, nMax: 85, pMin: 25, pMax: 50, kMin: 200, kMax: 350, phMin: 6.0, phMax: 7.5 }
};

function normalizeInputData(rawPayload) {
  const cropRaw = (rawPayload.crop || 'General Crop').trim();
  const cropKey = cropRaw.toLowerCase();
  const growthStage = (rawPayload.growthStage || 'Vegetative').trim();
  const source = rawPayload.source || 'questionnaire';

  // Soil parameters normalization (keep null if not present)
  const soilRaw = rawPayload.soil || {};
  const parseNum = (val) => (val !== null && val !== undefined && val !== '' && !isNaN(val)) ? Number(val) : null;

  const soil = {
    nitrogen: parseNum(soilRaw.nitrogen),
    phosphorus: parseNum(soilRaw.phosphorus),
    potassium: parseNum(soilRaw.potassium),
    ph: parseNum(soilRaw.ph),
    organicCarbon: parseNum(soilRaw.organicCarbon),
    moisture: parseNum(soilRaw.moisture)
  };

  // Fertilizer history normalization
  const fertHistRaw = rawPayload.fertilizerHistory || {};
  const fertilizerHistory = {
    type: (fertHistRaw.type || rawPayload.recentFertilizer || 'None').trim(),
    lastApplied: (fertHistRaw.lastApplied || rawPayload.lastAppliedTime || 'Don\'t know').trim()
  };

  // Symptoms normalization
  let symptoms = [];
  if (Array.isArray(rawPayload.symptoms)) {
    symptoms = rawPayload.symptoms;
  } else if (typeof rawPayload.symptoms === 'string' && rawPayload.symptoms.trim()) {
    symptoms = [rawPayload.symptoms.trim()];
  }

  // Questionnaire specific fields
  const questionnaireState = {
    soilCondition: rawPayload.soilCondition || null,
    recentIrrigation: rawPayload.recentIrrigation || null
  };

  // Lab Recommendations normalization (separated from measured values)
  const labRecRaw = rawPayload.labRecommendations || {};
  const labRecommendations = {
    limestone: labRecRaw.limestone || null,
    targetPh: labRecRaw.targetPh ? Number(labRecRaw.targetPh) : null,
    magnesium: labRecRaw.magnesium || null,
    cropContext: labRecRaw.cropContext || null,
    recommendationsText: labRecRaw.recommendationsText || null
  };

  const diseaseContext = rawPayload.diseaseContext || null;

  return {
    crop: cropRaw,
    cropKey,
    growthStage,
    source,
    soil,
    labRecommendations,
    fertilizerHistory,
    symptoms,
    questionnaireState,
    diseaseContext,
    timestamp: new Date()
  };
}

function evaluateSoilAssessment(rawPayload) {
  const data = normalizeInputData(rawPayload);
  const benchmark = CROP_BENCHMARKS[data.cropKey] || CROP_BENCHMARKS.default;

  let confidence = 'Limited';
  let sourceLabel = '📝 Farmer Questionnaire';
  if (data.source === 'sensor') {
    confidence = 'High';
    sourceLabel = '🌱 Live Sensor Data';
  } else if (data.source === 'manual') {
    confidence = 'High';
    sourceLabel = '✏️ Manual Entry';
  } else if (data.source === 'soil_report') {
    confidence = 'Medium';
    sourceLabel = '📄 Soil Report';
  }

  // 1. Soil Condition Evaluation
  let soilConditionParts = [];
  if (data.soil.ph !== null) {
    if (data.soil.ph < 6.0) {
      soilConditionParts.push(`Acidic soil (pH ${data.soil.ph}). May reduce phosphorus and micronutrient availability.`);
    } else if (data.soil.ph <= 7.5) {
      soilConditionParts.push(`Optimal pH range (pH ${data.soil.ph}). Favorable for root nutrient uptake.`);
    } else {
      soilConditionParts.push(`Alkaline soil (pH ${data.soil.ph}). Micronutrients like zinc and iron may become restricted.`);
    }
  } else {
    soilConditionParts.push('Soil pH level is unmeasured.');
  }

  if (data.soil.moisture !== null) {
    if (data.soil.moisture < 20) {
      soilConditionParts.push(`Soil moisture is low (${data.soil.moisture}%).`);
    } else if (data.soil.moisture <= 60) {
      soilConditionParts.push(`Soil moisture is adequate (${data.soil.moisture}%).`);
    } else {
      soilConditionParts.push(`Soil moisture is high (${data.soil.moisture}%).`);
    }
  } else if (data.questionnaireState.soilCondition) {
    soilConditionParts.push(`Reported soil state: ${data.questionnaireState.soilCondition}.`);
  } else {
    soilConditionParts.push('Soil moisture level is unmeasured.');
  }

  const soilCondition = soilConditionParts.join(' ');

  // 2. Possible Deficiencies & Reasons
  const possibleDeficiencies = [];
  const deficiencyReasons = [];
  let soilTestingRecommended = false;

  const hasMeasuredNPK = (data.soil.nitrogen !== null || data.soil.phosphorus !== null || data.soil.potassium !== null);

  if (hasMeasuredNPK) {
    // Measured evaluation - ONLY evaluate parameters that are NOT null
    if (data.soil.nitrogen !== null) {
      if (data.soil.nitrogen < benchmark.nMin) {
        possibleDeficiencies.push('Nitrogen Deficiency');
        deficiencyReasons.push(`Measured Nitrogen (${data.soil.nitrogen} mg/kg) is below the recommended benchmark (${benchmark.nMin} mg/kg) for ${data.crop}.`);
      } else if (data.soil.nitrogen > benchmark.nMax) {
        deficiencyReasons.push(`Measured Nitrogen (${data.soil.nitrogen} mg/kg) is high. Avoid additional nitrogen to prevent excessive vegetative growth.`);
      }
    } else {
      deficiencyReasons.push('Nitrogen status could not be determined because no measured N value was available.');
    }

    if (data.soil.phosphorus !== null) {
      if (data.soil.phosphorus < benchmark.pMin) {
        possibleDeficiencies.push('Phosphorus Deficiency');
        deficiencyReasons.push(`Measured Phosphorus (${data.soil.phosphorus} mg/kg) is below optimal level (${benchmark.pMin} mg/kg).`);
      }
    } else {
      deficiencyReasons.push('Phosphorus status could not be determined because no measured P value was available.');
    }

    if (data.soil.potassium !== null) {
      if (data.soil.potassium < benchmark.kMin) {
        possibleDeficiencies.push('Potassium Deficiency');
        deficiencyReasons.push(`Measured Potassium (${data.soil.potassium} mg/kg) is below optimal level (${benchmark.kMin} mg/kg).`);
      }
    } else {
      deficiencyReasons.push('Potassium status could not be determined because no measured K value was available.');
    }
  } else {
    // Questionnaire / Unmeasured Evaluation (Strict Hedged Language)
    soilTestingRecommended = true;
    deficiencyReasons.push('Nitrogen, phosphorus, potassium, and pH were not available from the current soil input.');

    const symptomsLower = data.symptoms.map(s => s.toLowerCase());

    if (symptomsLower.some(s => s.includes('yellowing'))) {
      possibleDeficiencies.push('Possible Nitrogen Deficiency');
      deficiencyReasons.push('Leaf yellowing and slow growth can be associated with nitrogen deficiency, but these symptoms can have multiple causes.');
    }
    if (symptomsLower.some(s => s.includes('purple') || s.includes('reddish'))) {
      possibleDeficiencies.push('Possible Phosphorus Deficiency');
      deficiencyReasons.push('Purple or purplish-red leaf discoloration during early growth can be associated with phosphorus stress.');
    }
    if (symptomsLower.some(s => s.includes('edges drying') || s.includes('scorch'))) {
      possibleDeficiencies.push('Possible Potassium Deficiency');
      deficiencyReasons.push('Browning or drying along leaf margins can be a sign of potassium stress.');
    }
    if (symptomsLower.some(s => s.includes('slow growth') || s.includes('small leaves') || s.includes('weak'))) {
      possibleDeficiencies.push('Possible General Nutrient Stress');
      deficiencyReasons.push('Stunted growth or small leaves may stem from general soil nutrient depletion or watering issues.');
    }
  }

  // 3. Fertilizer Guidance (Strictly matching ACTUAL deficiencies)
  let fertGuidanceParts = [];
  const stage = data.growthStage.toLowerCase();

  const defsLower = possibleDeficiencies.map(d => d.toLowerCase());
  const hasN = defsLower.some(d => d.includes('nitrogen'));
  const hasP = defsLower.some(d => d.includes('phosphorus'));
  const hasK = defsLower.some(d => d.includes('potassium'));

  if (!hasMeasuredNPK && possibleDeficiencies.length === 0) {
    fertGuidanceParts.push('Exact nutrient status cannot be determined from the available soil information. Consider confirming with a soil test before applying chemical fertilizer.');
  } else if (hasP && hasK && !hasN) {
    fertGuidanceParts.push(`Phosphorus and potassium require attention based on available soil data for ${data.crop} at the ${data.growthStage} stage.`);
    fertGuidanceParts.push('Apply phosphate (e.g. Single Super Phosphate) and potash (e.g. MOP) fertilizers or well-decomposed organic manure. Avoid unnecessary nitrogen application.');
  } else if (hasP && !hasK && !hasN) {
    fertGuidanceParts.push(`Phosphorus requires attention for ${data.crop} root development. Apply Single Super Phosphate (SSP) or organic bone meal/compost.`);
  } else if (hasK && !hasP && !hasN) {
    fertGuidanceParts.push(`Potassium requires attention for ${data.crop} fruit/grain quality. Apply Muriate of Potash (MOP) or wood ash/organic manure.`);
  } else if (hasN && !hasP && !hasK) {
    fertGuidanceParts.push(`Nitrogen availability requires attention for ${data.crop} foliage development at the ${data.growthStage} stage. Apply split doses of nitrogenous fertilizer or organic compost.`);
  } else if (hasN || hasP || hasK) {
    fertGuidanceParts.push(`Multiple nutrients (${possibleDeficiencies.join(', ')}) require attention for ${data.crop}. Follow balanced NPK supplementation according to soil test recommendations.`);
  } else {
    // If all measured values are optimal or unmeasured
    if (hasMeasuredNPK) {
      fertGuidanceParts.push(`Measured soil parameters are within optimal ranges for ${data.crop} at the ${data.growthStage} stage. Continue standard crop maintenance and avoid over-fertilization.`);
    } else {
      fertGuidanceParts.push(`Obtain soil nutrient information before making a fertilizer-specific decision. Consider a laboratory soil test.`);
    }
  }

  // Fertilizer History consideration
  if (data.fertilizerHistory.type && data.fertilizerHistory.type !== 'None' && data.fertilizerHistory.type !== 'Don\'t know') {
    if (data.fertilizerHistory.lastApplied.includes('1 week')) {
      fertGuidanceParts.push(`Note: Fertilizer (${data.fertilizerHistory.type}) was applied recently (<1 week ago). Allow time for plant uptake before re-applying.`);
    }
  }

  const fertilizerGuidance = fertGuidanceParts.join(' ');

  // 4. Organic Alternatives
  const organicAlternatives = [
    'Well-decomposed Farm Yard Manure (FYM) or Vermicompost (5-10 tonnes/ha equivalent).',
    'Bio-fertilizers such as Azotobacter / Azospirillum for Nitrogen fixing.',
    'Phosphate Solubilizing Bacteria (PSB) to improve phosphorus uptake.',
    'Neem cake application to enhance soil microbial health and protect roots.'
  ];

  // 5. Irrigation Guidance
  let irrigationGuidance = '';
  if (data.soil.moisture !== null) {
    if (data.soil.moisture < 25) {
      irrigationGuidance = `Soil moisture is low (${data.soil.moisture}%). Immediate irrigation is recommended to prevent water stress.`;
    } else if (data.soil.moisture > 65) {
      irrigationGuidance = `Soil moisture is high (${data.soil.moisture}%). Postpone irrigation and ensure field drainage.`;
    } else {
      irrigationGuidance = `Soil moisture (${data.soil.moisture}%) is in the optimal range. Continue regular crop watering schedule.`;
    }
  } else {
    if (data.questionnaireState.soilCondition === 'Very dry' || data.questionnaireState.recentIrrigation === 'No') {
      irrigationGuidance = 'Soil appears dry or has not received recent irrigation. Provide light to moderate irrigation.';
    } else if (data.questionnaireState.soilCondition === 'Very wet') {
      irrigationGuidance = 'Soil is reported as very wet. Allow field to drain naturally before watering.';
    } else {
      irrigationGuidance = 'Soil moisture was not available from the current assessment. Check soil moisture manually or connect the soil-moisture sensor for sensor-based irrigation guidance.';
    }
  }

  // 6. Warnings
  const warnings = [
    'Avoid over-application of synthetic fertilizers, which can cause root burn and soil degradation.',
    'Do not apply top-dress urea or dry fertilizers right before heavy rain to prevent leaching.'
  ];

  if (!hasMeasuredNPK) {
    warnings.unshift('Notice: Unmeasured input mode used. Consider verifying with a laboratory soil test before applying high doses of chemical fertilizers.');
  }

  // Check lab recommendations context matching
  let labRecNotice = null;
  if (data.labRecommendations && data.labRecommendations.cropContext) {
    const reportCrop = data.labRecommendations.cropContext.toLowerCase();
    const selCrop = data.crop.toLowerCase();
    if (!reportCrop.includes(selCrop) && !selCrop.includes(reportCrop)) {
      labRecNotice = `Your soil report contains lab recommendations specified for "${data.labRecommendations.cropContext}", which does not match your selected crop ("${data.crop}"). Please consult crop-specific guidelines before applying.`;
      warnings.push(labRecNotice);
    }
  }

  return {
    normalizedInput: data,
    confidence,
    sourceLabel,
    labRecommendations: data.labRecommendations,
    labRecNotice,
    recommendations: {
      soilCondition,
      possibleDeficiencies,
      deficiencyReasons,
      fertilizerGuidance,
      organicAlternatives,
      irrigationGuidance,
      warnings,
      soilTestingRecommended
    }
  };
}

module.exports = {
  evaluateSoilAssessment,
  normalizeInputData,
  CROP_BENCHMARKS
};
