const TNAU_SOIL_URL = 'https://agritech.tnau.ac.in/agriculture/agri_soil_soiltesting.html';
const SHC_URL = 'https://soilhealth.dac.gov.in/';

function interpretSoilReport(report) {
  if (!report || !report.parameters) {
    return {
      status: 'INSUFFICIENT_DATA',
      interpretations: [],
      missingParameters: ['ph', 'ec', 'organicCarbon', 'n', 'p', 'k'],
      warnings: ['No soil measurements available.'],
    };
  }

  const p = report.parameters;
  const interpretations = [];
  const missing = [];
  const warnings = [];

  if (report.sourceType === 'IOT_SENSOR') {
    warnings.push('IoT sensor readings are not laboratory-equivalent.');
  } else if (report.sourceType === 'REGIONAL_REFERENCE') {
    warnings.push('Regional reference data is not a measured farm value.');
  }

  if (p.ph && typeof p.ph.value === 'number') {
    const ph = p.ph.value;
    const cls = ph < 6.5 ? 'Acidic' : ph <= 7.5 ? 'Neutral' : 'Alkaline';
    interpretations.push({
      parameter: 'ph',
      value: ph,
      unit: p.ph.unit,
      classification: cls,
      sourceUrl: TNAU_SOIL_URL,
      verificationStatus: 'VERIFIED_TNAU_SHC',
    });
  } else {
    missing.push('ph');
  }

  if (p.ec && typeof p.ec.value === 'number') {
    const ec = p.ec.value;
    const cls = ec < 1.0 ? 'Normal' : ec <= 2.0 ? 'Slightly Saline' : 'Saline';
    interpretations.push({
      parameter: 'ec',
      value: ec,
      unit: p.ec.unit,
      classification: cls,
      sourceUrl: SHC_URL,
      verificationStatus: 'VERIFIED_TNAU_SHC',
    });
  } else {
    missing.push('ec');
  }

  if (p.organicCarbon && typeof p.organicCarbon.value === 'number') {
    const oc = p.organicCarbon.value;
    const cls = oc < 0.5 ? 'Low' : oc <= 0.75 ? 'Medium' : 'High';
    interpretations.push({
      parameter: 'organicCarbon',
      value: oc,
      unit: p.organicCarbon.unit,
      classification: cls,
      sourceUrl: SHC_URL,
      verificationStatus: 'VERIFIED_TNAU_SHC',
    });
  } else {
    missing.push('organicCarbon');
  }

  for (const k of ['n', 'p', 'k', 'moisture']) {
    if (!p[k] || typeof p[k].value !== 'number') missing.push(k);
  }

  return {
    status: interpretations.length > 0 ? 'INTERPRETED' : 'INSUFFICIENT_DATA',
    interpretations,
    missingParameters: missing,
    warnings,
  };
}

function buildSoilContext(farmId, latestReport) {
  const interp = interpretSoilReport(latestReport);
  return {
    farmId,
    availableMeasurements: latestReport?.parameters || {},
    measurementSource: latestReport?.sourceType || null,
    dataFreshness: latestReport?.measurementDate || null,
    verifiedInterpretations: interp.interpretations,
    missingParameters: interp.missingParameters,
    dataQualityWarnings: interp.warnings,
    sourceModel: latestReport ? 'SoilReport' : null,
  };
}

