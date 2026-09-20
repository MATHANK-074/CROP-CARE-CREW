const path = require('path');
const fs = require('fs');
const { extractSoilReport } = require('./services/soilReportExtractor');

async function runFinalPipelineVerification() {
  console.log('========================================================');
  console.log('   KRISHCARE 360 — FINAL PIPELINE VERIFICATION          ');
  console.log('========================================================\n');

  let passed = 0;
  let failed = 0;

  // 1. TEST TARGET PNG IMAGE
  const targetPngPath = path.join(__dirname, 'uploads/soil-reports/soil-report-1789908403093-378907508.png');
  console.log('--- TEST 1: Uploaded Target PNG Soil Report ---');
  if (fs.existsSync(targetPngPath)) {
    const res1 = await extractSoilReport(targetPngPath, 'ChatGPT_Soil_Report.png', 'image/png');
    console.log('  Extraction Status:        ', res1.extractionStatus);
    console.log('  Source Type:              ', res1.diagnostic.sourceType);
    console.log('  OCR Used:                 ', res1.diagnostic.ocrUsed);
    console.log('  Raw OCR Text Length:      ', res1.diagnostic.rawTextLength);
    console.log('  Laboratory Table Detected:', res1.diagnostic.laboratoryTableDetected);
    console.log('  Extracted Soil (Sample 1):', JSON.stringify(res1.extractedSoil, null, 2));

    let check1 = true;
    if (res1.extractionStatus !== 'COMPLETE_SUCCESS') { console.log('  ✗ Extraction status not COMPLETE_SUCCESS'); check1 = false; }
    if (res1.extractedSoil.nitrogen !== 18) { console.log('  ✗ Nitrogen match failed (expected 18)'); check1 = false; }
    if (res1.extractedSoil.phosphorus !== 42) { console.log('  ✗ Phosphorus match failed (expected 42)'); check1 = false; }
    if (res1.extractedSoil.potassium !== 8) { console.log('  ✗ Potassium match failed (expected 8)'); check1 = false; }
    if (res1.extractedSoil.ph !== 6.4) { console.log('  ✗ pH match failed (expected 6.4)'); check1 = false; }
    if (res1.extractedSoil.magnesium !== null) { console.log('  ✗ Magnesium should be null'); check1 = false; }
    if (res1.extractedSoil.organicMatter !== 1.9) { console.log('  ✗ Organic Matter match failed (expected 1.9)'); check1 = false; }
    if (res1.extractedSoil.organicCarbon !== 1.1) { console.log('  ✗ Organic Carbon match failed (expected 1.1)'); check1 = false; }
    if (res1.extractedSoil.moisture !== 22) { console.log('  ✗ Moisture match failed (expected 22)'); check1 = false; }

    if (check1) {
      console.log('  ✓ TEST 1 PASSED: All expected target image values match accurately!\n');
      passed++;
    } else {
      console.log('  ✗ TEST 1 FAILED\n');
      failed++;
    }
  } else {
    console.log('  Notice: Target PNG path not found at', targetPngPath);
    failed++;
  }

  // 2. TEST LAG SAMPLE PDF REGRESSION
  const targetPdfPath = path.join(__dirname, 'uploads/soil-reports/soil-report-1789841202721-609628359.pdf');
  console.log('--- TEST 2: Lag Sample PDF Report Regression ---');
  if (fs.existsSync(targetPdfPath)) {
    const res2 = await extractSoilReport(targetPdfPath, 'lag_sample.pdf', 'application/pdf');
    console.log('  Extraction Status:        ', res2.extractionStatus);
    console.log('  Samples Count:            ', res2.samples.length);
    console.log('  Sample 1:', JSON.stringify(res2.samples[0] ? res2.samples[0].soil : {}, null, 2));
    console.log('  Sample 2:', JSON.stringify(res2.samples[1] ? res2.samples[1].soil : {}, null, 2));

    let check2 = true;
    if (res2.samples.length !== 2) { console.log('  ✗ Multi-sample count should be 2'); check2 = false; }
    const s1 = res2.samples[0] ? res2.samples[0].soil : {};
    const s2 = res2.samples[1] ? res2.samples[1].soil : {};
    if (s1.phosphorus !== 10 || s1.potassium !== 34 || s1.ph !== 5.9 || s1.organicMatter !== 1.9) {
      console.log('  ✗ Sample 1 values mismatch'); check2 = false;
    }
    if (s2.phosphorus !== 25 || s2.potassium !== 45 || s2.ph !== 6.2 || s2.organicMatter !== 3.1) {
      console.log('  ✗ Sample 2 values mismatch'); check2 = false;
    }
    if (s1.nitrogen !== null || s1.magnesium !== null) {
      console.log('  ✗ Sample 1 N / Mg should be null'); check2 = false;
    }

    if (check2) {
      console.log('  ✓ TEST 2 PASSED: PDF multi-sample regression test passed!\n');
      passed++;
    } else {
      console.log('  ✗ TEST 2 FAILED\n');
      failed++;
    }
  } else {
    console.log('  Notice: Target PDF path not found at', targetPdfPath);
    failed++;
  }

  console.log('========================================================');
  console.log(`   SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================\n');
}

runFinalPipelineVerification();
