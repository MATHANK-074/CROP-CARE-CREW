const scoringConfig = require('../../config/cropSuitabilityScoringConfig.json');

function buildNormalizedFarmInput({
  farm,
  soilContext,
  weatherContext = null,
  sowingMonth,
  waterAvailability = 'MEDIUM',
  overrides = {},
  zone = null,
  district = null,
  districtConflict = false,
}) {
  const rawOverrideSoil =
    typeof overrides?.soilType === 'string' && overrides.soilType.trim()
      ? overrides.soilType.trim()
      : null;
  const rawFarmSoil =
    typeof farm?.soilType === 'string' &&
    farm.soilType.trim() &&
    farm.soilType.trim().toLowerCase() !== 'unknown'
      ? farm.soilType.trim()
      : null;
  const rawTestSoil =
    typeof soilContext?.soilTexture === 'string' && soilContext.soilTexture.trim()
      ? soilContext.soilTexture.trim()
      : null;

  const soilType = rawOverrideSoil || rawFarmSoil || rawTestSoil || null;

  const rawOverrideDrainage =
    typeof overrides?.drainageCondition === 'string' && overrides.drainageCondition.trim()
      ? overrides.drainageCondition.trim().toLowerCase()
      : null;
  const rawFarmDrainage =
    typeof farm?.drainageCondition === 'string' &&
    farm.drainageCondition.trim() &&
    farm.drainageCondition.trim().toLowerCase() !== 'unknown'
      ? farm.drainageCondition.trim().toLowerCase()
      : null;
  const drainageCondition = rawOverrideDrainage || rawFarmDrainage || null;

  const hasOverridePh =
    typeof overrides?.soilPh === 'number' && Number.isFinite(overrides.soilPh);
  const testPh = soilContext?.availableMeasurements?.ph?.value;
  const hasTestPh = typeof testPh === 'number' && Number.isFinite(testPh);
  const soilPh = hasOverridePh ? overrides.soilPh : hasTestPh ? testPh : null;

  const effectiveWater = String(
    overrides?.waterAvailability || waterAvailability || 'MEDIUM'
  ).toUpperCase();
  const irrigated =
    typeof overrides?.irrigated === 'boolean'
      ? overrides.irrigated
      : effectiveWater !== 'LOW';

  const m = Number(overrides?.sowingMonth ?? sowingMonth);
  const validMonth = Number.isInteger(m) && m >= 1 && m <= 12 ? m : null;

  const tempC =
    typeof weatherContext?.tempC === 'number' && Number.isFinite(weatherContext.tempC)
      ? weatherContext.tempC
      : typeof overrides?.tempC === 'number' && Number.isFinite(overrides.tempC)
        ? overrides.tempC
        : null;

  const weatherFetchedAt = weatherContext?.fetchedAt || null;
  let weatherStale = false;
  if (weatherFetchedAt) {
    const ageHours = (Date.now() - new Date(weatherFetchedAt).getTime()) / 3_600_000;
    if (Number.isFinite(ageHours) && ageHours > scoringConfig.freshnessThresholds.staleWeatherHours) {
      weatherStale = true;
    }
  }

  let soilStale = false;
  if (soilContext?.dataFreshness) {
    const ageDays = (Date.now() - new Date(soilContext.dataFreshness).getTime()) / 86_400_000;
    if (Number.isFinite(ageDays) && ageDays > scoringConfig.freshnessThresholds.staleSoilDays) {
      soilStale = true;
    }
  }

  return {
    farmId: farm?.farmId || null,
    district,
    zone,
    districtConflict,
    soil: {
      ph: soilPh,
      phIsManual: hasOverridePh,
      texture: soilType,
      drainage: drainageCondition,
      ec: soilContext?.availableMeasurements?.ec?.value ?? null,
      n: soilContext?.availableMeasurements?.n?.value ?? null,
      p: soilContext?.availableMeasurements?.p?.value ?? null,
      k: soilContext?.availableMeasurements?.k?.value ?? null,
      npkUnit: soilContext?.availableMeasurements?.n?.unit || null,
      unitWarnings: soilContext?.unitWarnings || [],
      dataFreshness: soilContext?.dataFreshness || null,
      sourceModel: soilContext?.sourceModel || null,
      isLabEquivalent: Boolean(soilContext?.isLabEquivalent),
      soilStale,
    },
    climate: {
      tempC,
      weatherFetchedAt,
      weatherStale,
      weatherAvailable: tempC !== null,
    },
    water: {
      irrigated,
      waterAvailability: effectiveWater,
      irrigationMethod: overrides?.irrigationMethod || null,
      farmAreaAcres: farm?.standardizedAreaAcres ?? farm?.area ?? null,
    },
    season: {
      sowingMonth: validMonth,
      sowingDate: overrides?.sowingDate || null,
      seasonName: overrides?.season ? String(overrides.season).toLowerCase() : null,
    },
  };
}

