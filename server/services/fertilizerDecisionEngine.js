// server/services/fertilizerDecisionEngine.js
const { validateNutrientInputs } = require('./nutrientValidationService');
const { validateSensorCalibration } = require('./sensorCalibrationService');
const { calculateSTCR } = require('./stcrEngine');
const { retrieveAgriculturalKnowledge } = require('./ragService');

// S1 separates educational content from quantitative STCR results.

const CROP_BENCHMARKS = {
  default: { nMin: 30, nMax: 60, pMin: 15, pMax: 35, kMin: 120, kMax: 250, phMin: 6.0, phMax: 7.5 },
  maize: { nMin: 40, nMax: 75, pMin: 20, pMax: 40, kMin: 130, kMax: 250, phMin: 5.8, phMax: 7.2 },
  tomato: { nMin: 35, nMax: 65, pMin: 25, pMax: 45, kMin: 150, kMax: 280, phMin: 6.0, phMax: 7.0 },
  rice: { nMin: 35, nMax: 70, pMin: 15, pMax: 30, kMin: 100, kMax: 200, phMin: 5.5, phMax: 7.0 },
  wheat: { nMin: 30, nMax: 60, pMin: 15, pMax: 35, kMin: 110, kMax: 220, phMin: 6.0, phMax: 7.5 }
};

