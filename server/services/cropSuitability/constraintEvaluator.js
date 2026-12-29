function evaluateConstraintsAndRisks({ input, cropKb, legacyCrop, factors }) {
  const criticalConstraints = [];
  const manageableRisks = [];
  const missingInformation = [];

  const riskValues = Array.isArray(cropKb?.risk_factors?.value)
    ? cropKb.risk_factors.value.map((r) => String(r).toLowerCase())
    : [];
  const waterloggingSensitive =
    riskValues.some((r) => r.includes('waterlogging')) ||
    Boolean(legacyCrop?.requiresGoodDrainage);

  // 1. Waterlogging / drainage constraint
  if (input.soil.drainage === 'poor' && waterloggingSensitive) {
    criticalConstraints.push({
      code: 'WATERLOGGING_CONSTRAINT',
      severity: 'critical',
      message: 'Poor soil drainage conflicts with documented waterlogging sensitivity.',
    });
  } else if (!input.soil.drainage && waterloggingSensitive) {
    missingInformation.push('drainageCondition');
  }

  // 2. Inadequate irrigation constraint
  const waterFactor = factors.find((f) => f.factor === 'water');
  if (waterFactor?.status === 'INCOMPATIBLE') {
    criticalConstraints.push({
      code: 'INADEQUATE_IRRIGATION',
      severity: 'critical',
      message: waterFactor.explanation,
    });
  } else if (waterFactor?.status === 'CONDITIONAL') {
    manageableRisks.push({
      code: 'SUPPLEMENTAL_IRRIGATION_NEEDED',
      severity: 'moderate',
      message: waterFactor.explanation,
    });
  }

  // 3. Soil pH incompatibility
  const soilFactor = factors.find((f) => f.factor === 'soil');
  if (soilFactor?.status === 'INCOMPATIBLE') {
    criticalConstraints.push({
      code: 'SOIL_PH_INCOMPATIBLE',
      severity: 'critical',
      message: soilFactor.explanation,
    });
  } else if (soilFactor?.status === 'CONDITIONAL') {
    manageableRisks.push({
      code: 'SOIL_TEXTURE_SUBOPTIMAL',
      severity: 'moderate',
      message: soilFactor.explanation,
    });
  }

  if (input.soil.ph === null) missingInformation.push('soil_ph');
  if (!input.soil.texture) missingInformation.push('soilType');

  // 4. Out-of-season planting (manageable risk unless critical)
  const seasonFactor = factors.find((f) => f.factor === 'season');
  if (seasonFactor?.status === 'OUT_OF_SEASON') {
    manageableRisks.push({
      code: 'OUT_OF_SEASON_PLANTING',
      severity: 'moderate',
      message: seasonFactor.explanation,
    });
  } else if (seasonFactor?.status === 'MISSING_FARM_DATA') {
    missingInformation.push('sowingMonth');
  }

  // 5. Extreme temperature risk (preferred climate is NOT a hard rejection boundary)
  const climateFactor = factors.find((f) => f.factor === 'climate');
  if (climateFactor?.status === 'OUTSIDE_PREFERRED') {
    manageableRisks.push({
      code: 'OUTSIDE_PREFERRED_TEMPERATURE',
      severity: 'moderate',
      message: climateFactor.explanation,
    });
  } else if (climateFactor?.status === 'WEATHER_UNAVAILABLE') {
    missingInformation.push('weather_temperature');
  }

  // 6. Stale soil / weather / units / conflicting evidence
  if (input.soil.soilStale) {
    manageableRisks.push({
      code: 'STALE_SOIL_RECORD',
      severity: 'low',
      message: 'Latest soil test is older than 365 days; re-testing is recommended.',
    });
  }
  if (input.climate.weatherAvailable && input.climate.weatherStale) {
    manageableRisks.push({
      code: 'STALE_WEATHER_DATA',
      severity: 'low',
      message: 'Cached weather data is older than 24 hours.',
    });
  }
  if (input.soil.unitWarnings.length > 0) {
    manageableRisks.push({
      code: 'INCOMPATIBLE_NUTRIENT_UNITS',
      severity: 'low',
      message: input.soil.unitWarnings.join(' '),
    });
  }
  if (cropKb?.conflicting_season_evidence) {
    manageableRisks.push({
      code: 'CONFLICTING_SEASON_EVIDENCE',
      severity: 'low',
      message:
        cropKb.conflicting_season_evidence.context ||
        'Conflicting regional sowing calendars exist; verify local district window.',
    });
  }

  return {
    criticalConstraints,
    manageableRisks,
    missingInformation: [...new Set(missingInformation)],
  };
}

module.exports = { evaluateConstraintsAndRisks };
