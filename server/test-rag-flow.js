// server/test-rag-flow.js
const { retrieveAgriculturalKnowledge } = require('./services/ragService');
const { evaluateFarmDecision } = require('./services/farmDecisionEngine');
const { processSoilReportFile } = require('./services/soilReportParser');
const fs = require('fs');
const path = require('path');

async function runRagVerification() {
  console.log('========================================================');
  console.log('  KRISHICARE 360 — RAG & AGRICULTURAL ADVISORY TESTS    ');
  console.log('========================================================\n');

  let passed = 0;
  let failed = 0;

  // -------------------------------------------------------------
  // TEST 1: Basic RAG Retrieval for Maize
  // -------------------------------------------------------------
  console.log('--- TEST 1: RAG Retrieval for Maize Vegetative Stage ---');
  try {
    const ragRes1 = retrieveAgriculturalKnowledge({
      crop: 'Maize',
      growthStage: 'Vegetative',
      topic: 'nutrient'
    });
    console.log('  Retrieved Documents Count:', ragRes1.documents.length);
    console.log('  Sources:', ragRes1.sources);

    if (ragRes1.documents.length > 0 && ragRes1.documents[0].crop === 'maize') {
      console.log('  ✓ TEST 1 PASSED: RAG retrieved verified knowledge for Maize.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 1 FAILED\n');
      failed++;
    }
  } catch (err1) {
    console.log('  ✗ TEST 1 ERROR:', err1.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 2: RAG Retrieval for Tomato Disease
  // -------------------------------------------------------------
  console.log('--- TEST 2: RAG Retrieval for Tomato Early Blight Disease ---');
  try {
    const ragRes2 = retrieveAgriculturalKnowledge({
      crop: 'Tomato',
      growthStage: 'Vegetative',
      disease: 'Tomato Early Blight',
      topic: 'disease'
    });
    console.log('  Retrieved Documents Count:', ragRes2.documents.length);
    if (ragRes2.documents.length > 0) {
      console.log('  Top Source Document:', ragRes2.documents[0].sourceDocument);
    }

    if (ragRes2.documents.length > 0 && ragRes2.documents[0].disease.includes('Early Blight')) {
      console.log('  ✓ TEST 2 PASSED: RAG retrieved disease management chunk with source traceability.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 2 FAILED\n');
      failed++;
    }
  } catch (err2) {
    console.log('  ✗ TEST 2 ERROR:', err2.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 3: Soil Extraction Only & Immutability Check
  // -------------------------------------------------------------
  console.log('--- TEST 3: Immutable Measured Soil Values Check ---');
  try {
    const sampleTxt = `
AGRICULTURAL SOIL REPORT (Sample 1)
pH: 5.9
Phosphorus (P): 10 ppm
Potassium (K): 34 ppm
Organic Matter: 1.9%
    `;
    const tempFile = path.join(__dirname, 'temp_sample1.txt');
    fs.writeFileSync(tempFile, sampleTxt);

    const parsed = await processSoilReportFile(tempFile, 'temp_sample1.txt', 'text/plain');
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);

    const s = parsed.extractedSoil;
    console.log('  Extracted Values:', s);

    if (s.ph === 5.9 && s.phosphorus === 10 && s.potassium === 34 && s.nitrogen === null && s.magnesium === null) {
      console.log('  ✓ TEST 3 PASSED: Soil extraction preserves measured values and sets unmeasured N/Mg to null.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 3 FAILED\n');
      failed++;
    }
  } catch (err3) {
    console.log('  ✗ TEST 3 ERROR:', err3.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 4: Full Farm Decision Engine + RAG Integration
  // -------------------------------------------------------------
  console.log('--- TEST 4: Soil + Crop + Growth Stage + RAG Integration ---');
  try {
    const decision = evaluateFarmDecision({
      cropSelected: 'Tomato',
      growthStage: 'Vegetative',
      soilInput: {
        source: 'soil_report',
        crop: 'Tomato',
        growthStage: 'Vegetative',
        soil: { ph: 5.9, phosphorus: 10, potassium: 34, nitrogen: null, magnesium: null }
      }
    });

    console.log('  Nutrient Status:', decision.nutrientAdvisory.status);
    console.log('  RAG Documents Retrieved:', decision.ragKnowledge.documents.length);
    console.log('  RAG Sources:', decision.ragKnowledge.sources);

    if (
      decision.nutrientAdvisory.status === 'evaluated' &&
      decision.nutrientAdvisory.soilParameters.ph === 5.9 &&
      decision.nutrientAdvisory.soilParameters.nitrogen === null &&
      decision.ragKnowledge.retrieved === true
    ) {
      console.log('  ✓ TEST 4 PASSED: Farm Decision Engine combined RAG with immutable soil measurements.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 4 FAILED\n');
      failed++;
    }
  } catch (err4) {
    console.log('  ✗ TEST 4 ERROR:', err4.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 5: Disease + Soil + RAG Integration
  // -------------------------------------------------------------
  console.log('--- TEST 5: Disease + Soil + RAG Integration ---');
  try {
    const decision5 = evaluateFarmDecision({
      cropSelected: 'Tomato',
      growthStage: 'Vegetative',
      diseaseResult: {
        crop: 'Tomato',
        disease: 'Tomato Early Blight',
        confidence: 0.94
      },
      soilInput: {
        source: 'sensor',
        crop: 'Tomato',
        growthStage: 'Vegetative',
        soil: { ph: 6.4, nitrogen: 35, phosphorus: 20, potassium: 160, moisture: 40 }
      }
    });

    if (
      decision5.diseaseAdvisory.detected === true &&
      decision5.diseaseAdvisory.diseaseName === 'Tomato Early Blight' &&
      decision5.ragKnowledge.retrieved === true
    ) {
      console.log('  ✓ TEST 5 PASSED: Combined Disease AI + Live Sensor + RAG executed cleanly.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 5 FAILED\n');
      failed++;
    }
  } catch (err5) {
    console.log('  ✗ TEST 5 ERROR:', err5.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 6: Sensor Offline Case
  // -------------------------------------------------------------
  console.log('--- TEST 6: Sensor Offline Case ---');
  try {
    const decision6 = evaluateFarmDecision({
      cropSelected: 'Rice',
      growthStage: 'Tillering',
      soilInput: {
        source: 'sensor',
        crop: 'Rice',
        growthStage: 'Tillering',
        soil: {} // Offline / unmeasured
      }
    });

    console.log('  Irrigation Guidance:', decision6.irrigationAdvisory.guidance);

    if (decision6.irrigationAdvisory.guidance.includes('Live soil moisture unavailable')) {
      console.log('  ✓ TEST 6 PASSED: Offline sensor cleanly outputs "Live soil moisture unavailable".\n');
      passed++;
    } else {
      console.log('  ✗ TEST 6 FAILED\n');
      failed++;
    }
  } catch (err6) {
    console.log('  ✗ TEST 6 ERROR:', err6.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 7: Missing N/P/K Values (Null Safety)
  // -------------------------------------------------------------
  console.log('--- TEST 7: Missing N/P/K Null Safety ---');
  try {
    const decision7 = evaluateFarmDecision({
      cropSelected: 'Wheat',
      growthStage: 'Vegetative',
      soilInput: {
        source: 'soil_report',
        crop: 'Wheat',
        growthStage: 'Vegetative',
        soil: { ph: 6.5, nitrogen: null, phosphorus: null, potassium: null }
      }
    });

    const s7 = decision7.nutrientAdvisory.soilParameters;
    if (s7.nitrogen === null && s7.phosphorus === null && s7.potassium === null) {
      console.log('  ✓ TEST 7 PASSED: Missing N/P/K parameters strictly remain null.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 7 FAILED\n');
      failed++;
    }
  } catch (err7) {
    console.log('  ✗ TEST 7 ERROR:', err7.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 8: Crop Mismatch Detection
  // -------------------------------------------------------------
  console.log('--- TEST 8: Crop Information Mismatch Detection ---');
  try {
    const decision8 = evaluateFarmDecision({
      cropSelected: 'Rice',
      growthStage: 'Vegetative',
      diseaseResult: {
        crop: 'Corn',
        disease: 'Common Rust',
        confidence: 0.91
      }
    });

    if (decision8.cropMismatch === true && decision8.nutrientAdvisory.status === 'unconfirmed_crop') {
      console.log('  ✓ TEST 8 PASSED: Unconfirmed crop mismatch flag activated.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 8 FAILED\n');
      failed++;
    }
  } catch (err8) {
    console.log('  ✗ TEST 8 ERROR:', err8.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 9: No Relevant Knowledge Fallback
  // -------------------------------------------------------------
  console.log('--- TEST 9: No Relevant Knowledge Fallback ---');
  try {
    const ragRes9 = retrieveAgriculturalKnowledge({
      crop: 'UnknownCropXYZ',
      growthStage: 'AlienStage',
      topic: 'exotic'
    });

    if (ragRes9.documents.length === 0 && ragRes9.message === 'Insufficient verified information') {
      console.log('  ✓ TEST 9 PASSED: Returns "Insufficient verified information" when no verified document matches.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 9 FAILED\n');
      failed++;
    }
  } catch (err9) {
    console.log('  ✗ TEST 9 ERROR:', err9.message, '\n');
    failed++;
  }

  // -------------------------------------------------------------
  // TEST 10: Zero Hallucinated Soil Values Verification
  // -------------------------------------------------------------
  console.log('--- TEST 10: Zero Hallucinated Values Check ---');
  try {
    const initialSoil = { ph: 5.9, phosphorus: 10, potassium: 34, nitrogen: null, organicCarbon: null };
    const decision10 = evaluateFarmDecision({
      cropSelected: 'Maize',
      growthStage: 'Vegetative',
      soilInput: {
        source: 'soil_report',
        crop: 'Maize',
        growthStage: 'Vegetative',
        soil: initialSoil
      }
    });

    const outputSoil = decision10.nutrientAdvisory.soilParameters;
    let noHallucinations = true;

    if (outputSoil.ph !== 5.9) noHallucinations = false;
    if (outputSoil.phosphorus !== 10) noHallucinations = false;
    if (outputSoil.potassium !== 34) noHallucinations = false;
    if (outputSoil.nitrogen !== null) noHallucinations = false;

    if (noHallucinations) {
      console.log('  ✓ TEST 10 PASSED: Zero hallucinated values confirmed. Measured soil inputs are strictly immutable.\n');
      passed++;
    } else {
      console.log('  ✗ TEST 10 FAILED\n');
      failed++;
    }
  } catch (err10) {
    console.log('  ✗ TEST 10 ERROR:', err10.message, '\n');
    failed++;
  }

  console.log('========================================================');
  console.log(`  VERIFICATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runRagVerification().catch(err => {
  console.error('RAG Test Execution Error:', err);
  process.exit(1);
});
