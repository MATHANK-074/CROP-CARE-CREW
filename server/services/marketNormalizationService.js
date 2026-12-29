const crypto = require('crypto');
const { applyUnitConversionToRecord } = require('./marketUnitRegistry');

const EXPECTED_AGMARKNET_FIELDS = [
  'state',
  'district',
  'market',
  'commodity',
  'variety',
  'grade',
  'arrival_date',
  'min_price',
  'max_price',
  'modal_price',
];

const PRODUCT_CATEGORIES = Object.freeze({
  CROP: 'crop',
  EGG: 'egg',
  POULTRY_BROILER: 'poultry_broiler',
  POULTRY_COUNTRY: 'poultry_country',
  DAIRY_MILK: 'dairy_milk',
  LIVESTOCK: 'livestock',
});

const MARKET_PRICE_TYPES = Object.freeze({
  WHOLESALE_MANDI: 'wholesale_mandi',
  FARM_GATE: 'farm_gate',
  RETAIL: 'retail',
  PROCUREMENT: 'procurement',
});

/**
 * Verified Tamil Nadu LGD district spelling reconciliation
 * (mirrors mobile app/services/location/locationDataService.ts).
 */
const TN_DISTRICT_CANONICAL_MAP = new Map([
  ['kanchipuram', 'Kancheepuram'],
  ['kancheepuram', 'Kancheepuram'],
  ['kanyakumari', 'Kanniyakumari'],
  ['kanniyakumari', 'Kanniyakumari'],
  ['nilgiris', 'The Nilgiris'],
  ['the nilgiris', 'The Nilgiris'],
  ['tiruvallur', 'Thiruvallur'],
  ['thiruvallur', 'Thiruvallur'],
  ['tiruvarur', 'Thiruvarur'],
  ['thiruvarur', 'Thiruvarur'],
  ['tirupattur', 'Tirupathur'],
  ['tirupathur', 'Tirupathur'],
  ['villupuram', 'Viluppuram'],
  ['viluppuram', 'Viluppuram'],
  ['thiruchirappalli', 'Tiruchirappalli'],
  ['tiruchirappalli', 'Tiruchirappalli'],
]);

/**
 * Exact verified AGMARKNET commodity -> KrishiGuard CROP_CATALOGUE mapping.
 * Never fuzzy-matches or merges distinct commodities (e.g. Onion vs Onion Green,
 * Small onion vs Bellary onion, Banana vs Banana Green).
 */
const VERIFIED_COMMODITY_MAP = new Map([
  ['tomato', { cropId: 'tomato', canonicalName: 'Tomato', displayNameTa: 'தக்காளி' }],
  ['onion', { cropId: 'onion', canonicalName: 'Onion', displayNameTa: 'வெங்காயம்' }],
  ['turmeric', { cropId: 'turmeric', canonicalName: 'Turmeric', displayNameTa: 'மஞ்சள்' }],
  ['potato', { cropId: 'potato', canonicalName: 'Potato', displayNameTa: 'உருளைக்கிழங்கு' }],
  ['carrot', { cropId: 'carrot', canonicalName: 'Carrot', displayNameTa: 'கேரட்' }],
  ['garlic', { cropId: 'garlic', canonicalName: 'Garlic', displayNameTa: 'பூண்டு' }],
  ['chilli', { cropId: 'chilli', canonicalName: 'Chilli', displayNameTa: 'மிளகாய்' }],
  ['green chilli', { cropId: 'chilli', canonicalName: 'Green Chilli', displayNameTa: 'பச்சை மிளகாய்' }],
  ['chili red', { cropId: 'chilli', canonicalName: 'Chili Red', displayNameTa: 'சிவப்பு மிளகாய்' }],
  ['brinjal', { cropId: 'brinjal', canonicalName: 'Brinjal', displayNameTa: 'கத்திரிக்காய்' }],
  ['groundnut', { cropId: 'groundnut', canonicalName: 'Groundnut', displayNameTa: 'நிலக்கடலை' }],
  ['rice', { cropId: 'rice', canonicalName: 'Rice', displayNameTa: 'அரிசி' }],
  ['paddy(common)', { cropId: 'rice', canonicalName: 'Paddy(Common)', displayNameTa: 'நெல் (பொது)' }],
  ['sugarcane', { cropId: 'sugarcane', canonicalName: 'Sugarcane', displayNameTa: 'கரும்பு' }],
  ['maize', { cropId: 'maize', canonicalName: 'Maize', displayNameTa: 'மக்காச்சோளம்' }],
  ['sorghum', { cropId: 'sorghum', canonicalName: 'Sorghum', displayNameTa: 'சோளம்' }],
  ['jowar(sorghum)', { cropId: 'sorghum', canonicalName: 'Jowar(Sorghum)', displayNameTa: 'சோளம்' }],
  ['finger millet', { cropId: 'finger_millet', canonicalName: 'Finger Millet', displayNameTa: 'கேழ்வரகு' }],
  ['ragi(finger millet)', { cropId: 'finger_millet', canonicalName: 'Ragi(Finger Millet)', displayNameTa: 'கேழ்வரகு' }],
]);