function makeFactor({
  factor,
  weight,
  evaluated,
  score,
  status,
  farmerInput,
  referenceValue,
  explanation,
  sourceIds = [],
  missingData = false,
  riskSeverity = 'none',
}) {
  return {
    factor,
    weight,
    evaluated,
    score: evaluated ? score : null,
    status,
    farmerInput,
    referenceValue,
    explanation,
    sourceIds,
    missingData,
    riskSeverity,
  };
}

function evaluateSoilFactor(input, cropKb, legacyCrop) {
  const weight = scoringConfig.factorWeights.soil;
  const kbPh = cropKb?.soil_ph?.value || null;
  const kbPref = cropKb?.soil_preference?.value || null;
  const legacySoils = legacyCrop?.soilTypes || [];

  const phSources = cropKb?.soil_ph?.source_ids || [];
  const prefSources = cropKb?.soil_preference?.source_ids || [];
  const allSources = [...new Set([...phSources, ...prefSources])];

  const farmerPh = input.soil.ph;
  const farmerTex = input.soil.texture;

  if (farmerPh === null && !farmerTex) {
    return makeFactor({
      factor: 'soil',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_FARM_DATA',
      farmerInput: { ph: null, texture: null },
      referenceValue: { ph: kbPh, soilPreference: kbPref || legacySoils },
      explanation: 'Farm soil pH and soil texture are not recorded.',
      sourceIds: allSources,
      missingData: true,
      riskSeverity: 'info',
    });
  }

  let subScores = [];
  const notes = [];
  let riskSeverity = 'none';
  let phIncompatible = false;

  const riskValues = Array.isArray(cropKb?.risk_factors?.value)
    ? cropKb.risk_factors.value.map((r) => String(r).toLowerCase())
    : [];
  const hasAlkalinityRisk = riskValues.some((r) => r.includes('alkalin'));
  const hasAcidityRisk = riskValues.some((r) => r.includes('acid'));

  if (farmerPh !== null && kbPh) {
    if (farmerPh >= kbPh.min && farmerPh <= kbPh.max) {
      subScores.push(1.0);
      notes.push(`Soil pH ${farmerPh} is within documented range ${kbPh.min}-${kbPh.max}.`);
    } else {
      const documentedRejection =
        (farmerPh > kbPh.max && hasAlkalinityRisk) ||
        (farmerPh < kbPh.min && hasAcidityRisk) ||
        farmerPh < 4.0 ||
        farmerPh > 8.5;
      if (documentedRejection) {
        subScores.push(0.0);
        phIncompatible = true;
        riskSeverity = 'high';
        notes.push(`Soil pH ${farmerPh} conflicts with documented range ${kbPh.min}-${kbPh.max} and sensitivity risks.`);
      } else {
        subScores.push(0.35);
        riskSeverity = 'moderate';
        notes.push(`Soil pH ${farmerPh} is slightly outside preferred range ${kbPh.min}-${kbPh.max}; preferred ranges are not absolute rejection limits.`);
      }
    }
  } else if (farmerPh !== null && legacyCrop && typeof legacyCrop.phMin === 'number') {
    if (farmerPh >= legacyCrop.phMin && farmerPh <= legacyCrop.phMax) {
      subScores.push(0.9);
      notes.push(`Soil pH ${farmerPh} matches legacy reference ${legacyCrop.phMin}-${legacyCrop.phMax}.`);
    } else {
      subScores.push(0.3);
      riskSeverity = 'moderate';
      notes.push(
        `Soil pH ${farmerPh} is outside legacy reference ${legacyCrop.phMin}-${legacyCrop.phMax} (unverified in v1 KB).`
      );
    }
  }

  if (farmerTex) {
    const lowerTex = farmerTex.toLowerCase();
    const kbMatch =
      Array.isArray(kbPref) &&
      kbPref.some((p) =>
        p
          .toLowerCase()
          .split(/[,;]+/)
          .some((tok) => lowerTex.includes(tok.trim().split(' ').pop() || '') || tok.toLowerCase().includes(lowerTex))
      );
    const legacyMatch = legacySoils.some((s) => lowerTex.includes(s.toLowerCase()));
    if (kbMatch || legacyMatch) {
      subScores.push(1.0);
      notes.push(`Soil texture (${farmerTex}) matches documented soil preference.`);
    } else if (Array.isArray(kbPref) || legacySoils.length > 0) {
      subScores.push(0.4);
      if (riskSeverity === 'none') riskSeverity = 'moderate';
      notes.push(`Soil texture (${farmerTex}) differs from primary documented soils.`);
    }
  }

  if (subScores.length === 0) {
    return makeFactor({
      factor: 'soil',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_KB_EVIDENCE',
      farmerInput: { ph: farmerPh, texture: farmerTex },
      referenceValue: { ph: kbPh, soilPreference: kbPref },
      explanation: 'Soil thresholds are not established in knowledge base for this crop.',
      sourceIds: allSources,
      missingData: true,
      riskSeverity: 'info',
    });
  }

  const avg = subScores.reduce((a, b) => a + b, 0) / subScores.length;
  return {
    ...makeFactor({
      factor: 'soil',
      weight,
      evaluated: true,
      score: Math.round(avg * 100) / 100,
      status: phIncompatible ? 'INCOMPATIBLE' : avg >= 0.8 ? 'COMPATIBLE' : avg >= 0.4 ? 'CONDITIONAL' : 'INCOMPATIBLE',
      farmerInput: { ph: farmerPh, texture: farmerTex },
      referenceValue: { ph: kbPh || { min: legacyCrop?.phMin, max: legacyCrop?.phMax }, soilPreference: kbPref || legacySoils },
      explanation: notes.join(' '),
      sourceIds: allSources,
      missingData: farmerPh === null || !farmerTex,
      riskSeverity,
    }),
    phIncompatible,
  };
}

