// server/test-fertilizer-advisory.js
const axios = require('axios');

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5002/api';

async function runFertilizerAdvisoryTests() {
  console.log('====================================================');
  console.log('KRISHCARE 360 — FERTILIZER & NUTRIENT ADVISORY TESTS');
  console.log('====================================================\n');

  let passedCount = 0;
  const totalTests = 12;

  try {
    // ----------------------------------------------------
    // TEST 1: Organic + Maize + Valid Soil Data
    // ----------------------------------------------------
    console.log('TEST 1: Organic + Maize + Valid Soil Data...');
    const res1 = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'organic',
      soilSource: 'sensor',
      soil: { nitrogen: 38, phosphorus: 22, potassium: 145, ph: 6.4, moisture: 35 }
    });

    if (
      res1.data.success &&
      res1.data.recommendationType === 'organic' &&
      res1.data.approach === 'nammalvar_natural_farming' &&
      res1.data.recommendations.length > 0
    ) {
      console.log('✓ TEST 1 PASSED: Nammalvar Natural Farming pathway returned correctly.');
      passedCount++;
    } else {
      console.error('❌ TEST 1 FAILED:', res1.data);
    }

    // ----------------------------------------------------
    // TEST 2: Organic + Missing NPK
    // ----------------------------------------------------
    console.log('\nTEST 2: Organic + Missing NPK...');
    const res2 = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'organic',
      soilSource: 'unmeasured',
      soil: { nitrogen: null, phosphorus: null, potassium: null }
    });

    if (
      res2.data.success &&
      res2.data.soilSnapshot.nitrogen === null &&
      res2.data.soilSnapshot.phosphorus === null
    ) {
      console.log('✓ TEST 2 PASSED: Missing NPK parameters remain null without fabricated values.');
      passedCount++;
    } else {
      console.error('❌ TEST 2 FAILED:', res2.data);
    }

    // ----------------------------------------------------
    // TEST 3: Chemical + Maize
    // ----------------------------------------------------
    console.log('\nTEST 3: Chemical + Maize...');
    const res3 = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'chemical',
      soilSource: 'sensor',
      soil: { nitrogen: 20, phosphorus: 15, potassium: 110, ph: 6.2 }
    });

    if (
      res3.data.success &&
      res3.data.recommendationType === 'chemical' &&
      res3.data.approach === 'soil_test_chemical'
    ) {
      console.log('✓ TEST 3 PASSED: Chemical fertilizer pathway returned.');
      passedCount++;
    } else {
      console.error('❌ TEST 3 FAILED:', res3.data);
    }

    // ----------------------------------------------------
    // TEST 4: Integrated + Maize
    // ----------------------------------------------------
    console.log('\nTEST 4: Integrated + Maize...');
    const res4 = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'integrated',
      soilSource: 'manual',
      soil: { nitrogen: 25, phosphorus: 20, potassium: 120 }
    });

    if (
      res4.data.success &&
      res4.data.recommendationType === 'integrated' &&
      res4.data.approach === 'balanced_integrated'
    ) {
      console.log('✓ TEST 4 PASSED: Integrated pathway combining organic and chemical sources returned.');
      passedCount++;
    } else {
      console.error('❌ TEST 4 FAILED:', res4.data);
    }

    // ----------------------------------------------------
    // TEST 5: Disease Detected + Organic (Isolation check)
    // ----------------------------------------------------
    console.log('\nTEST 5: Disease Detected + Organic Context Isolation...');
    const res5 = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'organic',
      disease: {
        name: 'Corn Cercospora / Gray Leaf Spot',
        confidence: 0.9115
      },
      soil: { nitrogen: 35, phosphorus: 20, potassium: 140 }
    });

    if (
      res5.data.success &&
      res5.data.diseaseSnapshot.name === 'Corn Cercospora / Gray Leaf Spot' &&
      res5.data.diseaseSnapshot.notice.includes('separate decisions')
    ) {
      console.log('✓ TEST 5 PASSED: Disease AI appears as context only; isolated from fertilizer dosage.');
      passedCount++;
    } else {
      console.error('❌ TEST 5 FAILED:', res5.data);
    }

    // ----------------------------------------------------
    // TEST 6: Disease Confidence 91.15%
    // ----------------------------------------------------
    console.log('\nTEST 6: Disease Confidence Label Display...');
    if (res5.data.diseaseSnapshot.confidenceLabel === '91%') {
      console.log('✓ TEST 6 PASSED: Confidence percentage 91% displayed correctly in disease context.');
      passedCount++;
    } else {
      console.error('❌ TEST 6 FAILED:', res5.data.diseaseSnapshot);
    }

    // ----------------------------------------------------
    // TEST 7: ESP32 Offline status
    // ----------------------------------------------------
    console.log('\nTEST 7: ESP32 Offline status...');
    const offlineRes = await axios.get(`${BASE_URL}/sensor/latest?device_id=OFFLINE_TEST_DEV`);

    if (
      offlineRes.data.success &&
      offlineRes.data.status === 'OFFLINE' &&
      offlineRes.data.isLive === false
    ) {
      console.log('✓ TEST 7 PASSED: Offline sensor status = OFFLINE.');
      passedCount++;
    } else {
      console.error('❌ TEST 7 FAILED:', offlineRes.data);
    }

    // ----------------------------------------------------
    // TEST 8: Old Sensor Data not marked live
    // ----------------------------------------------------
    console.log('\nTEST 8: Old Sensor Data not marked live...');
    if (offlineRes.data.isLive === false && offlineRes.data.data === null) {
      console.log('✓ TEST 8 PASSED: Stale sensor data correctly marked isLive = false.');
      passedCount++;
    } else {
      console.error('❌ TEST 8 FAILED:', offlineRes.data);
    }

    // ----------------------------------------------------
    // TEST 9: Manual Soil Data source label
    // ----------------------------------------------------
    console.log('\nTEST 9: Manual Soil Data source label...');
    const manualRes = await axios.post(`${BASE_URL}/soil/manual`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      soil: { nitrogen: 18, phosphorus: 42, potassium: 8, ph: 6.4 }
    });

    if (manualRes.data.success && manualRes.data.source === 'manual') {
      console.log('✓ TEST 9 PASSED: source = manual correctly recorded.');
      passedCount++;
    } else {
      console.error('❌ TEST 9 FAILED:', manualRes.data);
    }

    // ----------------------------------------------------
    // TEST 10: Unknown Dosage (Zero fabricated dosage check)
    // ----------------------------------------------------
    console.log('\nTEST 10: Zero Fabricated Dosage check...');
    const unverifiedRes = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'UnknownCropXYZ',
      growthStage: 'Vegetative',
      preference: 'organic'
    });

    const howText = unverifiedRes.data.recommendations[1]?.how || '';
    if (howText.includes('confirmed from') || howText.includes('crop-specific')) {
      console.log('✓ TEST 10 PASSED: Unverified dosage displays disclaimer without inventing fake rates.');
      passedCount++;
    } else {
      console.error('❌ TEST 10 FAILED:', howText);
    }

    // ----------------------------------------------------
    // TEST 11: Tamil Language Support
    // ----------------------------------------------------
    console.log('\nTEST 11: Tamil Language Support...');
    const taRes = await axios.post(`${BASE_URL}/fertilizer/recommend`, {
      crop: 'Maize',
      growthStage: 'Vegetative',
      preference: 'organic',
      language: 'ta'
    });

    if (taRes.data.success && taRes.data.pathwayTitle.includes('நம்மாழ்வார்')) {
      console.log('✓ TEST 11 PASSED: Tamil terminology ("நம்மாழ்வார் இயற்கை வேளாண்மை") returned correctly.');
      passedCount++;
    } else {
      console.error('❌ TEST 11 FAILED:', taRes.data);
    }

    // ----------------------------------------------------
    // TEST 12: Source Citation Metadata
    // ----------------------------------------------------
    console.log('\nTEST 12: Source Citation Metadata...');
    const recItem = res1.data.recommendations[0];
    if (recItem && recItem.sourceName && recItem.sourceURL) {
      console.log(`✓ TEST 12 PASSED: Verified citation present: ${recItem.sourceName} (${recItem.sourceURL}).`);
      passedCount++;
    } else {
      console.error('❌ TEST 12 FAILED:', recItem);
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

runFertilizerAdvisoryTests();
