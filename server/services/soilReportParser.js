// server/services/soilReportParser.js

/**
 * Helper to detect header column order dynamically from a table header line.
 */
function detectHeaderColumns(headerLine) {
  const terms = [
    { key: 'ph', regex: /\bph\b/i },
    { key: 'nitrogen', regex: /\bnitrogen\b|\b\(n\)\b/i },
    { key: 'phosphorus', regex: /\bphosphorus\b|\b\(p\)\b|\[p\]|\bp\b/i },
    { key: 'potassium', regex: /\bpotassium\b|\b\(k\)\b|\[k\]|\bk\b/i },
    { key: 'magnesium', regex: /\bmagnesium\b|\b\(mg\)\b|\bmg\b/i },
    { key: 'organicMatter', regex: /\borganic\s*matter\b|\bom\b/i },
    { key: 'organicCarbon', regex: /\borganic\s*carbon\b|\boc\b/i },
    { key: 'moisture', regex: /\bmoisture\b/i }
  ];

  const found = [];
  const lowerHeader = headerLine.toLowerCase();
  for (const t of terms) {
    const m = headerLine.match(t.regex);
    if (m && m.index !== undefined) {
      if (t.key === 'phosphorus' && lowerHeader.includes('ph') && m.index === lowerHeader.indexOf('ph') + 1) {
        continue;
      }
      found.push({ key: t.key, idx: m.index });
    }
  }

  found.sort((a, b) => a.idx - b.idx);
  return found.map(f => f.key);
}

/**
 * Validates agronomic soil parameters against realistic bounds.
 */
function validateSoilParameters(soil) {
  const warnings = [];
  if (soil.ph !== null && (soil.ph < 3.0 || soil.ph > 11.0)) {
    warnings.push(`pH value (${soil.ph}) out of expected agronomic range (3.0 - 11.0).`);
  }
  if (soil.nitrogen !== null && (soil.nitrogen < 0 || soil.nitrogen > 2000)) {
    warnings.push(`Nitrogen value (${soil.nitrogen} ppm) out of expected range (0 - 2000 ppm).`);
  }
  if (soil.phosphorus !== null && (soil.phosphorus < 0 || soil.phosphorus > 2000)) {
    warnings.push(`Phosphorus value (${soil.phosphorus} ppm) out of expected range (0 - 2000 ppm).`);
  }
  if (soil.potassium !== null && (soil.potassium < 0 || soil.potassium > 3000)) {
    warnings.push(`Potassium value (${soil.potassium} ppm) out of expected range (0 - 3000 ppm).`);
  }
  if (soil.organicMatter !== null && (soil.organicMatter < 0 || soil.organicMatter > 50)) {
    warnings.push(`Organic matter value (${soil.organicMatter}%) out of expected range (0 - 50%).`);
  }
  if (soil.organicCarbon !== null && (soil.organicCarbon < 0 || soil.organicCarbon > 30)) {
    warnings.push(`Organic carbon value (${soil.organicCarbon}%) out of expected range (0 - 30%).`);
  }
  if (soil.moisture !== null && (soil.moisture < 0 || soil.moisture > 100)) {
    warnings.push(`Moisture value (${soil.moisture}%) out of expected range (0 - 100%).`);
  }
  return warnings;
}

/**
 * PARSER LAYER 1: Structured Minnesota Soil Testing Laboratory Report Parser.
 * Handles formats like:
 * University of Minnesota Soil Testing Laboratory
 * Row: `1 Medium 3.0 7.6 6 4 75`
 */