function buildSoilContextFromRecord({
  farmId,
  userId = null,
  plotId = null,
  soilTestRecord = null,
  legacySoilReport = null,
}) {
  const isOwned = (rec) => {
    if (!rec) return false;
    if (rec.farmId && farmId && String(rec.farmId) !== String(farmId)) return false;
    if (userId && rec.userId && String(rec.userId) !== String(userId)) return false;
    return true;
  };

  if (soilTestRecord && isOwned(soilTestRecord)) {
    const warnings = [];
    const unitWarnings = [];
    const method = soilTestRecord.measurementMethod || 'lab_standard';
    const source = soilTestRecord.source || 'lab_report';
    const isLabEquivalent =
      method === 'lab_standard' ||
      method === 'soil_health_card' ||
      source === 'lab_report' ||
      source === 'govt_soil_health_card';

    if (source === 'iot_sensor' || method === 'iot_probe') {
      warnings.push('IoT sensor readings are not laboratory-equivalent.');
    } else if (source === 'farmer_estimate' || method === 'manual_estimate') {
      warnings.push('Farmer-estimated values are not laboratory-verified.');
    } else if (source === 'field_kit' || method === 'kit_colorimetric') {
      warnings.push('Field kit measurements are screening-level only.');
    }

    const npkUnit = soilTestRecord.npkUnit || 'kg/ha';
    if (
      npkUnit !== 'kg/ha' &&
      (typeof soilTestRecord.nitrogenKgHa === 'number' ||
        typeof soilTestRecord.phosphorusKgHa === 'number' ||
        typeof soilTestRecord.potassiumKgHa === 'number')
    ) {
      unitWarnings.push(
        `NPK unit "${npkUnit}" cannot be converted to kg/ha without soil bulk density and sampling depth.`
      );
    }

    const ecUnit = soilTestRecord.ecUnit || 'dS/m';
    const parameters = {};
    if (typeof soilTestRecord.ph === 'number') {
      parameters.ph = { value: soilTestRecord.ph, unit: 'pH' };
    }
    if (typeof soilTestRecord.ec === 'number') {
      parameters.ec = { value: soilTestRecord.ec, unit: ecUnit };
    }
    if (typeof soilTestRecord.organicCarbon === 'number') {
      parameters.organicCarbon = { value: soilTestRecord.organicCarbon, unit: '%' };
    }
    if (typeof soilTestRecord.nitrogenKgHa === 'number') {
      parameters.n = { value: soilTestRecord.nitrogenKgHa, unit: npkUnit };
    }
    if (typeof soilTestRecord.phosphorusKgHa === 'number') {
      parameters.p = { value: soilTestRecord.phosphorusKgHa, unit: npkUnit };
    }
    if (typeof soilTestRecord.potassiumKgHa === 'number') {
      parameters.k = { value: soilTestRecord.potassiumKgHa, unit: npkUnit };
    }
    if (typeof soilTestRecord.moisturePercent === 'number') {
      parameters.moisture = { value: soilTestRecord.moisturePercent, unit: '%' };
    }

    const plotApplicability = plotId
      ? soilTestRecord.plotId && String(soilTestRecord.plotId) === String(plotId)
        ? 'PLOT_SPECIFIC'
        : 'FARM_LEVEL_ONLY'
      : soilTestRecord.plotId
        ? 'PLOT_SPECIFIC'
        : 'FARM_WIDE';

    if (plotApplicability === 'FARM_LEVEL_ONLY') {
      warnings.push('Using farm-level soil test; plot-specific soil test is not recorded.');
    }

    const interp = interpretSoilReport({
      sourceType: isLabEquivalent ? 'LABORATORY_TEST' : 'IOT_SENSOR',
      parameters,
    });

    return {
      farmId,
      testId: soilTestRecord.testId || null,
      plotId: soilTestRecord.plotId || null,
      plotApplicability,
      sourceModel: 'SoilTestRecord',
      measurementSource: source,
      measurementMethod: method,
      isLabEquivalent,
      soilTexture: soilTestRecord.soilTexture || '',
      dataFreshness: soilTestRecord.sampleDate || null,
      availableMeasurements: parameters,
      verifiedInterpretations: interp.interpretations,
      missingParameters: interp.missingParameters,
      unitWarnings,
      dataQualityWarnings: [...warnings, ...unitWarnings],
    };
  }

  if (legacySoilReport && isOwned(legacySoilReport)) {
    const legacyCtx = buildSoilContext(farmId, legacySoilReport);
    return {
      ...legacyCtx,
      testId: legacySoilReport.soilReportId || null,
      plotId: null,
      plotApplicability: plotId ? 'FARM_LEVEL_ONLY' : 'FARM_WIDE',
      measurementMethod: legacySoilReport.sourceType || 'legacy_report',
      isLabEquivalent: legacySoilReport.sourceType === 'LABORATORY_TEST',
      soilTexture: '',
      unitWarnings: [],
      dataQualityWarnings: [
        ...(legacyCtx.dataQualityWarnings || []),
        'Retrieved from legacy SoilReport record.',
      ],
    };
  }

  const empty = buildSoilContext(farmId, null);
  return {
    ...empty,
    testId: null,
    plotId: null,
    plotApplicability: 'NONE',
    sourceModel: null,
    measurementMethod: null,
    isLabEquivalent: false,
    soilTexture: '',
    unitWarnings: [],
  };
}

module.exports = { interpretSoilReport, buildSoilContext, buildSoilContextFromRecord };
