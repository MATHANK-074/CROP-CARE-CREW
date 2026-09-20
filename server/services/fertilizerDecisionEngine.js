// server/services/fertilizerDecisionEngine.js
const { validateNutrientInputs } = require('./nutrientValidationService');
const { validateSensorCalibration } = require('./sensorCalibrationService');
const { calculateSTCR } = require('./stcrEngine');
const { calculateFertilizerCombination } = require('./fertilizerCalculator');
const { retrieveAgriculturalKnowledge } = require('./ragService');

/**
 * KrishiCare 360 — Production-Grade Nutrient & Fertilizer Advisory Engine
 * Combines:
 * - REAL ESP32 Telemetry & Calibration Verification
 * - TNAU STCR/IPNS Target Yield Rule Engine
 * - DAP + Urea + MOP Fertilizer Product Conversion (Zero Double-Counting)
 * - Nammalvar Natural Farming Organic & Integrated Pathways
 * - RAG Agricultural Knowledge Retrieval & Source Traceability
 */

const CROP_BENCHMARKS = {
  default: { nMin: 30, nMax: 60, pMin: 15, pMax: 35, kMin: 120, kMax: 250, phMin: 6.0, phMax: 7.5 },
  maize: { nMin: 40, nMax: 75, pMin: 20, pMax: 40, kMin: 130, kMax: 250, phMin: 5.8, phMax: 7.2 },
  tomato: { nMin: 35, nMax: 65, pMin: 25, pMax: 45, kMin: 150, kMax: 280, phMin: 6.0, phMax: 7.0 },
  rice: { nMin: 35, nMax: 70, pMin: 15, pMax: 30, kMin: 100, kMax: 200, phMin: 5.5, phMax: 7.0 },
  wheat: { nMin: 30, nMax: 60, pMin: 15, pMax: 35, kMin: 110, kMax: 220, phMin: 6.0, phMax: 7.5 }
};