function parseMinnesotaLabReport(textContent) {
  if (!/University of Minnesota|Olsen\s*Phosphorus/i.test(textContent)) {
    return null;
  }

  const samples = [];
  const lines = textContent.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let inLabTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (/RECOMMENDATIONS/i.test(line) && !/SOIL TEST RESULTS/i.test(line)) {
      inLabTable = false;
      continue;
    }

    if (/SOIL TEST RESULTS|Sample\/|\bOrganic\s*Matter\s*%/i.test(line)) {
      inLabTable = true;
    }

    // Match Minnesota result row: `1 Medium 3.0 7.6 6 4 75` or `Sample 1 Medium 3.0 7.6 ...`
    // Captures: SampleNum Texture OM pH OlsenP BrayP K
    const rowMatch = line.match(/^(?:sample\s*)?([1-9]\d*)\s+(coarse|medium|fine|[cmf])\s+(\d+\.\d+|\d+)\s+(\d+\.\d+|\d+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)/i);

    if (rowMatch) {
      const sNum = parseInt(rowMatch[1], 10);
      const texture = rowMatch[2];
      const om = parseFloat(rowMatch[3]);
      const phVal = parseFloat(rowMatch[4]);
      const olsenP = parseFloat(rowMatch[5]);
      const brayP = parseFloat(rowMatch[6]);
      const kVal = parseFloat(rowMatch[7]);

      samples.push({
        sampleNumber: sNum,
        soil: {
          nitrogen: null,
          phosphorus: olsenP,
          phosphorusMethod: 'Olsen',
          phosphorusOlsen: olsenP,
          phosphorusBray1: brayP,
          potassium: kVal,
          ph: phVal,
          magnesium: null,
          organicMatter: om,
          organicCarbon: null,
          moisture: null,
          texture: texture
        }
      });
    }
  }

  if (samples.length === 0) return null;

  return {
    samples,
    parserWarnings: [
      "Nitrogen was not reported in the laboratory analysis.",
      "Magnesium was not reported in the laboratory analysis."
    ],
    labRecommendations: {
      limestone: null,
      targetPh: null,
      magnesium: null,
      cropContext: "Vegetables / Field Crops"
    },
    laboratoryTableDetected: true,
    formatName: "MINNESOTA_LAB_REPORT"
  };
}

/**
 * PARSER LAYER 2: Standard Multi-Column Laboratory Table Parser.
 * Handles Wisconsin `lag_sample.pdf` and standard laboratory analysis tables.
 */
function parseStandardLabTable(textContent) {
  const samples = [];
  const parserWarnings = [];

  const lines = textContent.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let currentDetectedColumns = ['ph', 'nitrogen', 'phosphorus', 'potassium', 'magnesium', 'organicMatter', 'organicCarbon', 'moisture'];
  let inLabTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (/RECOMMENDATIONS|INTERPRETATIONS/i.test(line)) {
      inLabTable = false;
      continue;
    }

    if (/LABORATORY ANALYSIS/i.test(line) && !/INTERPRETATIONS/i.test(line)) {
      inLabTable = true;
    }

    // Header column detection
    if (/pH|Nitrogen|Phosphorus|Potassium|Organic|Moisture|\bP\b|\bK\b|\bOM\b/i.test(line)) {
      const cols = detectHeaderColumns(line);
      if (cols.length >= 3) {
        currentDetectedColumns = cols;
        inLabTable = true;
        continue;
      }
    }

    // Parse sample row if inside lab table
    if (inLabTable) {
      const sampleMatch = line.match(/^(?:sample\s*)?([1-9]\d*)\b/i);
      if (sampleMatch) {
        const sNum = parseInt(sampleMatch[1], 10);
        const restOfLine = line.substring(sampleMatch[0].length);

        const tokens = [];
        const tokenRegex = /(not\s*measured|not\s*reported|n\/a|-|\d+\.\d+|\d+)/gi;
        let tok;
        while ((tok = tokenRegex.exec(restOfLine)) !== null) {
          tokens.push(tok[0]);
        }

        if (tokens.length >= 3) {
          const soilObj = {
            nitrogen: null,
            phosphorus: null,
            potassium: null,
            ph: null,
            magnesium: null,
            organicMatter: null,
            organicCarbon: null,
            moisture: null
          };

          for (let colIdx = 0; colIdx < Math.min(tokens.length, currentDetectedColumns.length); colIdx++) {
            const colName = currentDetectedColumns[colIdx];
            const rawTok = tokens[colIdx];

            if (/not\s*measured|not\s*reported|n\/a|-/i.test(rawTok)) {
              soilObj[colName] = null;
            } else {
              let val = parseFloat(rawTok);
              if (!isNaN(val)) {
                if (colName === 'organicCarbon' && val > 5.0 && val <= 50.0) {
                  val = parseFloat((val / 10).toFixed(1));
                }
                if (colName === 'organicMatter' && val > 15.0 && val <= 100.0) {
                  val = parseFloat((val / 10).toFixed(1));
                }
                soilObj[colName] = val;
              }
            }
          }

          if (soilObj.ph !== null || soilObj.phosphorus !== null || soilObj.potassium !== null) {
            if (!samples.some(s => s.sampleNumber === sNum)) {
              samples.push({
                sampleNumber: sNum,
                soil: soilObj
              });
            }
          }
        }
      }
    }
  }

  if (samples.length === 0) return null;

  return {
    samples,
    parserWarnings,
    laboratoryTableDetected: true,
    formatName: "STANDARD_LAB_TABLE"
  };
}