function evaluateClimateFactor(input, cropKb) {
  const weight = scoringConfig.factorWeights.climate;
  const kbTemp = cropKb?.temperature_c?.value || null;
  const sources = cropKb?.temperature_c?.source_ids || [];

  if (!kbTemp) {
    return makeFactor({
      factor: 'climate',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_KB_EVIDENCE',
      farmerInput: { tempC: input.climate.tempC },
      referenceValue: null,
      explanation: 'Preferred temperature range is not established in knowledge base.',
      sourceIds: sources,
      missingData: true,
      riskSeverity: 'info',
    });
  }

  if (input.climate.tempC === null) {
    return makeFactor({
      factor: 'climate',
      weight,
      evaluated: false,
      score: null,
      status: 'WEATHER_UNAVAILABLE',
      farmerInput: { tempC: null },
      referenceValue: kbTemp,
      explanation: 'Live/cached farm temperature unavailable; preferred climate range shown for reference only.',
      sourceIds: sources,
      missingData: true,
      riskSeverity: 'info',
    });
  }

  const minT = kbTemp.day ? kbTemp.day.min : kbTemp.min;
  const maxT = kbTemp.day ? kbTemp.day.max : kbTemp.max;
  const t = input.climate.tempC;
  const inRange = typeof minT === 'number' && typeof maxT === 'number' && t >= minT && t <= maxT;

  return makeFactor({
    factor: 'climate',
    weight,
    evaluated: true,
    score: inRange ? 1.0 : 0.5,
    status: inRange ? 'COMPATIBLE' : 'OUTSIDE_PREFERRED',
    farmerInput: { tempC: t, stale: input.climate.weatherStale },
    referenceValue: kbTemp,
    explanation: inRange
      ? `Current temperature (${t}°C) aligns with preferred range (${minT}-${maxT}°C).`
      : `Current temperature (${t}°C) is outside preferred optimum (${minT}-${maxT}°C); preferred ranges are not hard rejection limits.`,
    sourceIds: sources,
    missingData: false,
    riskSeverity: inRange ? 'none' : 'moderate',
  });
}

