/**
 * Centralized, evidence-backed AGMARKNET commodity unit registry.
 *
 * Official Reference:
 * - AGMARKNET Standard Operating Procedure (SOP_DEO.pdf):
 *   https://www.agmarknet.gov.in/DailyDataEntry/Docs/SOP_DEO.pdf
 * - AGMARKNET User Manual:
 *   https://www.agmarknet.gov.in/DailyDataEntry/UserManual.pdf
 * - Data.gov.in Resource 9ef84268-d588-465a-a308-a864a43d0070
 *   ("Current Daily Price of Various Commodities from Various Markets (Mandi)")
 *
 * Under DMI / AGMARKNET reporting rules, wholesale weight-based agricultural
 * commodities are reported in Rupees per Quintal (INR/Quintal, 1 quintal = 100 kg),
 * while certain commodities (e.g. coconuts, tender coconuts, betel leaves,
 * citrus counts, or floriculture bundles) may use number-based or mandi-specific
 * non-quintal units. Because resource 9ef84268-d588-465a-a308-a864a43d0070 does
 * not emit a per-row `unit` field, only commodities with verified weight-based
 * quintal reporting are converted to INR/kg (originalPrice / 100). All
 * number-based, unit-ambiguous, and unknown commodities remain unverified and
 * unconverted.
 */

const AGMARKNET_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
const AGMARKNET_QUINTAL_EVIDENCE =
  'AGMARKNET SOP_DEO.pdf / DMI Rs. per Quintal weight standard (data.gov.in resource 9ef84268-d588-465a-a308-a864a43d0070)';

const UNVERIFIED_NUMBER_OR_AMBIGUOUS_REASON =
  'Number-based or mandi-ambiguous unit without per-record unit field in AGMARKNET resource; preserved unconverted.';

/**
 * Verified weight-based commodities reported in INR/Quintal (100 kg) on AGMARKNET.
 * Keys are normalized lowercase commodity names matching `commodityKey`.
 */
const VERIFIED_QUINTAL_COMMODITIES = new Set([
  // Core KrishiGuard crops
  'onion',
  'tomato',
  'potato',
  'carrot',
  'garlic',
  'turmeric',

  // Vegetables, greens, gourds, roots & spices
  'amaranthus',
  'ashgourd',
  'baby corn',
  'beans',
  'beetroot',
  'bhindi(ladies finger)',
  'bitter gourd',
  'bottle gourd',
  'brinjal',
  'cabbage',
  'capsicum',
  'cauliflower',
  'chili red',
  'chilli',
  'chow chow',
  'cluster beans',
  'colacasia',
  'coriander(leaves)',
  'cowpea(veg)',
  'cucumbar(kheera)',
  'drumstick',
  'elephant yam(suran)/amorphophallus',
  'ginger(green)',
  'green avare(w)',
  'green chilli',
  'green peas',
  'indian beans(seam)',
  'knool khol',
  'mint(pudina)',
  'onion green',
  'pumpkin',
  'raddish',
  'ridgeguard(tori)',
  'snakeguard',
  'sweet corn',
  'sweet potato',
  'tapioca',
  'thondekai',
  'turnip',
  'yam(ratalu)',

  // Grains, pulses, oilseeds & sugar crops
  'finger millet',
  'groundnut',
  'jowar(sorghum)',
  'maize',
  'paddy(common)',
  'ragi(finger millet)',
  'red gram/arhar/tur(whole)',
  'rice',
  'sorghum',
  'soyabean',
  'sugarcane',

  // Weight-traded fruits & mushroom
  'amla(nelli kai)',
  'apple',
  'banana',
  'banana - green',
  'chikoos(sapota)',
  'custard apple(sharifa)',
  'fig(anjura/anjeer)',
  'grapes',
  'guava',
  'karbuja(musk melon)',
  'mango',
  'mango(raw-ripe)',
  'mousambi(sweet lime)',
  'mushroom',
  'orange',
  'papaya',
  'pomegranate',
  'tamarind fruit',
  'water melon',
]);

/**
 * Explicitly protected number-based or unit-ambiguous commodities in Tamil Nadu
 * AGMARKNET data (kept unverified so they are never divided by 100).
 */
const PROTECTED_NON_QUINTAL_COMMODITIES = new Set([
  'betal leaves',
  'coconut',
  'jack fruit(ripe)',
  'jasmine',
  'kakada',
  'lemon',
  'lime',
  'marigold(calcutta)',
  'pineapple',
  'rose(local)',
  'tender coconut',
  'tube flower',
  'tube rose(loose)',
]);