function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value).normalize('NFC').trim().replace(/\s+/g, ' ');
}

function toMatchingKey(value) {
  return normalizeText(value).toLowerCase();
}

/**
 * Strict DD/MM/YYYY calendar date parser.
 * Rejects impossible calendar dates such as 31/02/2026 or 15/13/2026.
 */
function parseStrictArrivalDate(rawDate) {
  const cleaned = normalizeText(rawDate);
  const match = cleaned.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) {
    return null;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  const arrivalDateKey = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { arrivalDate: dt, arrivalDateKey };
}

function parsePositivePrice(value) {
  if (value === null || value === undefined) return null;
  const cleaned = normalizeText(value);
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function normalizeDistrict(rawDistrict) {
  const cleaned = normalizeText(rawDistrict);
  const key = cleaned.toLowerCase();
  const canonical = TN_DISTRICT_CANONICAL_MAP.get(key) || cleaned;
  return {
    districtNormalized: canonical,
    districtKey: canonical.toLowerCase(),
  };
}

function mapCommodity(rawCommodity) {
  const cleaned = normalizeText(rawCommodity);
  const key = cleaned.toLowerCase();
  const verified = VERIFIED_COMMODITY_MAP.get(key);
  if (verified) {
    return {
      commodityNormalized: verified.canonicalName,
      commodityKey: key,
      cropId: verified.cropId,
      commodityMappingStatus: 'mapped',
    };
  }
  return {
    commodityNormalized: cleaned,
    commodityKey: key,
    cropId: null,
    commodityMappingStatus: 'unmapped',
  };
}

function buildRecordIdentity({
  sourceId,
  stateKey,
  districtKey,
  marketKey,
  commodityKey,
  varietyKey,
  gradeKey,
  arrivalDateKey,
}) {
  const serialized = JSON.stringify([
    sourceId,
    stateKey,
    districtKey,
    marketKey,
    commodityKey,
    varietyKey,
    gradeKey,
    arrivalDateKey,
  ]);
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

function preserveRawFields(raw) {
  const out = {};
  for (const field of EXPECTED_AGMARKNET_FIELDS) {
    out[field] = raw && raw[field] !== undefined ? raw[field] : null;
  }
  return out;
}

/**
 * Validates and normalizes a single AGMARKNET source record.
 */
function normalizeAgmarknetRecord(rawRecord, options = {}) {
  const {
    sourceId = 'data.gov.in',
    sourceName = 'Data.gov.in AGMARKNET',
    resourceId = '9ef84268-d588-465a-a308-a864a43d0070',
    fetchedAt = new Date().toISOString(),
  } = options;

  const raw = preserveRawFields(rawRecord);
  const reasons = [];

  if (!normalizeText(sourceId) || !normalizeText(resourceId)) {
    reasons.push('INVALID_SOURCE_METADATA');
  }

  const stateNormalized = normalizeText(raw.state);
  const stateKey = stateNormalized.toLowerCase();
  if (!stateNormalized) {
    reasons.push('MISSING_STATE');
  } else if (stateKey !== 'tamil nadu') {
    reasons.push('OUT_OF_SCOPE_STATE');
  }

  const districtRawClean = normalizeText(raw.district);
  if (!districtRawClean) reasons.push('MISSING_DISTRICT');
  const { districtNormalized, districtKey } = normalizeDistrict(raw.district);

  const marketNormalized = normalizeText(raw.market);
  const marketKey = marketNormalized.toLowerCase();
  if (!marketNormalized) reasons.push('MISSING_MARKET');

  const commodityRawClean = normalizeText(raw.commodity);
  if (!commodityRawClean) reasons.push('MISSING_COMMODITY');
  const commodityMap = mapCommodity(raw.commodity);

  const varietyNormalized = normalizeText(raw.variety);
  const varietyKey = varietyNormalized.toLowerCase();
  const gradeNormalized = normalizeText(raw.grade);
  const gradeKey = gradeNormalized.toLowerCase();

  const parsedDate = parseStrictArrivalDate(raw.arrival_date);
  if (!parsedDate) {
    reasons.push('INVALID_ARRIVAL_DATE');
  }

  const modalPrice = parsePositivePrice(raw.modal_price);
  if (modalPrice === null) {
    reasons.push('INVALID_MODAL_PRICE');
  }

  const hasMin = normalizeText(raw.min_price) !== '';
  const hasMax = normalizeText(raw.max_price) !== '';
  const minPrice = hasMin ? parsePositivePrice(raw.min_price) : null;
  const maxPrice = hasMax ? parsePositivePrice(raw.max_price) : null;

  if (hasMin && minPrice === null) reasons.push('INVALID_MIN_PRICE');
  if (hasMax && maxPrice === null) reasons.push('INVALID_MAX_PRICE');

  if (modalPrice !== null && minPrice !== null && minPrice > modalPrice) {
    reasons.push('PRICE_RANGE_INCONSISTENT');
  }
  if (modalPrice !== null && maxPrice !== null && modalPrice > maxPrice) {
    reasons.push('PRICE_RANGE_INCONSISTENT');
  }
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    reasons.push('PRICE_RANGE_INCONSISTENT');
  }

  if (reasons.length > 0) {
    return { valid: false, reasons, raw };
  }

  const recordKey = buildRecordIdentity({
    sourceId,
    stateKey,
    districtKey,
    marketKey,
    commodityKey: commodityMap.commodityKey,
    varietyKey,
    gradeKey,
    arrivalDateKey: parsedDate.arrivalDateKey,
  });

  const unitFields = applyUnitConversionToRecord({
    commodity: commodityMap.commodityNormalized,
    commodityKey: commodityMap.commodityKey,
    resourceId,
    minPrice,
    maxPrice,
    modalPrice,
    raw,
    unitConverted: false,
  });

  return {
    valid: true,
    record: {
      recordKey,
      sourceId,
      sourceName,
      resourceId,
      sourceVerificationStatus: 'verified_source',
      productCategory: PRODUCT_CATEGORIES.CROP,
      marketPriceType: MARKET_PRICE_TYPES.WHOLESALE_MANDI,
      ...unitFields,
      state: stateNormalized,
      stateKey,
      district: districtNormalized,
      districtKey,
      market: marketNormalized,
      marketKey,
      commodity: commodityMap.commodityNormalized,
      commodityKey: commodityMap.commodityKey,
      cropId: commodityMap.cropId,
      commodityMappingStatus: commodityMap.commodityMappingStatus,
      variety: varietyNormalized,
      varietyKey,
      grade: gradeNormalized,
      arrivalDateKey: parsedDate.arrivalDateKey,
      effectiveDateKey: parsedDate.arrivalDateKey,
      arrivalDate: parsedDate.arrivalDate,
      arrivalDateRaw: normalizeText(raw.arrival_date),
      region: {
        state: stateNormalized,
        district: districtNormalized,
        market: marketNormalized,
      },
      fetchedAt,
      raw,
    },
  };
}

function pricesMatch(a, b) {
  return (
    a.minPrice === b.minPrice &&
    a.maxPrice === b.maxPrice &&
    a.modalPrice === b.modalPrice
  );
}

/**
 * Normalizes, validates, deduplicates exact duplicates, and isolates price conflicts.
 */
function processMarketBatch(rawRecords, options = {}) {
  const recordsInput = Array.isArray(rawRecords) ? rawRecords : [];
  const byIdentity = new Map();
  const rejected = [];
  const unmappedCommodities = new Set();

  for (let i = 0; i < recordsInput.length; i += 1) {
    const res = normalizeAgmarknetRecord(recordsInput[i], options);
    if (!res.valid) {
      rejected.push({ index: i, reasons: res.reasons, raw: res.raw });
      continue;
    }

    const rec = res.record;
    if (rec.commodityMappingStatus === 'unmapped') {
      unmappedCommodities.add(rec.commodity);
    }

    if (!byIdentity.has(rec.recordKey)) {
      byIdentity.set(rec.recordKey, [rec]);
    } else {
      byIdentity.get(rec.recordKey).push(rec);
    }
  }

  const normalizedRecords = [];
  const conflicts = [];
  let exactDuplicatesRemoved = 0;

  for (const [recordKey, group] of byIdentity.entries()) {
    const first = group[0];
    const uniquePriceVariants = [first];

    for (let i = 1; i < group.length; i += 1) {
      const candidate = group[i];
      const matchesExistingVariant = uniquePriceVariants.some((v) => pricesMatch(v, candidate));
      if (matchesExistingVariant) {
        exactDuplicatesRemoved += 1;
      } else {
        uniquePriceVariants.push(candidate);
      }
    }

    if (uniquePriceVariants.length === 1) {
      normalizedRecords.push(first);
    } else {
      conflicts.push({
        recordKey,
        identity: {
          state: first.state,
          district: first.district,
          market: first.market,
          commodity: first.commodity,
          variety: first.variety,
          grade: first.grade,
          arrivalDateKey: first.arrivalDateKey,
        },
        variants: uniquePriceVariants.map((v) => ({
          minPrice: v.minPrice,
          maxPrice: v.maxPrice,
          modalPrice: v.modalPrice,
          raw: v.raw,
        })),
      });
    }
  }

  return {
    normalizedRecords,
    rejected,
    conflicts,
    stats: {
      rawCount: recordsInput.length,
      validCount: recordsInput.length - rejected.length,
      rejectedCount: rejected.length,
      uniqueCleanCount: normalizedRecords.length,
      exactDuplicatesRemoved,
      conflictIdentityCount: conflicts.length,
      unmappedCommoditiesCount: unmappedCommodities.size,
    },
    unmappedCommodities: Array.from(unmappedCommodities).sort(),
  };
}

module.exports = {
  EXPECTED_AGMARKNET_FIELDS,
  PRODUCT_CATEGORIES,
  MARKET_PRICE_TYPES,
  TN_DISTRICT_CANONICAL_MAP,
  VERIFIED_COMMODITY_MAP,
  normalizeText,
  toMatchingKey,
  parseStrictArrivalDate,
  parsePositivePrice,
  normalizeDistrict,
  mapCommodity,
  buildRecordIdentity,
  normalizeAgmarknetRecord,
  processMarketBatch,
};
