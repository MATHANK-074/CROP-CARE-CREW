const defaultKnowledgeBase = require('./krishiguard_crop_knowledge_v1.json');
const defaultScoringConfig = require('./cropSuitabilityScoringConfig.json');
const districtMapping = require('./districtAgroClimaticMapping.json');
const legacyCrops = require('./tnBatch1Crops.json');

const KNOWLEDGE_BASE_VERSION = `krishiguard_crop_knowledge_v${defaultKnowledgeBase.schema_version}`;
const SCORING_CONFIG_VERSION = defaultScoringConfig.configVersion;

const CROP_ALIASES = {
  turmeric: 'turmeric',
  manjal: 'turmeric',
  'curcuma longa': 'turmeric',
  sugarcane: 'sugarcane',
  karumbu: 'sugarcane',
  'saccharum officinarum': 'sugarcane',
  groundnut: 'groundnut',
  peanut: 'groundnut',
  nilakadalai: 'groundnut',
  'arachis hypogaea': 'groundnut',
  rice: 'rice',
  paddy: 'rice',
  'rice / paddy': 'rice',
  nel: 'rice',
  'oryza sativa': 'rice',
  maize: 'maize',
  corn: 'maize',
  makkacholam: 'maize',
  'zea mays': 'maize',
  sorghum: 'sorghum',
  cholam: 'sorghum',
  jowar: 'sorghum',
  'sorghum bicolor': 'sorghum',
  pearl_millet: 'pearl_millet',
  'pearl millet': 'pearl_millet',
  cumbu: 'pearl_millet',
  kambu: 'pearl_millet',
  bajra: 'pearl_millet',
  'pennisetum glaucum': 'pearl_millet',
  'cenchrus americanus': 'pearl_millet',
  finger_millet: 'finger_millet',
  'finger millet': 'finger_millet',
  'finger millet / ragi': 'finger_millet',
  ragi: 'finger_millet',
  kelvaragu: 'finger_millet',
  kezhvaragu: 'finger_millet',
  'eleusine coracana': 'finger_millet',
  little_millet: 'little_millet',
  'little millet': 'little_millet',
  samai: 'little_millet',
  'panicum sumatrense': 'little_millet',
  foxtail_millet: 'foxtail_millet',
  'foxtail millet': 'foxtail_millet',
  thinai: 'foxtail_millet',
  tenai: 'foxtail_millet',
  'setaria italica': 'foxtail_millet',
  kodo_millet: 'kodo_millet',
  'kodo millet': 'kodo_millet',
  varagu: 'kodo_millet',
  'paspalum scrobiculatum': 'kodo_millet',
  barnyard_millet: 'barnyard_millet',
  'barnyard millet': 'barnyard_millet',
  kudiraivali: 'barnyard_millet',
  kuthiraivali: 'barnyard_millet',
  'echinochloa frumentacea': 'barnyard_millet',
};

const TRACKED_EVIDENCE_FIELDS = [
  'temperature_c',
  'rainfall_mm',
  'soil_ph',
  'soil_preference',
  'surface_or_crop_water_requirement_mm',
  'risk_factors',
  'documented_district_examples',
  'soil_available_npk',
  'fertilizer_dose_npk',
  'relative_humidity_percent',
  'soil_moisture_sensor_threshold_percent',
];

const DISTRICT_ALIASES = {
  trichy: 'Tiruchirappalli',
  tiruchy: 'Tiruchirappalli',
  tiruchirapalli: 'Tiruchirappalli',
  tuticorin: 'Thoothukudi',
  thoothukkudi: 'Thoothukudi',
  kanniyakumari: 'Kanyakumari',
  sivagangai: 'Sivaganga',
  viluppuram: 'Villupuram',
  thiruvallur: 'Tiruvallur',
  thiruvannamalai: 'Tiruvannamalai',
  thiruvarur: 'Tiruvarur',
  kancheepuram: 'Kanchipuram',
  ooty: 'Nilgiris',
  udhagamandalam: 'Nilgiris',
  'the nilgiris': 'Nilgiris',
};

const SEASON_MONTHS = {
  kharif: [6, 7, 8, 9],
  rabi: [10, 11, 12, 1, 2],
  summer: [3, 4, 5],
  perennial: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
};

function getAllCrops(kb = defaultKnowledgeBase) {
  return [...(kb?.crops || [])];
}