function parseNum(val) {
  if (val === null || val === undefined || val === '' || isNaN(val)) return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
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
  const valResult = validateNutrientInputs(payload);
  if (!valResult.valid) {
    return {
      success: false,
      status: valResult.code,
      message: valResult.message
    };
  }

  // 1b. Validate Farm Area
  const farmAreaInput = payload.farmArea !== undefined ? payload.farmArea : (payload.area !== undefined ? payload.area : { value: payload.farmAreaValue, unit: payload.areaUnit });
  const farmAreaRes = normalizeFarmArea(farmAreaInput);
  if (!farmAreaRes.valid) {
    return {
      success: false,
      status: farmAreaRes.code,
      code: farmAreaRes.code,
      message: farmAreaRes.message
    };
  }
  const areaHa = farmAreaRes.areaHa;

  const crop = (payload.crop || 'General Crop').trim();
  const cropKey = crop.toLowerCase();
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
  let calibrationStatus = { validated: true, status: 'CALIBRATED' };
  if (soilSource === 'sensor' || soilSource === 'REAL_ESP32') {
    calibrationStatus = validateSensorCalibration({
      source: soilSource,
      calibrated: payload.sensor?.calibrated ?? payload.calibrated ?? false,
      calibrationId: payload.sensor?.calibrationId ?? payload.calibrationId ?? null
    });
  }

  // 3. STCR Rule Calculation (For Chemical / Integrated Pathway)
  let stcrResult = null;
  let fertilizerCalcResult = null;

  if ((preference === 'chemical' || preference === 'integrated') && (soil.nitrogen !== null && soil.phosphorus !== null && soil.potassium !== null)) {
    if (soilSource === 'sensor' && !calibrationStatus.validated) {
      stcrResult = {
        status: 'SENSOR_CALIBRATION_REQUIRED',
        message: calibrationStatus.message
      };
    } else {
      stcrResult = calculateSTCR({
        crop,
        productionSystem: payload.productionSystem || payload.irrigation || 'rainfed',
        soilSeries: payload.soilSeries || payload.soilType || 'Irugur',
        region: payload.region || 'Tamil Nadu',
        yieldTarget: payload.yieldTarget || payload.targetYield || 50,
        soilN: soil.nitrogen,
        soilP: soil.phosphorus,
        soilK: soil.potassium,
        organicN: payload.organicN || 0,
        organicP: payload.organicP || 0,
        organicK: payload.organicK || 0
      });

      if (stcrResult.status === 'CALCULATED') {
        let reqs = stcrResult.nutrientRequirement;

        // If integrated pathway, subtract 25% organic contribution
        if (preference === 'integrated') {
          reqs = {
            N_kg_ha: Math.max(0, reqs.N_kg_ha * 0.75),
            P2O5_kg_ha: Math.max(0, reqs.P2O5_kg_ha * 0.75),
            K2O_kg_ha: Math.max(0, reqs.K2O_kg_ha * 0.75)
          };
        }

        fertilizerCalcResult = calculateFertilizerCombination(reqs, areaHa);
      }
    }
  }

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

  // Final Response Status
  let finalStatus = 'CALCULATED';
  if (stcrResult && stcrResult.status) {
    finalStatus = stcrResult.status;
  } else if (soil.nitrogen === null) {
    finalStatus = 'MISSING_SOIL_DATA';
  }

  return {
    success: true,
    status: finalStatus,
    code: stcrResult?.code || finalStatus,
    message: stcrResult?.message || null,
    stcrDetails: stcrResult?.details || null,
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
    expectedTargetProductionQuintals: stcrResult?.status === 'CALCULATED' ? Math.round((payload.yieldTarget || payload.targetYield || 50) * areaHa * 10) / 10 : null,
    totalEstimatedCostInr: fertilizerCalcResult?.totalEstimatedCostInr || 0,
    soilSource,
    soilSnapshot: soil,
    yieldTarget: payload.yieldTarget || payload.targetYield || 50,
    productionSystem: payload.productionSystem || payload.irrigation || 'rainfed',
    soilSeries: payload.soilSeries || payload.soilType || 'Irugur',
    stcrResult,
    nutrientRequirement: stcrResult?.nutrientRequirement || null,
    fertilizerProducts: fertilizerCalcResult?.fertilizerProducts || [],
    nutrientBalance: fertilizerCalcResult?.nutrientBalance || null,
    reconciliation: fertilizerCalcResult?.reconciliation || null,
    fertilizerRecommendation: fertilizerCalcResult ? {
      fertilizerProducts: fertilizerCalcResult.fertilizerProducts,
      nutrientRequirement: stcrResult?.nutrientRequirement,
      nutrientBalance: fertilizerCalcResult.nutrientBalance,
      reconciliation: fertilizerCalcResult.reconciliation,
      farmArea: {
        value: farmAreaRes.value,
        unit: farmAreaRes.unit,
        areaHa: farmAreaRes.areaHa
      },
      totalEstimatedCostInr: fertilizerCalcResult.totalEstimatedCostInr
    } : null,
    inputValuesTraceability: {
      N: soil.nitrogen,
      P: soil.phosphorus,
      K: soil.potassium,
      targetYield: payload.yieldTarget || payload.targetYield || 50,
      farmArea: farmAreaRes.value,
      areaUnit: farmAreaRes.unit,
      areaHa: farmAreaRes.areaHa
    },
    explainability: stcrResult?.status === 'CALCULATED' ? {
      method: 'TNAU_STCR_IPNS',
      ruleId: stcrResult.ruleId || stcrResult.formulaVersion || 'STCR_MAIZE_RAINFED_IRUGUR_50',
      ruleVersion: stcrResult.formulaVersion,
      formulaVersion: stcrResult.formulaVersion,
      formulaUsed: stcrResult.formulaUsed,
      targetYield: stcrResult.inputsUsed.targetYield,
      soilN: stcrResult.inputsUsed.soilAvailableN,
      soilP: stcrResult.inputsUsed.soilAvailableP,
      soilK: stcrResult.inputsUsed.soilAvailableK,
      explanation: fertilizerCalcResult?.explanation || 'DAP supplies P2O5 and partial N. Urea supplies remaining N. MOP supplies K2O.'
    } : null,
    diseaseSnapshot: diseaseContext && disNameFromContext ? {
      name: disNameFromContext,
      confidenceLabel: diseaseContext.confidence ? (diseaseContext.confidence <= 1 ? `${Math.round(diseaseContext.confidence * 100)}%` : `${Math.round(diseaseContext.confidence)}%`) : 'Unspecified',
      notice: diseaseNotice
    } : null,
    ragDocuments: ragResult.documents,
    sources: stcrResult?.sourceReferences || [
      { name: 'Tamil Nadu Agricultural University (TNAU)', url: 'https://agritech.tnau.ac.in/agriculture/agri_nutrientmgt_maize.html', version: 'TNAU-STCR' }
    ]
  };
}

module.exports = {
  evaluateFertilizerRecommendation,
  normalizeFarmArea,
  CROP_BENCHMARKS
};
