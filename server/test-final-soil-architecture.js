// server/test-final-soil-architecture.js
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { evaluateFarmDecision } = require('./services/farmDecisionEngine');

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5002/api';

async function runAcceptanceTests() {
  console.log('====================================================');
  console.log('KRISHCARE 360 — FINAL SOIL ARCHITECTURE ACCEPTANCE TESTS');
  console.log('====================================================\n');

  let passedCount = 0;
  let totalTests = 10;

  try {
    // ----------------------------------------------------
    // TEST 1: Real sensor telemetry available
    // ----------------------------------------------------
    console.log('TEST 1: Real sensor telemetry available...');
    const telemetryPayload = {
      device_id: 'REAL_ESP32_DEV_01',
      timestamp: new Date().toISOString(),
      soil_moisture: 35,
      ph: 6.5,
      nitrogen: 40,
      phosphorus: 25,
      potassium: 150,
      water_detected: false
    };

    // Ingest telemetry
    await axios.post(`${BASE_URL}/sensor`, telemetryPayload);
    const sensorRes = await axios.get(`${BASE_URL}/sensor/latest?device_id=REAL_ESP32_DEV_01`);

    if (
      sensorRes.data.success &&
      sensorRes.data.isLive === true &&
      sensorRes.data.data !== null &&
      sensorRes.data.data.nitrogen === 40
    ) {
      console.log('✓ TEST 1 PASSED: source=sensor, isLive=true, real telemetry returned.');
      passedCount++;
    } else {
      console.error('❌ TEST 1 FAILED:', sensorRes.data);
    }

    // ----------------------------------------------------
    // TEST 2: ESP32 offline logic
    // ----------------------------------------------------
    console.log('\nTEST 2: ESP32 offline logic...');
    // Query unknown / old device
    const offlineRes = await axios.get(`${BASE_URL}/sensor/latest?device_id=OFFLINE_DEVICE_999`);

    if (
      offlineRes.data.success &&
      offlineRes.data.status === 'OFFLINE' &&
      offlineRes.data.isLive === false &&
      offlineRes.data.data === null
    ) {
      console.log('✓ TEST 2 PASSED: isLive=false, data=null (zero fake/demo values returned when offline).');
      passedCount++;
    } else {
      console.error('❌ TEST 2 FAILED:', offlineRes.data);
    }

    // ----------------------------------------------------
    // TEST 3: Authorized Manual Entry
    // ----------------------------------------------------
    console.log('\nTEST 3: Authorized Manual Entry...');
    const manualPayload = {
      crop: 'Maize',
      growthStage: 'Vegetative',
      location: 'Erode',
      village: 'Modakurichi',
      field: 'Field #1',
      soil: {
        nitrogen: 18,
        phosphorus: 42,
        potassium: 8,
        ph: 6.4,
        moisture: 22,
        organicMatter: 1.9
      },
      enteredBy: 'Govt_Agri_Officer_07'
    };

    const manualRes = await axios.post(`${BASE_URL}/soil/manual`, manualPayload);
    if (
      manualRes.data.success &&
      manualRes.data.source === 'manual' &&
      manualRes.data.assessment.soil.nitrogen === 18 &&
      manualRes.data.assessment.enteredBy === 'Govt_Agri_Officer_07'
    ) {
      console.log('✓ TEST 3 PASSED: source=manual, values correctly stored and labeled.');
      passedCount++;
    } else {
      console.error('❌ TEST 3 FAILED:', manualRes.data);
    }

    // ----------------------------------------------------
    // TEST 4: Missing manual values remain null
    // ----------------------------------------------------
    console.log('\nTEST 4: Missing manual values remain null...');
    const partialManualPayload = {
      crop: 'Tomato',
      growthStage: 'Flowering',
      soil: {
        nitrogen: 18,
        phosphorus: null, // missing P
        potassium: 42,
        ph: 6.4
      }
    };

    const partialRes = await axios.post(`${BASE_URL}/soil/manual`, partialManualPayload);
    const savedSoil = partialRes.data?.assessment?.soil;

    if (
      partialRes.data.success &&
      savedSoil.nitrogen === 18 &&
      savedSoil.phosphorus === null &&
      savedSoil.potassium === 42
    ) {
      console.log('✓ TEST 4 PASSED: Missing P parameter remains null (not converted to 0 or fake value).');
      passedCount++;
    } else {
      console.error('❌ TEST 4 FAILED:', partialRes.data);
    }

    // ----------------------------------------------------
    // TEST 5: Invalid pH validation error
    // ----------------------------------------------------
    console.log('\nTEST 5: Invalid pH validation error...');
    try {
      await axios.post(`${BASE_URL}/soil/manual`, {
        crop: 'Wheat',
        growthStage: 'Vegetative',
        soil: { ph: 14.5 } // Invalid pH > 11
      });
      console.error('❌ TEST 5 FAILED: Allowed invalid pH > 11');
    } catch (err) {
      if (err.response && err.response.status === 400) {
        console.log('✓ TEST 5 PASSED: Returned 400 Bad Request for unrealistic soil pH.');
        passedCount++;
      } else {
        console.error('❌ TEST 5 FAILED:', err.message);
      }
    }

    // ----------------------------------------------------
    // TEST 6: Sensor + Disease Integration
    // ----------------------------------------------------
    console.log('\nTEST 6: Sensor + Disease Integration...');
    const sensorDiseaseRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Maize',
      growthStage: 'Vegetative',
      diseaseResult: {
        crop: 'Maize',
        disease: 'Common Rust',
        confidence: 0.92
      },
      soilInput: {
        crop: 'Maize',
        growthStage: 'Vegetative',
        source: 'sensor',
        soil: { nitrogen: 35, phosphorus: 20, potassium: 140, ph: 6.5, moisture: 30 }
      }
    });

    const farmAss1 = sensorDiseaseRes.data?.farmAssessment;
    if (
      sensorDiseaseRes.data.success &&
      farmAss1.diseaseAdvisory.detected === true &&
      farmAss1.diseaseAdvisory.diseaseName === 'Common Rust' &&
      farmAss1.nutrientAdvisory.source === 'sensor' &&
      farmAss1.nutrientAdvisory.soilParameters.nitrogen === 35
    ) {
      console.log('✓ TEST 6 PASSED: Both Disease AI and Sensor telemetry reached farm decision engine.');
      passedCount++;
    } else {
      console.error('❌ TEST 6 FAILED:', sensorDiseaseRes.data);
    }

    // ----------------------------------------------------
    // TEST 7: Manual + Disease Integration
    // ----------------------------------------------------
    console.log('\nTEST 7: Manual + Disease Integration...');
    const manualDiseaseRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Tomato',
      growthStage: 'Fruiting',
      diseaseResult: {
        crop: 'Tomato',
        disease: 'Early Blight',
        confidence: 0.88
      },
      soilInput: {
        crop: 'Tomato',
        growthStage: 'Fruiting',
        source: 'manual',
        soil: { nitrogen: 22, phosphorus: 30, potassium: 110, ph: 6.2, moisture: 40 }
      }
    });

    const farmAss2 = manualDiseaseRes.data?.farmAssessment;
    if (
      manualDiseaseRes.data.success &&
      farmAss2.diseaseAdvisory.detected === true &&
      farmAss2.nutrientAdvisory.source === 'manual' &&
      farmAss2.nutrientAdvisory.soilParameters.nitrogen === 22
    ) {
      console.log('✓ TEST 7 PASSED: Both Disease AI and Verified Manual data reached decision engine.');
      passedCount++;
    } else {
      console.error('❌ TEST 7 FAILED:', manualDiseaseRes.data);
    }

    // ----------------------------------------------------
    // TEST 8: Regional Reference Data Isolation
    // ----------------------------------------------------
    console.log('\nTEST 8: Regional reference data isolation...');
    const regionalTestPayload = {
      cropSelected: 'Maize',
      growthStage: 'Vegetative',
      soilInput: {
        crop: 'Maize',
        growthStage: 'Vegetative',
        source: 'manual',
        soil: { nitrogen: 18, phosphorus: 42, potassium: 8, ph: 6.4, moisture: 22 }
      }
    };

    const regionalRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, regionalTestPayload);
    const measuredN = regionalRes.data?.farmAssessment?.nutrientAdvisory?.soilParameters?.nitrogen;

    if (measuredN === 18) {
      console.log('✓ TEST 8 PASSED: Measured nitrogen (18 mg/kg) remains unchanged by reference data.');
      passedCount++;
    } else {
      console.error('❌ TEST 8 FAILED: Measured nitrogen was overwritten:', measuredN);
    }

    // ----------------------------------------------------
    // TEST 9: RAG System Knowledge-Only Integrity
    // ----------------------------------------------------
    console.log('\nTEST 9: RAG system knowledge-only integrity...');
    const ragRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Rice',
      growthStage: 'Vegetative',
      soilInput: {
        crop: 'Rice',
        growthStage: 'Vegetative',
        source: 'manual',
        soil: { nitrogen: null, phosphorus: 20, potassium: 100 }
      }
    });

    const ragAss = ragRes.data?.farmAssessment;
    const finalN = ragAss?.nutrientAdvisory?.soilParameters?.nitrogen;

    if (
      ragAss.ragKnowledge.retrieved === true &&
      finalN === null
    ) {
      console.log('✓ TEST 9 PASSED: RAG provides documents/advisory without faking unmeasured N value.');
      passedCount++;
    } else {
      console.error('❌ TEST 9 FAILED: RAG modified soil parameters:', finalN);
    }

    // ----------------------------------------------------
    // TEST 10: Frontend File Verification (No report upload workflow)
    // ----------------------------------------------------
    console.log('\nTEST 10: No soil report upload in primary workflow UI...');
    const frontendCode = fs.readFileSync(path.join(__dirname, '../app/src/components/SoilAdvisory.jsx'), 'utf8');

    const containsReportUploadText = frontendCode.includes('Upload Soil Test Report') ||
      frontendCode.includes('WE FOUND THIS IN YOUR SOIL REPORT') ||
      frontendCode.includes('EXTRACTED LAB RECOMMENDATIONS');

    const containsNewArchitecture = frontendCode.includes('2. Soil Information') &&
      frontendCode.includes('🌱 GET LIVE SENSOR DATA') &&
      frontendCode.includes('✏️ ENTER SOIL VALUES');

    if (!containsReportUploadText && containsNewArchitecture) {
      console.log('✓ TEST 10 PASSED: Frontend component SoilAdvisory.jsx cleanly renders target architecture with zero report upload elements.');
      passedCount++;
    } else {
      console.error('❌ TEST 10 FAILED:', { containsReportUploadText, containsNewArchitecture });
    }

    console.log('\n====================================================');
    console.log(`ACCEPTANCE TEST RESULTS: ${passedCount} / ${totalTests} PASSED`);
    console.log('====================================================');

    if (passedCount === totalTests) {
      process.exit(0);
    } else {
      process.exit(1);
    }

  } catch (err) {
    console.error('Fatal error during test run:', err.message, err.response?.data);
    process.exit(1);
  }
}

runAcceptanceTests();