function getCropById(cropId, kb = defaultKnowledgeBase) {
  if (!cropId || typeof cropId !== 'string') return null;
  const normalized = cropId.trim().toLowerCase();
  return (kb?.crops || []).find((c) => c.crop_id === normalized) || null;
}

function getCropByAlias(alias, kb = defaultKnowledgeBase) {
  if (!alias || typeof alias !== 'string') return null;
  const key = alias.trim().toLowerCase();
  if (CROP_ALIASES[key]) return getCropById(CROP_ALIASES[key], kb);
  return (
    (kb?.crops || []).find(
      (c) =>
        c.crop_id.toLowerCase() === key ||
        c.name.en.toLowerCase() === key ||
        c.name.ta.toLowerCase() === key ||
        c.scientific_name.toLowerCase() === key
    ) || null
  );
}

function getCropVarieties(cropId, kb = defaultKnowledgeBase) {
  const crop = getCropById(cropId, kb);
  if (!crop) return null;
  return {
    cropId: crop.crop_id,
    varieties: crop.varieties || [],
    varietyExamples: crop.variety_examples?.value || [],
    referenceDuration: crop.reference_crop_duration || null,
  };
}

function getCropSeason(cropId, { district = null, waterRegime = null } = {}, kb = defaultKnowledgeBase) {
  const crop = getCropById(cropId, kb);
  if (!crop) return null;

  let windows = [...(crop.sowing_windows || [])];
  if (waterRegime) {
    const wr = String(waterRegime).trim().toLowerCase();
    windows = windows.filter(
      (w) =>
        w.water_regime === wr ||
        w.water_regime === 'rainfed_or_irrigated' ||
        w.water_regime === 'unspecified'
    );
  }
  if (district) {
    const dLower = String(district).trim().toLowerCase();
    const matched = windows.filter((w) => String(w.scope || '').toLowerCase().includes(dLower));
    if (matched.length > 0) windows = matched;
  }

  return {
    cropId: crop.crop_id,
    sowingWindows: windows,
    allWindows: crop.sowing_windows || [],
    documentedDistrictExamples: crop.documented_district_examples?.value || null,
    conflictingSeasonEvidence: crop.conflicting_season_evidence || null,
  };
}

function getCropEvidence(cropId, kb = defaultKnowledgeBase) {
  const crop = getCropById(cropId, kb);
  if (!crop) return null;
  const sourceIds = new Set();
  for (const w of crop.sowing_windows || []) {
    for (const sid of w.source_ids || []) sourceIds.add(sid);
  }
  for (const v of crop.varieties || []) {
    for (const sid of v.source_ids || []) sourceIds.add(sid);
  }
  for (const key of Object.keys(crop)) {
    const val = crop[key];
    if (val && typeof val === 'object' && Array.isArray(val.source_ids)) {
      for (const sid of val.source_ids) sourceIds.add(sid);
    }
  }
  const resolvedSources = [];
  const invalidSourceIds = [];
  for (const sid of sourceIds) {
    if (kb.sources?.[sid]) resolvedSources.push({ id: sid, ...kb.sources[sid] });
    else invalidSourceIds.push(sid);
  }
  return {
    cropId: crop.crop_id,
    datasetStatus: kb.dataset_status,
    schemaVersion: kb.schema_version,
    sources: resolvedSources,
    invalidSourceIds,
  };
}

function getCropRequirements(cropId, kb = defaultKnowledgeBase) {
  const crop = getCropById(cropId, kb);
  if (!crop) return null;
  const missingFields = TRACKED_EVIDENCE_FIELDS.filter((f) => crop[f]?.value === null);
  return {
    cropId: crop.crop_id,
    name: crop.name,
    scientificName: crop.scientific_name,
    category: crop.category,
    temperature: crop.temperature_c,
    rainfall: crop.rainfall_mm,
    soilPh: crop.soil_ph,
    soilPreference: crop.soil_preference,
    waterRequirementMm: crop.surface_or_crop_water_requirement_mm,
    riskFactors: crop.risk_factors,
    soilAvailableNpk: crop.soil_available_npk,
    informationalFertilizerExamples: crop.fertilizer_dose_npk,
    relativeHumidityPercent: crop.relative_humidity_percent,
    soilMoistureSensorThresholdPercent: crop.soil_moisture_sensor_threshold_percent,
    missingFields,
  };
}