function normalizeCommodityKey(commodity) {
  return String(commodity || '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function resolveCommodityUnit(commodity, resourceId = AGMARKNET_RESOURCE_ID) {
  const key = normalizeCommodityKey(commodity);
  if (resourceId && resourceId !== AGMARKNET_RESOURCE_ID) {
    return {
      commodityKey: key,
      sourceUnit: 'unverified',
      displayUnit: 'unverified',
      priceUnit: 'unverified',
      conversionFactor: null,
      unitVerified: false,
      unitVerificationSource: `Unverified resource ${resourceId}`,
    };
  }

  if (PROTECTED_NON_QUINTAL_COMMODITIES.has(key)) {
    return {
      commodityKey: key,
      sourceUnit: 'unverified',
      displayUnit: 'unverified',
      priceUnit: 'unverified',
      conversionFactor: null,
      unitVerified: false,
      unitVerificationSource: UNVERIFIED_NUMBER_OR_AMBIGUOUS_REASON,
    };
  }

  if (VERIFIED_QUINTAL_COMMODITIES.has(key)) {
    return {
      commodityKey: key,
      sourceUnit: 'INR/Quintal',
      displayUnit: 'INR/kg',
      priceUnit: 'INR/kg',
      conversionFactor: 0.01,
      unitVerified: true,
      unitVerificationSource: AGMARKNET_QUINTAL_EVIDENCE,
    };
  }

  return {
    commodityKey: key,
    sourceUnit: 'unverified',
    displayUnit: 'unverified',
    priceUnit: 'unverified',
    conversionFactor: null,
    unitVerified: false,
    unitVerificationSource: 'Commodity not in verified quintal registry; preserved unconverted.',
  };
}

function toPositiveFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function roundToTwoDecimals(value) {
  return Math.round(value * 100) / 100;
}

function convertFromOriginalPrice(originalPrice, unitMeta) {
  const num = toPositiveFiniteNumber(originalPrice);
  if (num === null) return null;
  if (!unitMeta || !unitMeta.unitVerified || !Number.isFinite(unitMeta.conversionFactor)) {
    return num;
  }
  return roundToTwoDecimals(num * unitMeta.conversionFactor);
}

/**
 * Safely computes converted prices from immutable original source prices,
 * preventing double conversion on repeated ingestion or migration runs.
 */
function applyUnitConversionToRecord(recordLike = {}) {
  const commodity = recordLike.commodityKey || recordLike.commodity || '';
  const resourceId = recordLike.resourceId || AGMARKNET_RESOURCE_ID;
  const unitMeta = resolveCommodityUnit(commodity, resourceId);

  const raw = recordLike.raw || {};
  const rawMin = toPositiveFiniteNumber(raw.min_price);
  const rawMax = toPositiveFiniteNumber(raw.max_price);
  const rawModal = toPositiveFiniteNumber(raw.modal_price);

  const alreadyConverted = Boolean(recordLike.unitConverted);

  const originalMinPrice =
    rawMin ??
    toPositiveFiniteNumber(recordLike.originalMinPrice) ??
    (!alreadyConverted ? toPositiveFiniteNumber(recordLike.minPrice) : null);

  const originalMaxPrice =
    rawMax ??
    toPositiveFiniteNumber(recordLike.originalMaxPrice) ??
    (!alreadyConverted ? toPositiveFiniteNumber(recordLike.maxPrice) : null);

  const originalModalPrice =
    rawModal ??
    toPositiveFiniteNumber(recordLike.originalModalPrice) ??
    (!alreadyConverted ? toPositiveFiniteNumber(recordLike.modalPrice) : null);

  if (originalModalPrice === null) {
    throw new Error(`Cannot resolve originalModalPrice for commodity "${commodity}"`);
  }

  const minPrice = convertFromOriginalPrice(originalMinPrice, unitMeta);
  const maxPrice = convertFromOriginalPrice(originalMaxPrice, unitMeta);
  const modalPrice = convertFromOriginalPrice(originalModalPrice, unitMeta);

  return {
    originalMinPrice,
    originalMaxPrice,
    originalModalPrice,
    minPrice,
    maxPrice,
    modalPrice,
    sourceUnit: unitMeta.sourceUnit,
    displayUnit: unitMeta.displayUnit,
    priceUnit: unitMeta.priceUnit,
    conversionFactor: unitMeta.conversionFactor,
    unitVerified: unitMeta.unitVerified,
    unitVerificationSource: unitMeta.unitVerificationSource,
    unitConverted: Boolean(unitMeta.unitVerified && unitMeta.conversionFactor !== null),
  };
}

module.exports = {
  AGMARKNET_RESOURCE_ID,
  AGMARKNET_QUINTAL_EVIDENCE,
  VERIFIED_QUINTAL_COMMODITIES,
  PROTECTED_NON_QUINTAL_COMMODITIES,
  resolveCommodityUnit,
  convertFromOriginalPrice,
  applyUnitConversionToRecord,
};
