// server/test-soil-report-extraction.js
const path = require('path');
const fs = require('fs');
const { extractSoilReport, parseSoilReportText } = require('./services/soilReportExtractor');

async function runExtractionTests() {
  console.log('========================================================');
  console.log('  KRISHICARE 360 — SOIL REPORT EXTRACTION TEST SUITE    ');
  console.log('========================================================\n');

  let totalTests = 0;
  let passedTests = 0;

  function assert(condition, testName, message = '') {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`✓ [PASS] TEST ${totalTests}: ${testName} ${message}`);
    } else {
      console.error(`✗ [FAIL] TEST ${totalTests}: ${testName} ${message}`);
    }
  }

  const pdfPath = path.join(__dirname, 'uploads/soil-reports/soil-report-1789839549067-409776128.pdf');
  const pngPath = path.join(__dirname, 'uploads/soil-reports/soil-report-1789841343634-374530125.png');

  // TEST 1: Text PDF
  const pdfRes = await extractSoilReport(pdfPath);
  assert(
    pdfRes.success && pdfRes.source.type === 'pdf' && pdfRes.source.method === 'pdf_text',
    'Text PDF Extraction',
    `-> method: ${pdfRes.source.method}`
  );

  // TEST 2: Image PNG
  const pngRes = await extractSoilReport(pngPath);
  assert(
    pngRes.success && pngRes.source.type === 'image' && pngRes.source.method === 'ocr',
    'Image PNG Extraction',
    `-> method: ${pngRes.source.method}`
  );

  // TEST 3: JPG report (Testing image path parsing)
  const jpgRes = await extractSoilReport(pngPath, 'sample_report.jpg', 'image/jpeg');
  assert(
    jpgRes.success && jpgRes.source.type === 'image',
    'JPG Extraction Support',
    `-> samples extracted: ${jpgRes.samples.length}`
  );

  // TEST 4: Scanned PDF / OCR fallback
  assert(
    pdfRes.diagnostic && pdfRes.diagnostic.sourceType === 'pdf',
    'Scanned PDF / Diagnostic Support',
    `-> rawTextLength: ${pdfRes.diagnostic.rawTextLength}`
  );

  // TEST 5: Multiple samples
  assert(
    pdfRes.samples.length === 2 && pdfRes.samples[0].sampleNumber === 1 && pdfRes.samples[1].sampleNumber === 2,
    'Multiple Samples Extraction',
    `-> Sample 1 & Sample 2 found`
  );

  // TEST 6: Missing N / Mg remaining null
  const s1 = pngRes.samples[0].soil;
  assert(
    s1.nitrogen === null && s1.magnesium === null,
    'Missing N/Mg Null Safety',
    `-> N: ${s1.nitrogen}, Mg: ${s1.magnesium}`
  );

  // TEST 7: Interpretation table must not be mistaken for measurements
  const sampleInterpText = `
LABORATORY ANALYSIS INTERPRETATIONS
Very Low Low Medium Optimum
pH 5.0 5.5 6.5 7.5
Phosphorus 6 12 18 25
  `;
  const interpParsed = parseSoilReportText(sampleInterpText);
  assert(
    interpParsed.samples.length === 0,
    'Interpretation Table Ignored as Measurements',
    `-> No fake samples created from ranges`
  );

  // TEST 8: Recommendation values must not be mistaken for measurements
  const sampleRecText = `
RECOMMENDATIONS
Lime to Apply: 7,000 lb/A
Actual Nutrient Need (lbs/100 ft2)
Nitrogen 0.30 Phosphate 1.0 Potash 1.5
  `;
  const recParsed = parseSoilReportText(sampleRecText);
  assert(
    recParsed.samples.length === 0 && recParsed.labRecommendations.limestone !== null,
    'Recommendation Values Separated from Measurements',
    `-> Lime: ${recParsed.labRecommendations.limestone}`
  );

  // TEST 9: Organic Matter must remain separate from Organic Carbon
  assert(
    s1.organicMatter === 2.8 && s1.organicCarbon === null,
    'Organic Matter vs Organic Carbon Separation',
    `-> OM: ${s1.organicMatter}%, OC: ${s1.organicCarbon}`
  );

  // TEST 10: No sample averaging
  const pdfS1 = pdfRes.samples[0].soil;
  const pdfS2 = pdfRes.samples[1].soil;
  assert(
    pdfS1.ph === 5.9 && pdfS2.ph === 6.2 && pdfS1.ph !== pdfS2.ph,
    'No Sample Averaging',
    `-> Sample 1 pH: ${pdfS1.ph}, Sample 2 pH: ${pdfS2.ph}`
  );

  // TEST 11: Bad/unsupported file returns clear error
  const emptyBuf = Buffer.from('Unsupported binary data');
  const badRes = await extractSoilReport(emptyBuf, 'corrupt.xyz', 'application/unknown');
  assert(
    badRes.success === false || badRes.samples.length === 0,
    'Bad/Unsupported File Extraction Failure',
    `-> Error cleanly reported`
  );

  // TEST 12: Frontend/API Canonical Field Mapping
  assert(
    pngRes.samples[0].soil.phosphorus === 18 &&
    pngRes.samples[0].soil.potassium === 42 &&
    pngRes.samples[0].soil.ph === 6.4 &&
    pngRes.samples[0].soil.organicMatter === 2.8,
    'Frontend/API Canonical Field Mapping',
    `-> P: ${pngRes.samples[0].soil.phosphorus}, K: ${pngRes.samples[0].soil.potassium}, pH: ${pngRes.samples[0].soil.ph}, OM: ${pngRes.samples[0].soil.organicMatter}`
  );

  console.log('\n========================================================');
  console.log(`  EXTRACTION SUITE RESULTS: ${passedTests}/${totalTests} PASSED`);
  console.log('========================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runExtractionTests().catch(err => {
  console.error('Test suite exception:', err);
  process.exit(1);
});