function evaluateWaterFactor(input, cropKb, legacyCrop) {
  const weight = scoringConfig.factorWeights.water;
  const windows = cropKb?.sowing_windows || [];
  const waterReqRaw = cropKb?.surface_or_crop_water_requirement_mm?.value ?? null;
  const waterReq =
    typeof waterReqRaw === 'number'
      ? waterReqRaw
      : typeof waterReqRaw?.min === 'number'
        ? waterReqRaw.min
        : null;
  const sources = [
    ...(cropKb?.surface_or_crop_water_requirement_mm?.source_ids || []),
    ...windows.flatMap((w) => w.source_ids || []),
  ];

  const supportsRainfedDirect = windows.some((w) => w.water_regime === 'rainfed');
  const supportsRainfedOrIrrigated = windows.some(
    (w) => w.water_regime === 'rainfed_or_irrigated'
  );
  const waterAvail = input.water.waterAvailability;
  const cropWaterNeed = legacyCrop?.waterNeed || (waterReq >= 1000 ? 'HIGH' : waterReq ? 'MEDIUM' : null);

  let score = 0.7;
  let status = 'COMPATIBLE';
  let riskSeverity = 'none';
  let explanation = `Water availability (${waterAvail}) evaluated against crop water profile.`;

  if (
    waterAvail === 'LOW' &&
    cropWaterNeed === 'HIGH' &&
    !supportsRainfedDirect &&
    !supportsRainfedOrIrrigated &&
    typeof waterReq === 'number' &&
    waterReq >= 1000
  ) {
    score = 0.0;
    status = 'INCOMPATIBLE';
    riskSeverity = 'high';
    explanation = `Documented surface/crop water requirement (${waterReq} mm) is incompatible with low water availability without supplemental irrigation.`;
  } else if (waterAvail === 'LOW' && cropWaterNeed === 'HIGH') {
    score = 0.4;
    status = 'CONDITIONAL';
    riskSeverity = 'moderate';
    explanation =
      'High water-need crop under low/rainfed availability; verify seasonal rainfall and cultivation method before planting.';
  } else if (waterAvail === 'LOW' && supportsRainfedDirect) {
    score = 0.9;
    status = 'COMPATIBLE';
    explanation = 'Crop has documented rainfed cultivation windows suitable for low water availability.';
  } else if (waterAvail === 'MEDIUM' && cropWaterNeed === 'HIGH') {
    score = 0.6;
    status = 'CONDITIONAL';
    riskSeverity = 'moderate';
    explanation = 'Crop has high water requirement; medium availability may require supplemental irrigation.';
  } else if (waterAvail === 'HIGH') {
    score = 1.0;
    status = 'COMPATIBLE';
    explanation = 'High water availability supports crop irrigation requirements.';
  }

  return makeFactor({
    factor: 'water',
    weight,
    evaluated: true,
    score,
    status,
    farmerInput: { waterAvailability: waterAvail, irrigated: input.water.irrigated },
    referenceValue: { waterNeed: cropWaterNeed, surfaceWaterMm: waterReq },
    explanation,
    sourceIds: [...new Set(sources)],
    missingData: false,
    riskSeverity,
  });
}