function getKnowledgeCoverage(kb = defaultKnowledgeBase) {
  const perCrop = (kb?.crops || []).map((crop) => {
    const present = [];
    const missing = [];
    for (const f of TRACKED_EVIDENCE_FIELDS) {
      if (crop[f]?.value !== null && crop[f]?.value !== undefined) present.push(f);
      else missing.push(f);
    }
    return {
      cropId: crop.crop_id,
      name: crop.name,
      presentFields: present,
      missingFields: missing,
      hasConflictingEvidence: Boolean(crop.conflicting_season_evidence),
      sowingWindowCount: (crop.sowing_windows || []).length,
      varietyCount: (crop.varieties || []).length,
    };
  });
  return {
    schemaVersion: kb?.schema_version || 'unknown',
    datasetStatus: kb?.dataset_status || 'unknown',
    region: kb?.region || 'Tamil Nadu, India',
    totalCrops: (kb?.crops || []).length,
    totalSources: Object.keys(kb?.sources || {}).length,
    trackedFields: TRACKED_EVIDENCE_FIELDS,
    perCrop,
  };
}

function validateKnowledgeBase(kb = defaultKnowledgeBase) {
  const errors = [];
  const warnings = [];
  const seenIds = new Set();

  if (!kb || typeof kb !== 'object') {
    return { valid: false, errors: ['Knowledge base must be an object'], warnings: [], stats: { cropCount: 0, sourceCount: 0 } };
  }
  if (!kb.schema_version) errors.push('Missing schema_version');
  if (!Array.isArray(kb.crops) || kb.crops.length !== 12) {
    errors.push(`Expected 12 crops, found ${kb.crops?.length ?? 0}`);
  }
  for (const crop of kb.crops || []) {
    if (!crop.crop_id) {
      errors.push('Crop missing crop_id');
      continue;
    }
    if (seenIds.has(crop.crop_id)) errors.push(`Duplicate crop_id: ${crop.crop_id}`);
    seenIds.add(crop.crop_id);
    if (!crop.name?.en || !crop.name?.ta || !crop.scientific_name) {
      errors.push(`Incomplete identity names for ${crop.crop_id}`);
    }
    for (const w of crop.sowing_windows || []) {
      if (!Array.isArray(w.months) || w.months.some((m) => !Number.isInteger(m) || m < 1 || m > 12)) {
        errors.push(`Invalid sowing months in ${crop.crop_id}`);
      }
      for (const sid of w.source_ids || []) {
        if (!kb.sources?.[sid]) errors.push(`Invalid source_id ${sid} in ${crop.crop_id}`);
      }
    }
    if (crop.soil_ph?.value) {
      const { min, max } = crop.soil_ph.value;
      if (typeof min !== 'number' || typeof max !== 'number' || min < 0 || max > 14 || min > max) {
        errors.push(`Invalid soil_ph range in ${crop.crop_id}`);
      }
    }
    if (crop.temperature_c?.value) {
      const tv = crop.temperature_c.value;
      const validDirect = typeof tv.min === 'number' && typeof tv.max === 'number' && tv.unit === '°C';
      const validDayNight = tv.day && tv.night && tv.day.unit === '°C' && tv.night.unit === '°C';
      if (!validDirect && !validDayNight) errors.push(`Invalid temperature_c structure in ${crop.crop_id}`);
    }
    for (const key of Object.keys(crop)) {
      const val = crop[key];
      if (val && typeof val === 'object' && Array.isArray(val.source_ids)) {
        for (const sid of val.source_ids) {
          if (!kb.sources?.[sid]) errors.push(`Invalid source_id ${sid} on ${crop.crop_id}.${key}`);
        }
      }
    }
    if (crop.conflicting_season_evidence) {
      warnings.push(`${crop.crop_id} contains conflicting_season_evidence requiring local context matching`);
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: { cropCount: seenIds.size, sourceCount: Object.keys(kb.sources || {}).length },
  };
}

function normalizeDistrictName(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (DISTRICT_ALIASES[lower]) return DISTRICT_ALIASES[lower];
  for (const list of Object.values(districtMapping.zones || {})) {
    const match = list.find((d) => d.toLowerCase() === lower);
    if (match) return match;
  }
  return trimmed;
}

function getZoneForDistrict(district) {
  const normalized = normalizeDistrictName(district);
  if (!normalized) return null;
  for (const [zone, list] of Object.entries(districtMapping.zones || {})) {
    if (list.some((d) => d.toLowerCase() === normalized.toLowerCase())) return zone;
  }
  return null;
}

function resolveDistrict({ farm, overrides }) {
  const overrideDistrict = normalizeDistrictName(overrides?.district);
  const adminDistrict = normalizeDistrictName(farm?.administrativeLocation?.districtName);
  const legacyDistrict = normalizeDistrictName(farm?.district);
  if (overrideDistrict) return { district: overrideDistrict, provenance: 'farmer_override', conflict: false };
  if (adminDistrict && legacyDistrict && adminDistrict.toLowerCase() !== legacyDistrict.toLowerCase()) {
    return { district: null, provenance: 'conflicting', conflict: true, conflictingValues: [adminDistrict, legacyDistrict] };
  }
  if (adminDistrict) return { district: adminDistrict, provenance: 'farm_record', conflict: false };
  if (legacyDistrict) return { district: legacyDistrict, provenance: 'farm_record', conflict: false };
  return { district: null, provenance: 'unknown', conflict: false };
}

function makeFactor(fields) {
  return {
    ...fields,
    score: fields.evaluated ? fields.score : null,
  };
}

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
  scoringConfig = defaultScoringConfig,
}) {
  const rawOverrideSoil =
    typeof overrides?.soilType === 'string' && overrides.soilType.trim() ? overrides.soilType.trim() : null;
  const rawFarmSoil =
    typeof farm?.soilType === 'string' && farm.soilType.trim() && farm.soilType.trim().toLowerCase() !== 'unknown'
      ? farm.soilType.trim()
      : null;
  const rawTestSoil =
    typeof soilContext?.soilTexture === 'string' && soilContext.soilTexture.trim() ? soilContext.soilTexture.trim() : null;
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

  const hasOverridePh = typeof overrides?.soilPh === 'number' && Number.isFinite(overrides.soilPh);
  const testPh = soilContext?.availableMeasurements?.ph?.value;
  const hasTestPh = typeof testPh === 'number' && Number.isFinite(testPh);
  const soilPh = hasOverridePh ? overrides.soilPh : hasTestPh ? testPh : null;

  const effectiveWater = String(overrides?.waterAvailability || waterAvailability || 'MEDIUM').toUpperCase();
  const irrigated = typeof overrides?.irrigated === 'boolean' ? overrides.irrigated : effectiveWater !== 'LOW';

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

function evaluateSoilFactor(input, cropKb, legacyCrop, scoringConfig) {
  const weight = scoringConfig.factorWeights.soil;
  const kbPh = cropKb?.soil_ph?.value || null;
  const kbPref = cropKb?.soil_preference?.value || null;
  const legacySoils = legacyCrop?.soilTypes || [];
  const allSources = [...new Set([...(cropKb?.soil_ph?.source_ids || []), ...(cropKb?.soil_preference?.source_ids || [])])];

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

  const subScores = [];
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
      notes.push(`Soil pH ${farmerPh} is outside legacy reference ${legacyCrop.phMin}-${legacyCrop.phMax} (unverified in v1 KB).`);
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

function evaluateClimateFactor(input, cropKb, scoringConfig) {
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

function evaluateWaterFactor(input, cropKb, legacyCrop, scoringConfig) {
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
  const supportsRainfedOrIrrigated = windows.some((w) => w.water_regime === 'rainfed_or_irrigated');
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
    referenceValue: { waterNeed: cropWaterNeed, surfaceWaterMm: waterReqRaw },
    explanation,
    sourceIds: [...new Set(sources)],
    missingData: false,
    riskSeverity,
  });
}

function evaluateSeasonFactor(input, cropKb, scoringConfig) {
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
    matchingWindows.some((w) => String(w.scope || '').toLowerCase().includes(input.district.toLowerCase()));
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
        ? `Sowing month ${month} aligns with documented planting window${districtMatched ? ` for ${input.district}` : ''}.`
        : `Sowing month ${month} is outside documented planting windows.`,
    sourceIds: sources,
    missingData: false,
    riskSeverity: matchingWindows.length > 0 ? 'none' : 'moderate',
  });
}

