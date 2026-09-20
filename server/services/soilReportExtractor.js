// server/services/soilReportExtractor.js
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { recognize } = require('tesseract.js');
const { parseSoilReportText, validateSoilExtraction } = require('./soilReportParser');

/**
 * Robustly extracts text from native PDF buffers.
 */
async function extractTextFromPdfBuffer(pdfBuffer) {
  try {
    const pdfModule = require('pdf-parse');
    if (typeof pdfModule === 'function') {
      const data = await pdfModule(pdfBuffer);
      return data.text || '';
    }
    if (pdfModule && pdfModule.PDFParse) {
      const parser = new pdfModule.PDFParse({ data: pdfBuffer });
      const result = await parser.getText();
      if (typeof result === 'string') return result;
      if (result && typeof result.text === 'string') return result.text;
    }
  } catch (err) {
    console.warn('[PDF Extract] Native text extraction notice:', err.message);
  }
  return '';
}

/**
 * Extracts embedded JPEG image streams from a PDF buffer for scanned PDFs.
 */
function extractJpegFromPdfBuffer(pdfBuffer) {
  const images = [];
  let offset = 0;
  while (offset < pdfBuffer.length) {
    const startIdx = pdfBuffer.indexOf(Buffer.from([0xFF, 0xD8, 0xFF]), offset);
    if (startIdx === -1) break;

    const endIdx = pdfBuffer.indexOf(Buffer.from([0xFF, 0xD9]), startIdx + 3);
    if (endIdx === -1) break;

    const imgBuffer = pdfBuffer.slice(startIdx, endIdx + 2);
    if (imgBuffer.length > 3000) { // Ignore small icons
      images.push(imgBuffer);
    }
    offset = endIdx + 2;
  }
  return images;
}

/**
 * Preprocesses an image buffer using sharp for optimal OCR accuracy.
 * Scales width to 2400px, converts to grayscale, and applies sharpening.
 * Operates strictly on a buffer copy without altering source files.
 */
async function preprocessImageBuffer(imageBuffer) {
  try {
    return await sharp(imageBuffer)
      .resize({ width: 2400, withoutEnlargement: false })
      .grayscale()
      .sharpen()
      .toBuffer();
  } catch (err) {
    console.warn('[Image Preprocess] Sharp processing notice:', err.message);
    return imageBuffer;
  }
}

/**
 * Performs Tesseract OCR on an image buffer.
 */
async function performOcrOnImageBuffer(imageBuffer) {
  const processedBuffer = await preprocessImageBuffer(imageBuffer);
  const result = await recognize(processedBuffer, 'eng');
  return {
    text: result && result.data ? result.data.text : '',
    confidence: result && result.data && result.data.confidence ? Math.round(result.data.confidence) : null
  };
}

/**
 * Main Canonical Entry Point for Soil Report Extraction Pipeline:
 * FILE -> PREPROCESS -> OCR/PDF TEXT -> PARSER (soilReportParser) -> VALIDATOR -> CANONICAL JSON
 *
 * @param {Buffer|string} fileInput Buffer or file path of the uploaded report.
 * @param {string} fileName Original file name.
 * @param {string} mimeType MIME type of the uploaded file.
 * @returns {Promise<Object>} Canonical extraction object.
 */