function parseNum(val) {
  if (typeof val !== 'number' && (typeof val !== 'string' || !val.trim())) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizeFarmArea(farmAreaObj) {
  let value = null;
  let unit = 'acres';

  if (typeof farmAreaObj === 'object' && farmAreaObj !== null) {
    value = parseNum(farmAreaObj.value ?? farmAreaObj.area ?? farmAreaObj.farmArea);
    unit = farmAreaObj.unit || farmAreaObj.areaUnit || 'acres';
  } else if (farmAreaObj !== undefined && farmAreaObj !== null) {
    value = parseNum(farmAreaObj);
  }

  if (value === null) {
    return { valid: false, code: 'MISSING_FARM_AREA', message: 'Farm area is required to calculate the total fertilizer quantity for your field.' };
  }
  if (value <= 0) {
    return { valid: false, code: 'INVALID_FARM_AREA', message: 'Farm area must be greater than zero.' };
  }

  const normUnit = String(unit).toLowerCase().trim();
  let areaHa = value;
  if (normUnit === 'acres' || normUnit === 'acre') {
    areaHa = value * 0.404686;
  } else if (normUnit === 'cents' || normUnit === 'cent') {
    areaHa = value * 0.00404686;
  } else if (normUnit === 'hectares' || normUnit === 'hectare' || normUnit === 'ha') {
    areaHa = value;
  } else {
    return { valid: false, code: 'INVALID_FARM_AREA', message: 'Unsupported area unit.' };
  }

  return {
    valid: true,
    value,
    unit: normUnit,
    areaHa: Math.round(areaHa * 1000000) / 1000000
  };
}

function evaluateFertilizerRecommendation(payload = {}) {
  // 1. Validate Input Boundaries
  if (!payload || typeof payload !== 'object' || (payload.soil !== undefined && (!payload.soil || typeof payload.soil !== 'object')) ||
      ['preference','recommendationType','growthStage','language'].some(k => payload[k] != null && typeof payload[k] !== 'string')) {
    return { success: false, planAvailable: false, status: 'INVALID_INPUT', message: 'Check input fields.' };
  }
  const valResult = validateNutrientInputs(payload);
  if (!valResult.valid) {
    return {
      success: false, planAvailable: false,
      status: valResult.code,
      message: valResult.message
    };
  }

  // 1b. Validate Farm Area
  const farmAreaInput = payload.farmArea !== undefined ? payload.farmArea : (payload.area !== undefined ? payload.area : { value: payload.farmAreaValue, unit: payload.areaUnit });
  const farmAreaRes = normalizeFarmArea(typeof farmAreaInput === 'object' ? farmAreaInput : { value: farmAreaInput, unit: payload.areaUnit });
  if (!farmAreaRes.valid) {
    return {
      success: false, planAvailable: false,
      status: farmAreaRes.code,
      code: farmAreaRes.code,
      message: farmAreaRes.message
    };
  }


  const crop = (payload.crop || 'General Crop').trim();

  const growthStage = (payload.growthStage || 'Vegetative').trim();
  const preference = (payload.preference || payload.recommendationType || 'chemical').toLowerCase().trim();
  const soilSource = payload.soilSource || payload.source || 'unmeasured';
  const language = (payload.language || 'en').toLowerCase().trim();
  const isTa = language === 'ta';

  const rawSoil = payload.soil || {};
  const soil = {
    nitrogen: parseNum(rawSoil.nitrogen ?? payload.soilN),
    phosphorus: parseNum(rawSoil.phosphorus ?? payload.soilP),
    potassium: parseNum(rawSoil.potassium ?? payload.soilK),
    ph: parseNum(rawSoil.ph ?? payload.soilPH),
    moisture: parseNum(rawSoil.moisture ?? payload.soilMoisture),
    organicMatter: parseNum(rawSoil.organicMatter ?? payload.organicMatter)
  };

  const diseaseContext = payload.diseaseContext || payload.disease || null;

  // 2. Validate ESP32 Sensor Calibration Status (if sensor source)
  let calibrationStatus = { validated: false, status: 'NOT_APPLICABLE' };
  if (soilSource === 'sensor' || soilSource === 'REAL_ESP32') {
    calibrationStatus = validateSensorCalibration({
      source: soilSource,
      calibrated: payload.sensor?.calibrated ?? payload.calibrated ?? false,
      calibrationId: payload.sensor?.calibrationId ?? payload.calibrationId ?? null
    });
  }

  if (!['organic', 'chemical', 'integrated'].includes(preference)) {
    return { success: false, planAvailable: false, status: 'INVALID_INPUT', message: 'Unknown fertilizer pathway.' };
  }
  const stcrResult = preference === 'organic' ? null : calculateSTCR({
    ...payload, crop, soilSource,
    soilN: rawSoil.nitrogen ?? payload.soilN,
    soilP: rawSoil.phosphorus ?? payload.soilP,
    soilK: rawSoil.potassium ?? payload.soilK
  });

  // 4. RAG Retrieval for Supporting Knowledge
  const disNameFromContext = diseaseContext?.name || diseaseContext?.disease || diseaseContext?.diseaseName || null;
  const ragResult = retrieveAgriculturalKnowledge({
    crop,
    growthStage,
    pathway: preference,
    disease: disNameFromContext,
    queryText: `${crop} ${growthStage} ${preference} nutrient management`
  });

  // Construct Pathway Specific Header
  let approach = 'nammalvar_natural_farming';
  let pathwayTitle = isTa ? '🌿 நம்மாழ்வார் இயற்கை வேளாண்மை அணுகுமுறை' : '🌿 Nammalvar Natural Farming Approach';
  let pathwaySub = isTa ? 'மண் உயிரோட்டம் மற்றும் இயற்கை ஊட்டச்சத்து மேலாண்மை' : 'Soil-building & biological practices';

  if (preference === 'chemical') {
    approach = 'soil_test_chemical';
    pathwayTitle = isTa ? '🧪 இரசாயன உர மேலாண்மை (STCR/IPNS)' : '🧪 Soil-Test-Based Chemical Fertilizer (STCR/IPNS)';
    pathwaySub = isTa ? 'மண் பரிசோதனை சார்ந்த ஊட்டச்சத்து கணிப்பு' : 'Soil-test-based STCR target yield recommendation';
  } else if (preference === 'integrated') {
    approach = 'balanced_integrated';
    pathwayTitle = isTa ? '♻️ ஒருங்கிணைந்த ஊட்டச்சத்து மேலாண்மை' : '♻️ Integrated Organic + Chemical Management';
    pathwaySub = isTa ? 'இயற்கை மற்றும் இரசாயன உரங்களின் சமச்சீர் பயன்பாடு' : 'Balanced organic + chemical nutrient management';
  }

  // Disease Isolation Context Notice
  let diseaseNotice = null;
  if (diseaseContext && disNameFromContext) {
    const disName = disNameFromContext;
    const rawConf = diseaseContext.confidence || 0;
    const confLabel = rawConf <= 1 ? `${Math.round(rawConf * 100)}%` : `${Math.round(rawConf)}%`;
    diseaseNotice = isTa
      ? `பயிர் இலை ஸ்கேன் மூலமாக '${disName}' (${confLabel} நம்பிக்கை) கண்டறியப்பட்டுள்ளது. நோய் அறிகுறிகளை வைத்து மட்டும் உர அளவை தீர்மானிக்க வேண்டாம். மண் NPK அளவுகள் மற்றும் பயிர் வளர்ச்சியை கருத்தில் கொள்ளவும்.`
      : `Disease Identified: ${disName} (${confLabel} confidence). Notice: Disease diagnosis and nutrient recommendation are separate decisions. Avoid deciding fertilizer application from leaf symptoms alone.`;
  }

  const available = stcrResult?.planAvailable === true;
  const status = stcrResult?.status ?? 'GENERAL_GUIDANCE_ONLY';
  return {
    success: available || preference === 'organic',
    educationalNote: preference === 'organic' ? (isTa
      ? 'தொழு உரம் மற்றும் தழைக்கூளம் குறித்த பொதுத் தகவல் மட்டும். உர அளவுக்கு உள்ளூர் வேளாண் அலுவலரை அணுகவும்.'
      : 'Composting and mulching are general soil-care topics. Consult a local agricultural officer for field-specific amounts.') : null,
    planAvailable: available,
    status, code: status, message: stcrResult?.message ?? null,
    recommendationType: preference,
    approach,
    pathwayTitle,
    pathwaySub,
    crop,
    growthStage,
    fieldId: payload.fieldId || 'field_01',
    farmArea: {
      value: farmAreaRes.value,
      unit: farmAreaRes.unit,
      areaHa: farmAreaRes.areaHa
    },
    soilSource, soilSnapshot: soil, calibrationStatus,
    yieldTarget: payload.yieldTarget ?? payload.targetYield ?? null,
    targetYieldUnit: payload.targetYieldUnit ?? null,
    productionSystem: payload.productionSystem ?? payload.irrigation ?? null,
    soilSeries: payload.soilSeries ?? payload.soilType ?? null,
    stcrResult,
    nutrientRequirement: available ? stcrResult.nutrientRequirement : null,
    fertilizerProducts: [], fertilizerRecommendation: null, nutrientBalance: null,
    totalEstimatedCostInr: null, expectedTargetProductionQuintals: null,
    explainability: available ? stcrResult : null,
    diseaseSnapshot: diseaseContext && disNameFromContext ? {
      name: disNameFromContext,
      confidenceLabel: diseaseContext.confidence ? (diseaseContext.confidence <= 1 ? `${Math.round(diseaseContext.confidence * 100)}%` : `${Math.round(diseaseContext.confidence)}%`) : 'Unspecified',
      notice: diseaseNotice
    } : null,
    // Retrieved text can contain unrelated dosages. Expose reading references only.
    ragDocuments: preference === 'organic' ? ragResult.documents
      .filter(doc => doc.pathway === 'organic' && doc.sourceURL)
      .map(({ id, title, ta_title, sourceName, sourceURL }) => ({ id, title, ta_title, sourceName, sourceURL })) : [],
    sources: stcrResult?.sourceReferences ?? (preference === 'organic' ? ragResult.sources : [])
  };
}

module.exports = {
  evaluateFertilizerRecommendation,
  normalizeFarmArea,
  CROP_BENCHMARKS
};
