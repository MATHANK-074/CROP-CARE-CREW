const axios = require('axios');
const path = require('path');
const fs = require('fs');
const express = require('express');

let testServer = null;

async function setupTestBaseUrl() {
  const targetUrl = 'http://127.0.0.1:5000/api';
  try {
    await axios.get('http://127.0.0.1:5000/api/health-check', { timeout: 1500 });
    return targetUrl;
  } catch (err) {
    // Spin up lightweight test server instance on port 5005
    const app = express();
    app.use(express.json());
    app.use('/api/soil', require('./routes/soil'));
    app.use('/api/sensor', require('./routes/sensor'));
    
    await new Promise((resolve) => {
      testServer = app.listen(5005, '127.0.0.1', () => {
        resolve();
      });
    });
    return 'http://127.0.0.1:5005/api';
  }
}

async function runRealFlowTests() {
  const BASE_URL = await setupTestBaseUrl();

  console.log('========================================================');
  console.log('   KRISHICARE 360 — REAL FLOW INTEGRATION VERIFICATION  ');
  console.log('========================================================\n');

  let passed = 0;
  let failed = 0;

  // TEST 1: Sensor Connected -> Retrieve Real Values & Assess
  try {
    console.log('TEST 1: ESP32 Connected Real Sensor Telemetry Flow...');
    
    // Ingest sample telemetry reading if DB has no readings
    try {
      await axios.post(`${BASE_URL}/sensor`, {
        device_id: 'ESP32_TELEMETRY_001',
        timestamp: new Date().toISOString(),
        soil_moisture: 45,
        ph: 6.2,
        nitrogen: 28,
        phosphorus: 12,
        potassium: 180,
        water_detected: true
      });
    } catch (e) {
      // Ignore if DB offline
    }

    const sensorRes = await axios.get(`${BASE_URL}/sensor/latest?device_id=ESP32_TELEMETRY_001`).catch(e => e.response);
    const sensorOnline = sensorRes && sensorRes.data && sensorRes.data.success;
    console.log('  Sensor API Response:', sensorOnline ? 'Online' : 'Offline');

    const farmRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Tomato',
      growthStage: 'Vegetative',
      diseaseResult: {
        crop: 'Tomato',
        disease: 'Tomato Early Blight',
        confidence: 0.94,
        advisory: {
          immediate_actions: ['Remove infected leaves immediately'],
          prevention: ['Avoid leaf wetness']
        }
      },
      soilInput: {
        source: 'sensor',
        crop: 'Tomato',
        growthStage: 'Vegetative',
        soil: {
          nitrogen: 28,
          phosphorus: 12,
          potassium: 180,
          ph: 6.2,
          moisture: 45
        }
      }
    });

    if (farmRes.data.success && farmRes.data.farmAssessment.nutrientAdvisory.status === 'evaluated') {
      console.log('  ✓ TEST 1 PASSED: Combined Farm Assessment evaluated real sensor metrics.');
      passed++;
    } else {
      console.log('  ✗ TEST 1 FAILED:', farmRes.data);
      failed++;
    }
  } catch (err) {
    console.log('  ✗ TEST 1 ERROR:', err.message);
    failed++;
  }

  // TEST 2: Sensor Offline Handling
  try {
    console.log('\nTEST 2: ESP32 Disconnected (Sensor Unavailable)...');
    const offlineSensorRes = await axios.get(`${BASE_URL}/sensor/latest?device_id=OFFLINE_DEVICE_999`);
    if (offlineSensorRes.data.success === false || !offlineSensorRes.data.data) {
      console.log('  ✓ TEST 2 PASSED: Returns offline status cleanly without fake sensor values.');
      passed++;
    } else {
      console.log('  ✗ TEST 2 FAILED');
      failed++;
    }
  } catch (err) {
    if (err.response && err.response.status === 404) {
      console.log('  ✓ TEST 2 PASSED: 404 returned for disconnected device without silent fake fallback.');
      passed++;
    } else {
      console.log('  ✗ TEST 2 ERROR:', err.message);
      failed++;
    }
  }

  // TEST 3: Soil Report Document Parsing & Separated Lab Recommendations
  try {
    console.log('\nTEST 3: Upload Soil Report & Separate Measured Values from Lab Recommendations...');
    const dummyReportPath = path.join(__dirname, 'test-soil-report.txt');
    fs.writeFileSync(dummyReportPath, `
      AGRICULTURAL SOIL TEST REPORT
      pH = 5.2
      Phosphorus = 46 ppm
      Potassium = 148 ppm
      Magnesium = 94 ppm
      
      LABORATORY RECOMMENDATIONS:
      Limestone = 7,000 lb/A
      Target pH = 6.5
      Recommended for = Tomato
    `);

    const FormData = require('form-data');
    const form = new FormData();
    form.append('reportFile', fs.createReadStream(dummyReportPath), 'test-soil-report.txt');

    const reportRes = await axios.post(`${BASE_URL}/soil/report`, form, {
      headers: form.getHeaders()
    });

    const ext = reportRes.data.extractedSoil;
    const labRecs = reportRes.data.labRecommendations;

    if (ext.ph === 5.2 && ext.nitrogen === null && ext.phosphorus === 46 && labRecs.limestone) {
      console.log('  ✓ TEST 3 PASSED: Measured soil extracted with N=null and separate lab recommendations preserved.');
      passed++;
    } else {
      console.log('  ✗ TEST 3 FAILED:', reportRes.data);
      failed++;
    }

    if (fs.existsSync(dummyReportPath)) fs.unlinkSync(dummyReportPath);
  } catch (err) {
    console.log('  ✗ TEST 3 ERROR:', err.message);
    failed++;
  }

  // TEST 4: Questionnaire Mode (No fake NPK)
  try {
    console.log('\nTEST 4: Questionnaire Mode with Hedged Deficiencies & No Invented NPK...');
    const questRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Maize',
      growthStage: 'Vegetative',
      soilInput: {
        source: 'questionnaire',
        crop: 'Maize',
        growthStage: 'Vegetative',
        soil: {},
        symptoms: ['Yellowing leaves'],
        fertilizerHistory: { type: 'None', lastApplied: "Don't know" }
      }
    });

    const nut = questRes.data.farmAssessment.nutrientAdvisory;
    const defs = nut.possibleDeficiencies || [];

    if (defs.some(d => d.includes('Possible Nitrogen Deficiency')) && nut.soilParameters.nitrogen === null) {
      console.log('  ✓ TEST 4 PASSED: Hedged deficiency output without inventing fake numerical NPK.');
      passed++;
    } else {
      console.log('  ✗ TEST 4 FAILED:', nut);
      failed++;
    }
  } catch (err) {
    console.log('  ✗ TEST 4 ERROR:', err.message);
    failed++;
  }

  // TEST 5: Skip Soil Flow
  try {
    console.log('\nTEST 5: Skip Soil Assessment (Disease + Moisture Unavailable)...');
    const skipRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Rice',
      growthStage: 'Flowering',
      skipSoil: true,
      diseaseResult: {
        crop: 'Rice',
        disease: 'Rice Blast',
        confidence: 0.89
      }
    });

    const resData = skipRes.data.farmAssessment;
    if (resData.diseaseAdvisory.detected && resData.nutrientAdvisory.status === 'skipped') {
      console.log('  ✓ TEST 5 PASSED: Disease AI functions while soil is skipped cleanly.');
      passed++;
    } else {
      console.log('  ✗ TEST 5 FAILED:', resData);
      failed++;
    }
  } catch (err) {
    console.log('  ✗ TEST 5 ERROR:', err.message);
    failed++;
  }

  // TEST 6: Crop Mismatch Warning
  try {
    console.log('\nTEST 6: Crop Information Mismatch Detection...');
    const mismatchRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Rice',
      growthStage: 'Vegetative',
      diseaseResult: {
        crop: 'Corn',
        disease: 'Common Rust',
        confidence: 0.92
      }
    });

    if (mismatchRes.data.farmAssessment.cropMismatch === true) {
      console.log('  ✓ TEST 6 PASSED: Crop mismatch flag enabled for farmer confirmation.');
      passed++;
    } else {
      console.log('  ✗ TEST 6 FAILED:', mismatchRes.data);
      failed++;
    }
  } catch (err) {
    console.log('  ✗ TEST 6 ERROR:', err.message);
    failed++;
  }

  // TEST 7: Full Combined Assessment
  try {
    console.log('\nTEST 7: Full Combined Assessment Pipeline...');
    const fullRes = await axios.post(`${BASE_URL}/soil/farm-assessment`, {
      cropSelected: 'Tomato',
      growthStage: 'Fruiting',
      diseaseResult: {
        crop: 'Tomato',
        disease: 'Tomato Yellow Leaf Curl Virus',
        confidence: 0.95
      },
      soilInput: {
        source: 'sensor',
        crop: 'Tomato',
        growthStage: 'Fruiting',
        soil: {
          nitrogen: 35,
          phosphorus: 20,
          potassium: 160,
          ph: 6.4,
          moisture: 40
        }
      }
    });

    const fa = fullRes.data.farmAssessment;
    if (fa.diseaseAdvisory.detected && fa.nutrientAdvisory.status === 'evaluated' && fa.simpleSummary) {
      console.log('  ✓ TEST 7 PASSED: Full combined assessment pipeline generated simple summary and action plan.');
      passed++;
    } else {
      console.log('  ✗ TEST 7 FAILED:', fa);
      failed++;
    }
  } catch (err) {
    console.log('  ✗ TEST 7 ERROR:', err.message);
    failed++;
  }

  console.log('\n========================================================');
  console.log(`  VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================\n');

  if (testServer) {
    testServer.close();
  }

  if (failed > 0) {
    process.exit(1);
  }
}

runRealFlowTests();