function evaluateRegionalFactor(input, cropKb, legacyCrop, scoringConfig) {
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

  const districtMatch = district && kbDistricts.some((d) => d.toLowerCase() === district.toLowerCase());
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

function evaluateNutrientFactor(input, cropKb, scoringConfig) {
  const weight = scoringConfig.factorWeights.nutrient;
  const soilNpkRef = cropKb?.soil_available_npk?.value || null;
  if (!soilNpkRef) {
    return makeFactor({
      factor: 'nutrient',
      weight,
      evaluated: false,
      score: null,
      status: 'MISSING_KB_EVIDENCE',
      farmerInput: { n: input.soil.n, p: input.soil.p, k: input.soil.k, unit: input.soil.npkUnit },
      referenceValue: null,
      explanation: 'Crop-specific soil-available NPK thresholds are not established in knowledge base; fertilizer rates are never compared with soil tests.',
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

function evaluateConstraintsAndRisks({ input, cropKb, legacyCrop, factors }) {
  const criticalConstraints = [];
  const manageableRisks = [];
  const missingInformation = [];

  const riskValues = Array.isArray(cropKb?.risk_factors?.value)
    ? cropKb.risk_factors.value.map((r) => String(r).toLowerCase())
    : [];
  const waterloggingSensitive =
    riskValues.some((r) => r.includes('waterlogging')) || Boolean(legacyCrop?.requiresGoodDrainage);

  if (input.soil.drainage === 'poor' && waterloggingSensitive) {
    criticalConstraints.push({
      code: 'WATERLOGGING_CONSTRAINT',
      severity: 'critical',
      message: 'Poor soil drainage conflicts with documented waterlogging sensitivity.',
    });
  } else if (!input.soil.drainage && waterloggingSensitive) {
    missingInformation.push('drainageCondition');
  }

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

function scoreAndClassifyCrop({ input, cropKb, legacyCrop, factors, constraintResult, kb, scoringConfig }) {
  const totalConfiguredWeight = Object.values(scoringConfig.factorWeights).reduce((sum, w) => sum + w, 0);
  const evaluatedFactors = factors.filter((f) => f.evaluated && typeof f.score === 'number');
  const evaluatedWeight = evaluatedFactors.reduce((sum, f) => sum + f.weight, 0);

  const dataCoveragePct = totalConfiguredWeight > 0 ? Math.round((evaluatedWeight / totalConfiguredWeight) * 100) : 0;
  const suitabilityScore =
    evaluatedWeight > 0
      ? Math.round((evaluatedFactors.reduce((sum, f) => sum + f.score * f.weight, 0) / evaluatedWeight) * 100)
      : null;

  const hasCriticalConstraint = constraintResult.criticalConstraints.length > 0;
  const thresholds = scoringConfig.groupThresholds;

  let recommendationGroup;
  let suitabilityCategory;
  if (hasCriticalConstraint) {
    recommendationGroup = 'NOT_RECOMMENDED_CONSTRAINTS';
    suitabilityCategory = 'NOT_SUITABLE';
  } else if (
    suitabilityScore === null ||
    dataCoveragePct < thresholds.INSUFFICIENT_INFORMATION.minCoveragePct ||
    !input.zone ||
    !input.season.sowingMonth ||
    !input.soil.texture ||
    input.soil.ph === null ||
    (legacyCrop?.requiresGoodDrainage && !input.soil.drainage)
  ) {
    recommendationGroup = 'INSUFFICIENT_INFORMATION';
    suitabilityCategory = 'INSUFFICIENT_DATA';
  } else if (
    suitabilityScore >= thresholds.HIGHLY_SUITABLE.minScore &&
    dataCoveragePct >= thresholds.HIGHLY_SUITABLE.minCoveragePct &&
    constraintResult.manageableRisks.filter((r) => r.severity === 'moderate').length === 0
  ) {
    recommendationGroup = 'HIGHLY_SUITABLE';
    suitabilityCategory = 'SUITABLE';
  } else if (
    suitabilityScore >= thresholds.SUITABLE_WITH_CONDITIONS.minScore &&
    dataCoveragePct >= thresholds.SUITABLE_WITH_CONDITIONS.minCoveragePct
  ) {
    recommendationGroup = 'SUITABLE_WITH_CONDITIONS';
    suitabilityCategory = 'CONDITIONALLY_SUITABLE';
  } else {
    recommendationGroup = 'LESS_SUITABLE';
    suitabilityCategory = 'CONDITIONALLY_SUITABLE';
  }

  const reasons = evaluatedFactors.filter((f) => f.score >= 0.7).map((f) => f.explanation);
  const limitingFactors = [
    ...constraintResult.criticalConstraints.map((c) => c.message),
    ...constraintResult.manageableRisks.map((r) => r.message),
  ];

  const improvementActions = [];
  if (input.soil.ph === null) improvementActions.push('Record a laboratory or Soil Health Card pH test.');
  if (!input.soil.texture) improvementActions.push('Confirm farm soil texture.');
  if (!input.soil.drainage) improvementActions.push('Confirm field drainage condition.');
  if (!input.climate.weatherAvailable) improvementActions.push('Refresh farm weather forecast before sowing.');

  const seasonInfo = getCropSeason(cropKb.crop_id, { district: input.district }, kb);
  const varietyInfo = getCropVarieties(cropKb.crop_id, kb);
  const evidenceInfo = getCropEvidence(cropKb.crop_id, kb);

  return {
    cropId: cropKb.crop_id,
    englishName: cropKb.name.en,
    tamilName: cropKb.name.ta,
    scientificName: cropKb.scientific_name,
    category: cropKb.category,
    suitabilityScore,
    dataCoveragePct,
    recommendationGroup,
    suitabilityCategory,
    reasons,
    limitingFactors,
    requiredAdditionalInfo: constraintResult.missingInformation,
    improvementActions,
    factorScores: factors,
    sowingWindows: seasonInfo?.sowingWindows || [],
    sowingMonths: [...new Set((cropKb.sowing_windows || []).flatMap((w) => w.months || []))],
    varieties: varietyInfo?.varieties || [],
    varietyExamples: varietyInfo?.varietyExamples || [],
    durationDays: legacyCrop?.durationDays || '',
    waterNeed: legacyCrop?.waterNeed || 'MEDIUM',
    evidenceReferences: evidenceInfo?.sources || [],
    sourceUrl: evidenceInfo?.sources?.[0]?.url || legacyCrop?.sourceUrl || '',
    knowledgeBaseVersion: kb.schema_version,
    scoringConfigVersion: scoringConfig.configVersion,
  };
}

function rankEvaluations(evaluations) {
  const groupPriority = {
    HIGHLY_SUITABLE: 0,
    SUITABLE_WITH_CONDITIONS: 1,
    LESS_SUITABLE: 2,
    INSUFFICIENT_INFORMATION: 3,
    NOT_RECOMMENDED_CONSTRAINTS: 4,
  };
  return [...evaluations].sort((a, b) => {
    const gDiff = groupPriority[a.recommendationGroup] - groupPriority[b.recommendationGroup];
    if (gDiff !== 0) return gDiff;
    const scoreA = a.suitabilityScore ?? -1;
    const scoreB = b.suitabilityScore ?? -1;
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (b.dataCoveragePct !== a.dataCoveragePct) return b.dataCoveragePct - a.dataCoveragePct;
    return 0;
  });
}

function buildAlternativeRecommendations(selectedCropId, rankedEvaluations) {
  if (!selectedCropId) return null;
  const selected = rankedEvaluations.find((c) => c.cropId === selectedCropId);
  if (!selected) return null;
  const needsAlternatives =
    selected.recommendationGroup === 'NOT_RECOMMENDED_CONSTRAINTS' ||
    selected.recommendationGroup === 'LESS_SUITABLE';
  if (!needsAlternatives) {
    return { selectedCropId, selectedStatus: selected.recommendationGroup, needsAlternatives: false, alternatives: [] };
  }
  const better = rankedEvaluations
    .filter(
      (c) =>
        c.cropId !== selectedCropId &&
        (c.recommendationGroup === 'HIGHLY_SUITABLE' || c.recommendationGroup === 'SUITABLE_WITH_CONDITIONS')
    )
    .slice(0, 3)
    .map((alt) => ({
      cropId: alt.cropId,
      englishName: alt.englishName,
      tamilName: alt.tamilName,
      recommendationGroup: alt.recommendationGroup,
      suitabilityScore: alt.suitabilityScore,
      dataCoveragePct: alt.dataCoveragePct,
      whyBetter: alt.reasons.slice(0, 3),
    }));

  return {
    selectedCropId,
    selectedStatus: selected.recommendationGroup,
    selectedLimitingFactors: selected.limitingFactors,
    needsAlternatives: true,
    alternatives: better,
  };
}

function evaluateCropSuitability({
  farm,
  soilContext,
  weatherContext = null,
  sowingMonth,
  waterAvailability = 'MEDIUM',
  overrides = {},
  selectedCropId = null,
  knowledgeBaseOverride = null,
  scoringConfigOverride = null,
}) {
  const kb = knowledgeBaseOverride || defaultKnowledgeBase;
  const scoringConfig = scoringConfigOverride || defaultScoringConfig;
  const kbVersion = `krishiguard_crop_knowledge_v${kb.schema_version}`;

  const districtInfo = resolveDistrict({ farm, overrides });
  const zone = districtInfo.district ? getZoneForDistrict(districtInfo.district) : null;

  const input = buildNormalizedFarmInput({
    farm,
    soilContext,
    weatherContext,
    sowingMonth,
    waterAvailability,
    overrides,
    zone,
    district: districtInfo.district,
    districtConflict: districtInfo.conflict,
    scoringConfig,
  });

  const warnings = [...(soilContext?.dataQualityWarnings || [])];
  if (districtInfo.conflict) {
    warnings.push(
      `Conflicting farm district records (${districtInfo.conflictingValues.join(' vs ')}); please confirm district.`
    );
  }
  if (input.soil.phIsManual) {
    warnings.push('Soil pH was manually entered by the farmer and is not laboratory verified.');
  }
  if (!input.climate.weatherAvailable) {
    warnings.push('Live or cached farm temperature unavailable; climate scoring excluded.');
  } else if (input.climate.weatherStale) {
    warnings.push('Weather snapshot is older than 24 hours; verify current forecast.');
  }

  let seasonMonthConflict = false;
  if (input.season.seasonName && input.season.sowingMonth && SEASON_MONTHS[input.season.seasonName]) {
    if (!SEASON_MONTHS[input.season.seasonName].includes(input.season.sowingMonth)) {
      seasonMonthConflict = true;
      warnings.push(
        `Selected sowing month (${input.season.sowingMonth}) does not align with ${input.season.seasonName} season.`
      );
    }
  }

  const missingInfo = [];
  if (districtInfo.conflict) missingInfo.push('conflicting_district');
  else if (!zone) missingInfo.push('district_zone');
  if (!input.soil.texture) missingInfo.push('soilType');
  if (!input.soil.drainage) missingInfo.push('drainageCondition');
  if (input.soil.ph === null) missingInfo.push('soil_ph');
  if (!input.season.sowingMonth) missingInfo.push('sowingMonth');

  const provenance = {
    district: districtInfo.provenance,
    soilType: overrides?.soilType
      ? 'farmer_override'
      : farm?.soilType && farm.soilType !== 'unknown'
        ? 'farm_record'
        : soilContext?.soilTexture
          ? 'soil_test_record'
          : 'unknown',
    drainageCondition: overrides?.drainageCondition
      ? 'farmer_override'
      : farm?.drainageCondition && farm.drainageCondition !== 'unknown'
        ? 'farm_record'
        : 'unknown',
    soilPh: input.soil.phIsManual
      ? 'farmer_reported_manual'
      : input.soil.ph !== null
        ? soilContext?.sourceModel === 'SoilReport'
          ? 'legacy_soil_report'
          : 'soil_test_record'
        : 'unknown',
    waterAvailability: overrides?.waterAvailability ? 'farmer_override' : 'derived',
  };

  const zoneEligibleLegacy = zone ? legacyCrops.filter((c) => c.zones.includes(zone)) : [];
  if (zone && zoneEligibleLegacy.length === 0) {
    return {
      status: 'UNSUPPORTED_REGION',
      zone,
      district: districtInfo.district,
      districtConflict: districtInfo.conflict,
      seasonMonthConflict,
      knowledgeBaseVersion: kbVersion,
      scoringConfigVersion: scoringConfig.configVersion,
      regionalCoverage: {
        supported: false,
        zone,
        district: districtInfo.district,
        availableCropCount: 0,
        message: `Crop suitability knowledge coverage is currently unavailable for ${districtInfo.district} (${zone} zone).`,
      },
      missingInformation: missingInfo,
      warnings,
      evaluatedFactors: ['agroClimaticZone'],
      unsupportedFactors: ['nitrogen', 'phosphorus', 'potassium', 'organicCarbon', 'ec', 'previousCropRotation', 'farmingMethod'],
      provenance,
      dataSources: [...new Set(Object.values(kb.sources || {}).map((s) => s.url))],
      heuristicWeightsNote: scoringConfig.description,
      allEvaluations: [],
      recommendations: [],
    };
  }

  const evaluations = getAllCrops(kb).map((cropKb) => {
    const legacyCrop = legacyCrops.find((lc) => lc.cropId === cropKb.crop_id) || null;
    const factors = [
      evaluateSoilFactor(input, cropKb, legacyCrop, scoringConfig),
      evaluateClimateFactor(input, cropKb, scoringConfig),
      evaluateWaterFactor(input, cropKb, legacyCrop, scoringConfig),
      evaluateSeasonFactor(input, cropKb, scoringConfig),
      evaluateRegionalFactor(input, cropKb, legacyCrop, scoringConfig),
      evaluateNutrientFactor(input, cropKb, scoringConfig),
    ];
    const constraintResult = evaluateConstraintsAndRisks({ input, cropKb, legacyCrop, factors });
    return scoreAndClassifyCrop({ input, cropKb, legacyCrop, factors, constraintResult, kb, scoringConfig });
  });

  const rankedAll = rankEvaluations(evaluations);
  const topList = rankedAll.slice(0, 5);
  const actionableCount = rankedAll.filter(
    (c) =>
      c.suitabilityCategory === 'SUITABLE' ||
      c.suitabilityCategory === 'CONDITIONALLY_SUITABLE' ||
      c.suitabilityCategory === 'INSUFFICIENT_DATA'
  ).length;

  const status =
    actionableCount === 0
      ? 'NO_ELIGIBLE_CROPS'
      : rankedAll.every((c) => c.suitabilityCategory === 'INSUFFICIENT_DATA')
        ? 'INSUFFICIENT_DATA'
        : 'RECOMMENDATIONS_AVAILABLE';

  const alternativeIntelligence = selectedCropId
    ? buildAlternativeRecommendations(selectedCropId, rankedAll)
    : null;

  return {
    status,
    zone,
    district: districtInfo.district,
    districtConflict: districtInfo.conflict,
    seasonMonthConflict,
    knowledgeBaseVersion: kbVersion,
    scoringConfigVersion: scoringConfig.configVersion,
    regionalCoverage: {
      supported: Boolean(zone && zoneEligibleLegacy.length > 0),
      zone,
      district: districtInfo.district,
      availableCropCount: zoneEligibleLegacy.length,
    },
    missingInformation: missingInfo,
    warnings,
    evaluatedFactors: [
      'agroClimaticZone',
      'soilType',
      'soilPh',
      'drainageCondition',
      'sowingMonth',
      'waterAvailability',
      ...(input.climate.weatherAvailable ? ['climateTemperature'] : []),
    ],
    unsupportedFactors: ['nitrogen', 'phosphorus', 'potassium', 'organicCarbon', 'ec', 'previousCropRotation', 'farmingMethod'],
    provenance,
    assessmentContext: {
      farmId: farm?.farmId || null,
      district: districtInfo.district,
      zone,
      soilType: input.soil.texture || 'unknown',
      drainageCondition: input.soil.drainage || 'unknown',
      soilPh: input.soil.ph,
      sowingMonth: input.season.sowingMonth,
      season: input.season.seasonName,
      waterAvailability: input.water.waterAvailability,
      proposedArea: overrides?.proposedArea ?? null,
      areaUnit: overrides?.areaUnit ?? null,
    },
    alternativeIntelligence,
    dataSources: [...new Set(Object.values(kb.sources || {}).map((s) => s.url))],
    heuristicWeightsNote: scoringConfig.description,
    allEvaluations: rankedAll,
    recommendations: topList,
  };
}

module.exports = {
  knowledgeBase: defaultKnowledgeBase,
  scoringConfig: defaultScoringConfig,
  crops: legacyCrops,
  CROP_ALIASES,
  TRACKED_EVIDENCE_FIELDS,
  KNOWLEDGE_BASE_VERSION,
  SCORING_CONFIG_VERSION,
  getAllCrops,
  getCropById,
  getCropByAlias,
  getCropVarieties,
  getCropSeason,
  getCropEvidence,
  getCropRequirements,
  getKnowledgeCoverage,
  validateKnowledgeBase,
  normalizeDistrictName,
  getZoneForDistrict,
  resolveDistrict,
  evaluateCropSuitability,
};