async function extractSoilReport(fileInput, fileName = '', mimeType = '') {
  let fileBuffer = null;

  if (typeof fileInput === 'string') {
    fileBuffer = fs.readFileSync(fileInput);
    if (!fileName) fileName = path.basename(fileInput);
  } else if (Buffer.isBuffer(fileInput)) {
    fileBuffer = fileInput;
  } else {
    throw new Error('Invalid file input provided to extractSoilReport.');
  }

  const ext = path.extname(fileName).toLowerCase();
  const isPdf = mimeType === 'application/pdf' || ext === '.pdf';
  const isImage = mimeType.startsWith('image/') || ['.jpg', '.jpeg', '.png'].includes(ext);

  let extractedText = '';
  let ocrUsed = false;
  let ocrConfidence = null;
  let sourceType = isPdf ? 'pdf' : (isImage ? 'image' : 'text');
  let extractionMethod = isPdf ? 'pdf_text' : (isImage ? 'ocr' : 'plain_text');

  if (isPdf) {
    extractedText = await extractTextFromPdfBuffer(fileBuffer);

    // If native PDF text is missing or lacks laboratory keywords, fallback to PDF OCR
    const hasLabKeywords = /laboratory|sample|ph|phosphorus|potassium|organic/i.test(extractedText);
    if (extractedText.length < 50 || !hasLabKeywords) {
      const embeddedJpegs = extractJpegFromPdfBuffer(fileBuffer);
      if (embeddedJpegs.length > 0) {
        let combinedOcrText = '';
        let totalConfidence = 0;
        let count = 0;
        for (const imgBuf of embeddedJpegs) {
          const ocrRes = await performOcrOnImageBuffer(imgBuf);
          combinedOcrText += '\n' + ocrRes.text;
          if (ocrRes.confidence !== null) {
            totalConfidence += ocrRes.confidence;
            count++;
          }
        }
        extractedText = combinedOcrText;
        ocrUsed = true;
        ocrConfidence = count > 0 ? Math.round(totalConfidence / count) : null;
        extractionMethod = 'pdf_ocr';
      }
    }
  } else if (isImage) {
    const ocrRes = await performOcrOnImageBuffer(fileBuffer);
    extractedText = ocrRes.text || '';
    ocrConfidence = ocrRes.confidence;
    ocrUsed = true;
    extractionMethod = 'ocr';
  } else {
    extractedText = fileBuffer.toString('utf-8');
    extractionMethod = 'plain_text';
    sourceType = 'text';
  }

  const rawTextLength = extractedText ? extractedText.length : 0;

  // Step 2 & 3: Single Source Parser Execution (soilReportParser.js)
  const { samples, parserWarnings, labRecommendations, laboratoryTableDetected } = parseSoilReportText(extractedText);

  // Step 2: Validation Stage
  const { extractionStatus, validationWarnings } = validateSoilExtraction({
    rawTextLength,
    samples,
    parserWarnings,
    laboratoryTableDetected
  });

  const warnings = [...parserWarnings, ...validationWarnings];

  // Diagnostic metadata required by pipeline specification
  const diagnostic = {
    sourceType,
    mimeType,
    fileSize: fileBuffer.length,
    extractionMethod,
    ocrUsed,
    ocrConfidence,
    rawTextLength,
    laboratoryTableDetected,
    extractionStatus,
    parserWarnings: warnings,
    rawTextPreview: extractedText ? extractedText.substring(0, 400) : ''
  };

  // Development Diagnostic Logging
  console.log('\n========================================================');
  console.log('   SOIL REPORT OCR & EXTRACTION DIAGNOSTIC');
  console.log('========================================================');
  console.log('SOURCE TYPE:               ', sourceType);
  console.log('FILE NAME:                 ', fileName);
  console.log('MIME TYPE:                 ', mimeType);
  console.log('FILE SIZE:                 ', fileBuffer.length, 'bytes');
  console.log('OCR STARTED:               ', isImage || (isPdf && ocrUsed) ? 'YES' : 'NO');
  console.log('OCR COMPLETED:             ', isImage || (isPdf && ocrUsed) ? 'YES' : 'NO');
  console.log('RAW OCR TEXT LENGTH:       ', rawTextLength);
  console.log('LABORATORY TABLE DETECTED: ', laboratoryTableDetected);
  console.log('EXTRACTION STATUS:         ', extractionStatus);
  console.log('SAMPLES EXTRACTED:         ', samples.length);
  console.log('RAW OCR TEXT PREVIEW:\n', extractedText ? extractedText.substring(0, 300) : 'EMPTY');
  console.log('========================================================\n');

  if (extractionStatus === 'OCR_FAILURE') {
    return {
      success: false,
      error: 'OCR produced zero text from report file.',
      source: { type: sourceType, method: extractionMethod },
      extractionStatus,
      samples: [],
      warnings,
      diagnostic
    };
  }

  const defaultSample = samples.length > 0 ? samples[0].soil : {
    nitrogen: null,
    phosphorus: null,
    potassium: null,
    ph: null,
    magnesium: null,
    organicMatter: null,
    organicCarbon: null,
    moisture: null
  };

  return {
    success: extractionStatus === 'COMPLETE_SUCCESS',
    source: {
      type: sourceType,
      method: extractionMethod
    },
    extractionStatus,
    samples,
    extractedSoil: defaultSample,
    labRecommendations,
    warnings,
    diagnostic
  };
}

module.exports = {
  extractSoilReport,
  extractTextFromPdfBuffer,
  preprocessImageBuffer,
  performOcrOnImageBuffer
};
