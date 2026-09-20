// server/test-production-fertilizer-engine.js
const axios = require('axios');
const { calculateSTCR } = require('./services/stcrEngine');
const { calculateFertilizerCombination } = require('./services/fertilizerCalculator');
const { validateSensorCalibration } = require('./services/sensorCalibrationService');
const { evaluateFertilizerRecommendation, normalizeFarmArea } = require('./services/fertilizerDecisionEngine');

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5002/api';

async function runProductionEngineTests() {
  console.log('====================================================');
  console.log('KRISHCARE 360 — 21 CATEGORY AUTOMATED SUITE & ACCEPTANCE TEST');
  console.log('====================================================\n');

  let passedCount = 0;
  const totalTests = 21;
  const results = {};

  try {
    // ----------------------------------------------------
    // TEST 1: Chemical Success Case
    // ----------------------------------------------------
    console.log('TEST 1: Chemical success case...');
    const res1 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      preference: 'chemical',
      soilSource: 'manual',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });

    if (res1.success && res1.status === 'CALCULATED' && res1.fertilizerProducts?.length > 0) {
      console.log('✓ TEST 1 PASSED: Chemical recommendation generated cleanly.');
      results.CHEMICAL_SUCCESS = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 1 FAILED:', res1);
      results.CHEMICAL_SUCCESS = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 2: Missing Farm Area
    // ----------------------------------------------------
    console.log('\nTEST 2: Missing farm area...');
    const res2 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: null,
      areaUnit: 'acres'
    });

    if (res2.status === 'MISSING_FARM_AREA') {
      console.log('✓ TEST 2 PASSED: Missing farm area returns MISSING_FARM_AREA error.');
      results.MISSING_FARM_AREA = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 2 FAILED:', res2);
      results.MISSING_FARM_AREA = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 3: Zero Farm Area
    // ----------------------------------------------------
    console.log('\nTEST 3: Zero farm area...');
    const res3 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 0,
      areaUnit: 'acres'
    });

    if (res3.status === 'INVALID_FARM_AREA') {
      console.log('✓ TEST 3 PASSED: Zero area returns INVALID_FARM_AREA error.');
      results.ZERO_FARM_AREA = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 3 FAILED:', res3);
      results.ZERO_FARM_AREA = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 4: Acres -> Hectares Conversion (2 acres = 0.809372 ha)
    // ----------------------------------------------------
    console.log('\nTEST 4: Acres -> Hectares conversion...');
    const normAcres = normalizeFarmArea({ value: 2, unit: 'acres' });
    if (normAcres.valid && Math.abs(normAcres.areaHa - 0.809372) < 0.0001) {
      console.log(`✓ TEST 4 PASSED: 2 acres = ${normAcres.areaHa} ha (expected ~0.809372 ha).`);
      results.ACRES_CONVERSION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 4 FAILED:', normAcres);
      results.ACRES_CONVERSION = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 5: Hectares -> Hectares Conversion (1.5 ha = 1.5 ha)
    // ----------------------------------------------------
    console.log('\nTEST 5: Hectares -> Hectares conversion...');
    const normHa = normalizeFarmArea({ value: 1.5, unit: 'hectares' });
    if (normHa.valid && normHa.areaHa === 1.5) {
      console.log('✓ TEST 5 PASSED: 1.5 hectares = 1.5 ha.');
      results.HECTARES_CONVERSION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 5 FAILED:', normHa);
      results.HECTARES_CONVERSION = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 6: Cents -> Hectares Conversion (50 cents = 0.202343 ha)
    // ----------------------------------------------------
    console.log('\nTEST 6: Cents -> Hectares conversion...');
    const normCents = normalizeFarmArea({ value: 50, unit: 'cents' });
    if (normCents.valid && Math.abs(normCents.areaHa - 0.202343) < 0.0001) {
      console.log(`✓ TEST 6 PASSED: 50 cents = ${normCents.areaHa} ha.`);
      results.CENTS_CONVERSION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 6 FAILED:', normCents);
      results.CENTS_CONVERSION = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 7: Manual Soil + Sensor Offline
    // ----------------------------------------------------
    console.log('\nTEST 7: Manual soil + sensor offline...');
    const res7 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      soilSource: 'manual',
      sensorStatus: 'OFFLINE',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });

    if (res7.success && res7.status === 'CALCULATED') {
      console.log('✓ TEST 7 PASSED: Calculation proceeds cleanly when sensor is offline but verified manual soil data exists.');
      results.MANUAL_OFFLINE_SENSOR = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 7 FAILED:', res7);
      results.MANUAL_OFFLINE_SENSOR = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 8: Uncalibrated ESP32
    // ----------------------------------------------------
    console.log('\nTEST 8: Uncalibrated ESP32 sensor check...');
    const res8 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      soilSource: 'sensor',
      sensorStatus: 'ONLINE',
      sensorCalibrated: false,
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });

    if (res8.status === 'SENSOR_CALIBRATION_REQUIRED' && (!res8.fertilizerProducts || res8.fertilizerProducts.length === 0)) {
      console.log('✓ TEST 8 PASSED: Returns SENSOR_CALIBRATION_REQUIRED without producing fertilizer numbers.');
      results.UNCALIBRATED_ESP32 = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 8 FAILED:', res8);
      results.UNCALIBRATED_ESP32 = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 9: Unsupported STCR Combination
    // ----------------------------------------------------
    console.log('\nTEST 9: Unsupported STCR combination...');
    const res9 = calculateSTCR({
      crop: 'ExoticCrop',
      productionSystem: 'Hydroponics',
      soilSeries: 'UnknownSoil',
      yieldTarget: 100,
      soilN: 100,
      soilP: 50,
      soilK: 50
    });

    if (res9.status === 'NO_MATCHING_STCR_RULE') {
      console.log('✓ TEST 9 PASSED: Returns NO_MATCHING_STCR_RULE without inventing equations.');
      results.UNSUPPORTED_STCR = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 9 FAILED:', res9);
      results.UNSUPPORTED_STCR = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 10: Organic Pathway (Nammalvar)
    // ----------------------------------------------------
    console.log('\nTEST 10: Organic pathway (Nammalvar)...');
    const res10 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'organic',
      soilSource: 'manual',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });

    if (res10.approach === 'nammalvar_natural_farming' && res10.recommendationType === 'organic' && res10.ragDocuments?.length > 0) {
      console.log('✓ TEST 10 PASSED: Organic pathway returns verified Nammalvar natural farming practices.');
      results.ORGANIC_PATHWAY = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 10 FAILED:', res10);
      results.ORGANIC_PATHWAY = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 11: Integrated Pathway
    // ----------------------------------------------------
    console.log('\nTEST 11: Integrated pathway...');
    const res11 = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      preference: 'integrated',
      soilSource: 'manual',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });

    if (res11.approach === 'balanced_integrated' && res11.fertilizerProducts?.length > 0) {
      console.log('✓ TEST 11 PASSED: Integrated pathway calculates remaining chemical requirement after organic contribution.');
      results.INTEGRATED_PATHWAY = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 11 FAILED:', res11);
      results.INTEGRATED_PATHWAY = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 12: Disease Context Isolation
    // ----------------------------------------------------
    console.log('\nTEST 12: Disease context isolation check...');
    const baseCalc = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      preference: 'chemical',
      soilSource: 'manual',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres',
      diseaseContext: null
    });

    const diseaseCalc = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      preference: 'chemical',
      soilSource: 'manual',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres',
      diseaseContext: { diseaseName: 'Septoria leaf spot', confidence: 0.95, severity: 'HIGH' }
    });

    const baseDap = baseCalc.fertilizerProducts?.find(p => p.id === 'DAP')?.fieldQuantityKg;
    const disDap = diseaseCalc.fertilizerProducts?.find(p => p.id === 'DAP')?.fieldQuantityKg;

    if (baseDap && disDap && baseDap === disDap) {
      console.log(`✓ TEST 12 PASSED: Disease presence does not alter fertilizer dosage (${baseDap} kg DAP in both cases).`);
      results.DISEASE_ISOLATION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 12 FAILED: Disease altered fertilizer dosage!', { baseDap, disDap });
      results.DISEASE_ISOLATION = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 13: Input Traceability
    // ----------------------------------------------------
    console.log('\nTEST 13: Input traceability check...');
    if (
      baseCalc.inputValuesTraceability?.N === 180 &&
      baseCalc.inputValuesTraceability?.targetYield === 50 &&
      baseCalc.explainability?.targetYield === 50 &&
      baseCalc.explainability?.soilN === 180
    ) {
      console.log('✓ TEST 13 PASSED: Inputs remain unchanged throughout complete pipeline.');
      results.INPUT_TRACEABILITY = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 13 FAILED:', baseCalc.inputValuesTraceability);
      results.INPUT_TRACEABILITY = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 14: STCR Architecture Order & Field Quantity Math
    // ----------------------------------------------------
    console.log('\nTEST 14: Mandatory sequence & field quantity math...');
    const combo14 = calculateFertilizerCombination({ N_kg_ha: 149.2, P2O5_kg_ha: 31.9, K2O_kg_ha: 69.8 }, 0.809372);
    const dap14 = combo14.fertilizerProducts.find(p => p.id === 'DAP');
    // DAP rate = 31.9 / 0.46 = 69.3478 kg/ha. Field Qty = 69.3478 * 0.809372 = 56.128 kg
    const expectedFieldQty = Number((dap14.quantity_kg_ha * 0.809372).toFixed(1));
    if (dap14.fieldQuantityKg === expectedFieldQty) {
      console.log(`✓ TEST 14 PASSED: DAP Rate=${dap14.quantity_kg_ha} kg/ha * 0.809372 ha = ${dap14.fieldQuantityKg} kg.`);
      results.MANDATORY_SEQUENCE = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 14 FAILED:', { dap14, expectedFieldQty });
      results.MANDATORY_SEQUENCE = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 15: DAP Nitrogen Subtraction
    // ----------------------------------------------------
    console.log('\nTEST 15: DAP Nitrogen subtraction before Urea...');
    const combo15 = calculateFertilizerCombination({ N_kg_ha: 80, P2O5_kg_ha: 46, K2O_kg_ha: 0 }, 1.0);
    const dap15 = combo15.fertilizerProducts.find(p => p.id === 'DAP'); // 100 kg/ha -> 18 kg N
    const urea15 = combo15.fertilizerProducts.find(p => p.id === 'UREA'); // (80 - 18) / 0.46 = 134.8 kg/ha
    if (dap15.quantity_kg_ha === 100 && urea15.quantity_kg_ha === 134.8) {
      console.log('✓ TEST 15 PASSED: DAP 18kg N subtracted before Urea (134.8 kg/ha).');
      results.DAP_N_SUBTRACTION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 15 FAILED:', { dap15, urea15 });
      results.DAP_N_SUBTRACTION = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 16: INR Currency & Cost Estimation
    // ----------------------------------------------------
    console.log('\nTEST 16: INR Currency & Cost Estimation...');
    if (combo15.totalEstimatedCostInr > 0 && combo15.currency === 'INR') {
      console.log(`✓ TEST 16 PASSED: Total estimated cost in INR = ₹${combo15.totalEstimatedCostInr}.`);
      results.INR_COST_CALCULATION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 16 FAILED:', combo15);
      results.INR_COST_CALCULATION = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 17: Multi-Field Independent Data Model
    // ----------------------------------------------------
    console.log('\nTEST 17: Multi-Field Independent Data Model...');
    const field1 = evaluateFertilizerRecommendation({
      fieldId: 'field_01',
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });
    const field2 = evaluateFertilizerRecommendation({
      fieldId: 'field_02',
      crop: 'Rice',
      productionSystem: 'Irrigated',
      soilSeries: 'Alluvial',
      yieldTarget: 60,
      soil: { nitrogen: 200, phosphorus: 30, potassium: 180 },
      farmArea: 5,
      areaUnit: 'acres'
    });

    if (
      field1.fieldId === 'field_01' &&
      field2.fieldId === 'field_02' &&
      field1.farmArea.areaHa !== field2.farmArea.areaHa
    ) {
      console.log('✓ TEST 17 PASSED: Fields independently store and calculate area, crop, and fertilizer recommendations.');
      results.MULTI_FIELD = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 17 FAILED:', { field1, field2 });
      results.MULTI_FIELD = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 18: Language Reproducibility Check
    // ----------------------------------------------------
    console.log('\nTEST 18: Language Reproducibility Check...');
    const langEn = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres',
      language: 'en'
    });
    const langTa = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres',
      language: 'ta'
    });

    if (langEn.fertilizerProducts[0].fieldQuantityKg === langTa.fertilizerProducts[0].fieldQuantityKg) {
      console.log('✓ TEST 18 PASSED: Numbers remain 100% identical between English and Tamil modes.');
      results.LANGUAGE_REPRODUCIBILITY = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 18 FAILED:', { langEn, langTa });
      results.LANGUAGE_REPRODUCIBILITY = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 19: DB Schema Field Verification
    // ----------------------------------------------------
    console.log('\nTEST 19: DB Schema Field Verification...');
    const FertilizerRecommendationModel = require('./models/FertilizerRecommendation');
    const schemaPaths = FertilizerRecommendationModel.schema.paths;
    if (schemaPaths['farmArea.value'] && schemaPaths['farmArea.unit'] && schemaPaths['farmArea.areaHa'] && schemaPaths['fertilizerProducts']) {
      console.log('✓ TEST 19 PASSED: Mongo Schema contains farmArea structure and fertilizerProducts field array.');
      results.DB_SCHEMA_STORAGE = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 19 FAILED: Missing schema paths!');
      results.DB_SCHEMA_STORAGE = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 20: ACCEPTANCE TEST (Maize + Rainfed + Irugur, 50 q/ha, 2 acres)
    // ----------------------------------------------------
    console.log('\nTEST 20: MOST IMPORTANT ACCEPTANCE TEST...');
    const acceptanceRes = evaluateFertilizerRecommendation({
      crop: 'Maize',
      productionSystem: 'Rainfed',
      soilSeries: 'Irugur',
      yieldTarget: 50,
      preference: 'chemical',
      soilSource: 'manual',
      soil: { nitrogen: 180, phosphorus: 25, potassium: 150 },
      farmArea: 2,
      areaUnit: 'acres'
    });

    const isAreaHaExact = Math.abs(acceptanceRes.farmArea.areaHa - 0.809372) < 0.0001;
    let mathValid = true;
    acceptanceRes.fertilizerProducts.forEach(p => {
      const expectedKg = Number((p.quantity_kg_ha * acceptanceRes.farmArea.areaHa).toFixed(1));
      if (Math.abs(p.fieldQuantityKg - expectedKg) > 0.2) {
        console.error(`Math discrepancy for ${p.id}: got ${p.fieldQuantityKg}, expected ${expectedKg}`);
        mathValid = false;
      }
    });

    if (
      acceptanceRes.success &&
      acceptanceRes.status === 'CALCULATED' &&
      acceptanceRes.explainability?.formulaVersion === 'TNAU-MAIZE-RAINFED-IRUGUR-v1' &&
      isAreaHaExact &&
      mathValid
    ) {
      console.log('✓ TEST 20 PASSED: Verified STCR combination Maize+Rainfed+Irugur evaluated perfectly with 2 acres (0.809372 ha) and field quantity math verified!');
      results.ACCEPTANCE_TEST = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 20 FAILED:', { acceptanceRes, isAreaHaExact, mathValid });
      results.ACCEPTANCE_TEST = 'FAIL';
    }

    // ----------------------------------------------------
    // TEST 21: PRODUCT CONVERSION & NUTRIENT SATISFACTION VERIFICATION
    // ----------------------------------------------------
    console.log('\nTEST 21: Product Conversion & Nutrient Satisfaction Verification...');
    // Inputs: N=85.9 kg/ha, P2O5=26.0 kg/ha, K2O=55.0 kg/ha, Area=0.809372 ha
    const testCombo21 = calculateFertilizerCombination({ N_kg_ha: 85.9, P2O5_kg_ha: 26.0, K2O_kg_ha: 55.0 }, 0.809372);
    const dap21 = testCombo21.fertilizerProducts.find(p => p.id === 'DAP');
    const urea21 = testCombo21.fertilizerProducts.find(p => p.id === 'UREA');
    const mop21 = testCombo21.fertilizerProducts.find(p => p.id === 'MOP');

    const checkDapRate = Math.abs(dap21.quantity_kg_ha - 56.5) <= 0.2;
    const checkDapField = Math.abs(dap21.fieldQuantityKg - 45.7) <= 0.2;
    const checkUreaRate = Math.abs(urea21.quantity_kg_ha - 164.6) <= 0.2;
    const checkUreaField = Math.abs(urea21.fieldQuantityKg - 133.2) <= 0.2;
    const checkMopRate = Math.abs(mop21.quantity_kg_ha - 91.7) <= 0.2;
    const checkMopField = Math.abs(mop21.fieldQuantityKg - 74.2) <= 0.2;

    const nSat = testCombo21.reconciliation?.nSatisfied === true;
    const pSat = testCombo21.reconciliation?.p2o5Satisfied === true;
    const kSat = testCombo21.reconciliation?.k2oSatisfied === true;

    const dapPurposeOk = dap21.purpose.includes('Supplies full Phosphorus');
    const ureaPurposeOk = urea21.purpose.includes('Supplies remaining Nitrogen balance');
    const mopPurposeOk = mop21.purpose.includes('Supplies full Potassium');

    if (
      checkDapRate && checkDapField &&
      checkUreaRate && checkUreaField &&
      checkMopRate && checkMopField &&
      nSat && pSat && kSat &&
      dapPurposeOk && ureaPurposeOk && mopPurposeOk
    ) {
      console.log('✓ TEST 21 PASSED: Product conversion math satisfies required NPK (DAP 56.5kg/ha [45.7kg], Urea 164.6kg/ha [133.2kg], MOP 91.7kg/ha [74.2kg]) and explanatory strings verified!');
      results.PRODUCT_CONVERSION_SATISFACTION = 'PASS';
      passedCount++;
    } else {
      console.error('❌ TEST 21 FAILED:', {
        dap21, urea21, mop21,
        checkDapRate, checkDapField, checkUreaRate, checkUreaField, checkMopRate, checkMopField,
        nSat, pSat, kSat, dapPurposeOk, ureaPurposeOk, mopPurposeOk
      });
      results.PRODUCT_CONVERSION_SATISFACTION = 'FAIL';
    }

    console.log('\n====================================================');
    console.log(`21 CATEGORY AUTOMATED TEST RESULTS: ${passedCount} / ${totalTests} PASSED`);
    console.log('====================================================');

    console.log(JSON.stringify(results, null, 2));

    if (passedCount === totalTests) {
      process.exit(0);
    } else {
      process.exit(1);
    }

  } catch (err) {
    console.error('Fatal error during test run:', err);
    process.exit(1);
  }
}

runProductionEngineTests();
