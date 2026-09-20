const path = require('path');
const fs = require('fs');
const { extractSoilReport } = require('./services/soilReportExtractor');

async function runAcceptanceTests() {
  console.log('========================================================');
  console.log('   KRISHCARE 360 — MULTI-FORMAT REPORT ACCEPTANCE TESTS ');
  console.log('========================================================\n');

  let passed = 0;
  let failed = 0;

  // TEST A: lag_sample.pdf
  const pdfA = path.join(__dirname, 'uploads/soil-reports/soil-report-1789841202721-609628359.pdf');
  console.log('--- TEST A: lag_sample.pdf ---');
  const resA = await extractSoilReport(pdfA, 'lag_sample.pdf', 'application/pdf');
  console.log('  Extraction Status:', resA.extractionStatus);
  console.log('  Samples Count:    ', resA.samples.length);

  let checkA = true;
  if (resA.samples.length !== 2) checkA = false;
  if (resA.samples[0].soil.ph !== 5.9 || resA.samples[0].soil.phosphorus !== 10 || resA.samples[0].soil.potassium !== 34 || resA.samples[0].soil.organicMatter !== 1.9) checkA = false;
  if (resA.samples[1].soil.ph !== 6.2 || resA.samples[1].soil.phosphorus !== 25 || resA.samples[1].soil.potassium !== 45 || resA.samples[1].soil.organicMatter !== 3.1) checkA = false;

  if (checkA) {
    console.log('  ✓ TEST A PASSED: lag_sample.pdf extracted both samples accurately.\n');
    passed++;
  } else {
    console.log('  ✗ TEST A FAILED\n');
    failed++;
  }

  // TEST B: example_soil_test_report_vegetables.pdf
  const pdfB = path.join(__dirname, 'uploads/soil-reports/soil-report-1789912280937-698481996.pdf');
  console.log('--- TEST B: example_soil_test_report_vegetables.pdf ---');
  const resB = await extractSoilReport(pdfB, 'example_soil_test_report_vegetables.pdf', 'application/pdf');
  console.log('  Extraction Status:', resB.extractionStatus);
  console.log('  Format Name:      ', resB.diagnostic.parserWarnings ? resB.diagnostic.parserWarnings : 'N/A');
  console.log('  Extracted Soil:   ', JSON.stringify(resB.extractedSoil, null, 2));

  let checkB = true;
  if (resB.extractionStatus !== 'COMPLETE_SUCCESS') checkB = false;
  if (resB.extractedSoil.ph !== 7.6) { console.log('  ✗ pH mismatch (expected 7.6)'); checkB = false; }
  if (resB.extractedSoil.phosphorus !== 6) { console.log('  ✗ Olsen P mismatch (expected 6)'); checkB = false; }
  if (resB.extractedSoil.phosphorusBray1 !== 4) { console.log('  ✗ Bray P mismatch (expected 4)'); checkB = false; }
  if (resB.extractedSoil.potassium !== 75) { console.log('  ✗ Potassium mismatch (expected 75)'); checkB = false; }
  if (resB.extractedSoil.organicMatter !== 3.0) { console.log('  ✗ Organic Matter mismatch (expected 3.0)'); checkB = false; }
  if (resB.extractedSoil.nitrogen !== null) { console.log('  ✗ Nitrogen should be null'); checkB = false; }
  if (resB.extractedSoil.magnesium !== null) { console.log('  ✗ Magnesium should be null'); checkB = false; }

  if (checkB) {
    console.log('  ✓ TEST B PASSED: Minnesota report parsed Olsen P=6, Bray P=4, K=75, pH=7.6, OM=3.0%, N=null, Mg=null.\n');
    passed++;
  } else {
    console.log('  ✗ TEST B FAILED\n');
    failed++;
  }

  // TEST C: State isolation TEST B after TEST A
  console.log('--- TEST C: Upload B after A (No data bleed) ---');
  const checkC = resB.extractedSoil.ph !== resA.extractedSoil.ph && resB.extractedSoil.nitrogen === null;
  if (checkC) {
    console.log('  ✓ TEST C PASSED: No residual state bled from TEST A to TEST B.\n');
    passed++;
  } else {
    console.log('  ✗ TEST C FAILED\n');
    failed++;
  }

  // TEST D: State isolation TEST A after TEST B
  console.log('--- TEST D: Upload A after B (No data bleed) ---');
  const resD = await extractSoilReport(pdfA, 'lag_sample.pdf', 'application/pdf');
  const checkD = resD.extractedSoil.ph === 5.9 && resD.extractedSoil.potassium === 34 && resD.extractedSoil.phosphorusBray1 === undefined;
  if (checkD) {
    console.log('  ✓ TEST D PASSED: No residual state bled from TEST B to TEST A.\n');
    passed++;
  } else {
    console.log('  ✗ TEST D FAILED\n');
    failed++;
  }

  // TEST E: Invalid File Upload
  console.log('--- TEST E: Invalid File Upload (No fake/default values) ---');
  const dummyTxtPath = path.join(__dirname, 'uploads/soil-reports/invalid_test_doc.txt');
  fs.writeFileSync(dummyTxtPath, 'Hello world this is a random text file with no soil numbers');
  const resE = await extractSoilReport(dummyTxtPath, 'invalid_test_doc.txt', 'text/plain');
  if (fs.existsSync(dummyTxtPath)) fs.unlinkSync(dummyTxtPath);

  const checkE = resE.success === false && resE.samples.length === 0;
  if (checkE) {
    console.log('  ✓ TEST E PASSED: Invalid file returned explicit error and zero fake values.\n');
    passed++;
  } else {
    console.log('  ✗ TEST E FAILED\n');
    failed++;
  }

  console.log('========================================================');
  console.log(`   ACCEPTANCE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================\n');
}

runAcceptanceTests();