/**
 * PARSER LAYER 3: Key-Value Regex Fallback Parser.
 */
function parseKeyValueReport(textContent) {
  let ph = null, phosphorus = null, potassium = null, organicMatter = null;
  let nitrogen = null, magnesium = null, organicCarbon = null, moisture = null;

  let analysisSection = textContent;
  const interpIdx = textContent.search(/LABORATORY ANALYSIS INTERPRETATIONS|RECOMMENDATIONS/i);
  if (interpIdx !== -1) {
    analysisSection = textContent.substring(0, interpIdx);
  }

  const phMatch = analysisSection.match(/(?:soil\s*ph|\bph\b)\s*[:=]?\s*(\d+\.\d+|\d+)/i);
  if (phMatch) {
    const val = parseFloat(phMatch[1]);
    if (val >= 3.0 && val <= 10.0) ph = val;
  }

  const nMatch = analysisSection.match(/(?:nitrogen\s*\(n\)|\bnitrogen\b|\bno3-n\b)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (nMatch && !/not measured|not reported/i.test(nMatch[0])) {
    const val = parseFloat(nMatch[1]);
    if (val >= 0 && val <= 1000) nitrogen = val;
  }

  const pMatch = analysisSection.match(/(?:phosphorus\s*\(p\)|\bphosphorus\b|\bp\s*\(ppm\))\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (pMatch) {
    const val = parseFloat(pMatch[1]);
    if (val >= 0 && val <= 1000) phosphorus = val;
  }

  const kMatch = analysisSection.match(/(?:potassium\s*\(k\)|\bpotassium\b|\bk\s*\(ppm\))\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (kMatch) {
    const val = parseFloat(kMatch[1]);
    if (val >= 0 && val <= 2000) potassium = val;
  }

  const mgMatch = analysisSection.match(/(?:magnesium\s*\(mg\)|\bmagnesium\b)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (mgMatch && !/not measured|not reported/i.test(mgMatch[0])) {
    const val = parseFloat(mgMatch[1]);
    if (val >= 0 && val <= 2000) magnesium = val;
  }

  const omMatch = analysisSection.match(/(?:organic\s*matter|\bom\b)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (omMatch) {
    const val = parseFloat(omMatch[1]);
    if (val >= 0 && val <= 30) organicMatter = val;
  }

  const ocMatch = analysisSection.match(/(?:organic\s*carbon|\boc\b)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (ocMatch) {
    const val = parseFloat(ocMatch[1]);
    if (val >= 0 && val <= 30) organicCarbon = val;
  }

  const moistureMatch = analysisSection.match(/(?:moisture)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (moistureMatch) {
    const val = parseFloat(moistureMatch[1]);
    if (val >= 0 && val <= 100) moisture = val;
  }

  if (ph !== null || phosphorus !== null || potassium !== null || organicMatter !== null) {
    return {
      samples: [{
        sampleNumber: 1,
        soil: { nitrogen, phosphorus, potassium, ph, magnesium, organicMatter, organicCarbon, moisture }
      }],
      parserWarnings: [],
      laboratoryTableDetected: false,
      formatName: "KEY_VALUE_REGEX"
    };
  }

  return null;
}

/**
 * Layered Orchestrator for parsing soil report text.
 * Executes parsers in strict priority order.
 */
function parseSoilReportText(textContent) {
  const labRecommendations = {
    limestone: null,
    targetPh: null,
    magnesium: null,
    cropContext: null,
    recommendationsText: null
  };

  if (!textContent || typeof textContent !== 'string' || textContent.trim().length === 0) {
    return {
      samples: [],
      parserWarnings: ["Raw text content is empty."],
      labRecommendations,
      laboratoryTableDetected: false
    };
  }

  // Separate Recommendations extraction if present
  const recHeaderMatch = textContent.match(/(?:laboratory recommendation|lab recommendation|recommendation[s]?|lime to apply)/i);
  if (recHeaderMatch) {
    const recText = textContent.substring(recHeaderMatch.index);
    labRecommendations.recommendationsText = recText.substring(0, 300);

    const limeMatch = recText.match(/(?:lime to apply|limestone)\s*[:=]?\s*([^\n\r]+)/i);
    if (limeMatch) labRecommendations.limestone = limeMatch[1].trim();

    const targetPhMatch = recText.match(/(?:target\s*ph)\s*[:=]?\s*(\d+\.\d+|\d+)/i);
    if (targetPhMatch) labRecommendations.targetPh = parseFloat(targetPhMatch[1]);
  }

  // LAYER 1: Minnesota Structured Laboratory Report Parser
  const mnResult = parseMinnesotaLabReport(textContent);
  if (mnResult && mnResult.samples.length > 0) {
    return {
      ...mnResult,
      labRecommendations: { ...labRecommendations, ...mnResult.labRecommendations }
    };
  }

  // LAYER 2: Standard Multi-Column Laboratory Table Parser
  const stdResult = parseStandardLabTable(textContent);
  if (stdResult && stdResult.samples.length > 0) {
    return {
      ...stdResult,
      labRecommendations
    };
  }

  // LAYER 3: Key-Value Fallback Parser
  const kvResult = parseKeyValueReport(textContent);
  if (kvResult && kvResult.samples.length > 0) {
    return {
      ...kvResult,
      labRecommendations
    };
  }

  // Failed to parse
  return {
    samples: [],
    parserWarnings: ["Could not reliably extract soil test values from this report format."],
    labRecommendations,
    laboratoryTableDetected: /laboratory analysis|soil test/i.test(textContent)
  };
}

/**
 * Validation Stage.
 * Evaluates raw OCR text length and parsed samples, returning extraction status:
 * - OCR_FAILURE: ocrTextLength === 0
 * - PARSER_FAILURE: ocrTextLength > 0 but samples === 0
 * - VALIDATION_FAILURE: samples > 0 but values out of agronomic bounds
 * - COMPLETE_SUCCESS: valid samples extracted and within bounds
 */
function validateSoilExtraction({ rawTextLength, samples, parserWarnings, laboratoryTableDetected }) {
  if (rawTextLength === 0) {
    return {
      extractionStatus: 'OCR_FAILURE',
      validationWarnings: ['OCR produced zero text length.']
    };
  }

  if (!samples || samples.length === 0) {
    return {
      extractionStatus: 'PARSER_FAILURE',
      validationWarnings: ['Unable to reliably extract soil test values from this report format. Please review or enter the values manually.']
    };
  }

  const validationWarnings = [];
  for (const sample of samples) {
    const sWarns = validateSoilParameters(sample.soil);
    validationWarnings.push(...sWarns);
  }

  if (validationWarnings.length > 0) {
    return {
      extractionStatus: 'VALIDATION_FAILURE',
      validationWarnings
    };
  }

  return {
    extractionStatus: 'COMPLETE_SUCCESS',
    validationWarnings: []
  };
}

module.exports = {
  parseSoilReportText,
  parseMinnesotaLabReport,
  parseStandardLabTable,
  parseKeyValueReport,
  validateSoilParameters,
  validateSoilExtraction,
  detectHeaderColumns
};
