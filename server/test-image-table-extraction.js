const fs = require('fs');
const path = require('path');
const { extractSoilReport } = require('./services/soilReportExtractor');

async function testImageTableExtraction() {
  console.log('========================================================');
  console.log('   KRISHCARE 360 — IMAGE TABLE EXTRACTION TEST          ');
  console.log('========================================================\n');

  const targetPngPath = path.join(__dirname, 'uploads/soil-reports/soil-report-1789908403093-378907508.png');

  if (!fs.existsSync(targetPngPath)) {
    console.error('Target test image file not found at:', targetPngPath);
    process.exit(1);
  }

  const result = await extractSoilReport(targetPngPath, 'ChatGPT_Soil_Report.png', 'image/png');

  console.log('--------------------------------------------------------');
  console.log('1. RAW OCR');
  console.log('--------------------------------------------------------');
  console.log('OCR STATUS:              ', result.diagnostic.ocrUsed ? 'SUCCESS' : 'FAILED');
  console.log('RAW OCR TEXT LENGTH:     ', result.diagnostic.rawTextLength);
  console.log('RAW OCR PREVIEW:\n', result.diagnostic.rawTextPreview);

  console.log('\n--------------------------------------------------------');
  console.log('2. TABLE DETECTION');
  console.log('--------------------------------------------------------');
  console.log('LABORATORY TABLE:        ', result.diagnostic.laboratoryTableDetected ? 'DETECTED' : 'NOT DETECTED');
  console.log('EXTRACTION STATUS:       ', result.extractionStatus);

  console.log('\n--------------------------------------------------------');
  console.log('3. HEADER & DATA ROW COLUMN MAPPING');
  console.log('--------------------------------------------------------');
  console.log('Extracted Sample Count:  ', result.samples.length);
  if (result.samples.length > 0) {
    console.log('TABLE ROW:                Sample 1');
    console.log('MAPPED VALUES:');
    console.log('  pH:                     ', result.samples[0].soil.ph);
    console.log('  Nitrogen (N):           ', result.samples[0].soil.nitrogen !== null ? `${result.samples[0].soil.nitrogen} ppm` : 'null');
    console.log('  Phosphorus (P):         ', result.samples[0].soil.phosphorus !== null ? `${result.samples[0].soil.phosphorus} ppm` : 'null');
    console.log('  Potassium (K):          ', result.samples[0].soil.potassium !== null ? `${result.samples[0].soil.potassium} ppm` : 'null');
    console.log('  Magnesium (Mg):         ', result.samples[0].soil.magnesium !== null ? `${result.samples[0].soil.magnesium} ppm` : 'null (Not measured)');
    console.log('  Organic Matter (%):     ', result.samples[0].soil.organicMatter !== null ? `${result.samples[0].soil.organicMatter}%` : 'null');
    console.log('  Organic Carbon (%):     ', result.samples[0].soil.organicCarbon !== null ? `${result.samples[0].soil.organicCarbon}%` : 'null');
    console.log('  Moisture (%):           ', result.samples[0].soil.moisture !== null ? `${result.samples[0].soil.moisture}%` : 'null');
  }

  console.log('\n--------------------------------------------------------');
  console.log('4. FINAL CANONICAL JSON');
  console.log('--------------------------------------------------------');
  console.log(JSON.stringify(result, null, 2));
  console.log('========================================================\n');
}

testImageTableExtraction();