function evaluateSeasonFactor(input, cropKb) {
  const weight = scoringConfig.factorWeights.season;
  const month = input.season.sowingMonth;
  const windows = cropKb?.sowing_windows || [];
  const sources = [...new Set(windows.flatMap((w) => w.source_ids || []))];

  if (!month) {
    return makeFactor({
      factor: 'season',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_FARM_DATA',
      farmerInput: { sowingMonth: null },
      referenceValue: windows,
      explanation: 'Intended sowing month is not provided.',
      sourceIds: sources,
      missingData: true,
      riskSeverity: 'info',
    });
  }

  const regimeFilter = input.water.waterAvailability === 'LOW' ? 'rainfed' : null;
  const matchingWindows = windows.filter((w) => {
    const monthOk = Array.isArray(w.months) && w.months.includes(month);
    if (!monthOk) return false;
    if (regimeFilter && w.water_regime === 'irrigated') return false;
    return true;
  });

  const districtMatched =
    input.district &&
    matchingWindows.some((w) =>
      String(w.scope || '').toLowerCase().includes(input.district.toLowerCase())
    );

  const score = matchingWindows.length > 0 ? (districtMatched ? 1.0 : 0.9) : 0.2;
  return makeFactor({
    factor: 'season',
    weight,
    evaluated: true,
    score,
    status: matchingWindows.length > 0 ? 'COMPATIBLE' : 'OUT_OF_SEASON',
    farmerInput: { sowingMonth: month, district: input.district },
    referenceValue: windows.map((w) => ({ months: w.months, scope: w.scope, regime: w.water_regime })),
    explanation:
      matchingWindows.length > 0
        ? `Sowing month ${month} aligns with documented planting window${
            districtMatched ? ` for ${input.district}` : ''
          }.`
        : `Sowing month ${month} is outside documented planting windows.`,
    sourceIds: sources,
    missingData: false,
    riskSeverity: matchingWindows.length > 0 ? 'none' : 'moderate',
  });
}

function evaluateRegionalFactor(input, cropKb, legacyCrop) {
  const weight = scoringConfig.factorWeights.regional;
  const zone = input.zone;
  const district = input.district;
  const kbDistricts = cropKb?.documented_district_examples?.value || [];
  const legacyZones = legacyCrop?.zones || [];
  const sources = cropKb?.documented_district_examples?.source_ids || [];

  if (!zone && !district) {
    return makeFactor({
      factor: 'regional',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_FARM_DATA',
      farmerInput: { district: null, zone: null },
      referenceValue: { zones: legacyZones, districtExamples: kbDistricts },
      explanation: 'Farm district and agro-climatic zone are unresolved.',
      sourceIds: sources,
      missingData: true,
      riskSeverity: 'info',
    });
  }

  const districtMatch =
    district && kbDistricts.some((d) => d.toLowerCase() === district.toLowerCase());
  const zoneMatch = zone && legacyZones.includes(zone);

  const score = districtMatch || zoneMatch ? 1.0 : 0.35;
  return makeFactor({
    factor: 'regional',
    weight,
    evaluated: true,
    score,
    status: districtMatch || zoneMatch ? 'COMPATIBLE' : 'OUTSIDE_DOCUMENTED_ZONE',
    farmerInput: { district, zone },
    referenceValue: { zones: legacyZones, districtExamples: kbDistricts },
    explanation: districtMatch
      ? `${district} is explicitly documented for this crop.`
      : zoneMatch
        ? `${zone} agro-climatic zone is documented for this crop.`
        : `${district || zone} is not listed in documented growing zones/examples.`,
    sourceIds: sources,
    missingData: false,
    riskSeverity: districtMatch || zoneMatch ? 'none' : 'low',
  });
}

function evaluateNutrientFactor(input, cropKb) {
  const weight = scoringConfig.factorWeights.nutrient;
  const soilNpkRef = cropKb?.soil_available_npk?.value || null;

  if (!soilNpkRef) {
    return makeFactor({
      factor: 'nutrient',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_KB_EVIDENCE',
      farmerInput: {
        n: input.soil.n,
        p: input.soil.p,
        k: input.soil.k,
        unit: input.soil.npkUnit,
      },
      referenceValue: null,
      explanation:
        'Crop-specific soil-available NPK thresholds are not established in knowledge base; fertilizer rates are never compared with soil tests.',
      sourceIds: [],
      missingData: true,
      riskSeverity: input.soil.unitWarnings.length > 0 ? 'moderate' : 'info',
    });
  }

  return makeFactor({
    factor: 'nutrient',
    weight,
    evaluated: false,
    score: null,
    status: 'NOT_ASSESSED',
    farmerInput: { n: input.soil.n, p: input.soil.p, k: input.soil.k },
    referenceValue: soilNpkRef,
    explanation: 'Nutrient compatibility not assessed.',
    sourceIds: [],
    missingData: true,
  });
}

module.exports = {
  buildNormalizedFarmInput,
  evaluateSoilFactor,
  evaluateClimateFactor,
  evaluateWaterFactor,
  evaluateSeasonFactor,
  evaluateRegionalFactor,
  evaluateNutrientFactor,
};
