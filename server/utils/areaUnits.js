const ACRES_TO_CENTS = 100;
const ACRES_TO_HECTARES = 0.40468564224;
const ACRES_TO_SQFT = 43560;
const ACRES_TO_SQM = 4046.8564224;
const VALID_AREA_UNITS = ['acres', 'hectares', 'cents'];
const LAND_MEASUREMENT_UNITS = ['acre', 'cent', 'hectare', 'sqft', 'sqm'];
const AREA_EPSILON = 1e-6;

function roundArea(value, decimals = 6) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Converts a land area value into canonical acres.
 * 1 acre = 100 cents = 43,560 sq ft = 4,046.8564224 sq m
 * 1 hectare = 10,000 sq m (0.40468564224 ha = 1 acre)
 */
function toCanonicalAcres(area, unit = 'acres') {
  const num = Number(area);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (unit === 'cents' || unit === 'cent') return roundArea(num / ACRES_TO_CENTS);
  if (unit === 'hectares' || unit === 'hectare') return roundArea(num / ACRES_TO_HECTARES);
  if (unit === 'sqft') return roundArea(num / ACRES_TO_SQFT);
  if (unit === 'sqm') return roundArea(num / ACRES_TO_SQM);
  if (unit === 'acres' || unit === 'acre') return roundArea(num);
  return null;
}

function fromCanonicalAcres(acres, targetUnit = 'acre') {
  const num = Number(acres);
  if (!Number.isFinite(num) || num < 0) return null;
  if (targetUnit === 'cent' || targetUnit === 'cents') return roundArea(num * ACRES_TO_CENTS, 4);
  if (targetUnit === 'hectare' || targetUnit === 'hectares') return roundArea(num * ACRES_TO_HECTARES, 4);
  if (targetUnit === 'sqft') return roundArea(num * ACRES_TO_SQFT, 2);
  if (targetUnit === 'sqm') return roundArea(num * ACRES_TO_SQM, 2);
  if (targetUnit === 'acre' || targetUnit === 'acres') return roundArea(num, 4);
  return null;
}

function convertLandArea(value, fromUnit = 'acre', toUnit = 'acre') {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  if (num === 0) return 0;
  const acres = toCanonicalAcres(num, fromUnit);
  if (acres === null) return null;
  return fromCanonicalAcres(acres, toUnit);
}

function getFarmCanonicalAcres(farm) {
  if (!farm) return null;
  if (
    typeof farm.standardizedAreaAcres === 'number' &&
    Number.isFinite(farm.standardizedAreaAcres) &&
    farm.standardizedAreaAcres > 0
  ) {
    return roundArea(farm.standardizedAreaAcres);
  }
  if (typeof farm.area === 'number' && Number.isFinite(farm.area) && farm.area > 0) {
    return toCanonicalAcres(farm.area, farm.areaUnit || 'acres');
  }
  return null;
}

function computeFarmLandUtilization(farm, cycles = []) {
  const totalAcres = getFarmCanonicalAcres(farm);
  const occupiedAcres = roundArea(
    cycles.reduce((sum, c) => {
      const occupiesLand =
        c.status === 'active' ||
        c.status === 'harvesting' ||
        (c.status === 'failed' && c.landReleased !== true);
      if (!occupiesLand) return sum;
      if (c.cultivationPattern === 'intercrop' || c.cultivationPattern === 'mixed') {
        return sum;
      }
      const area = Number(c.canonicalAreaAcres);
      return Number.isFinite(area) && area > 0 ? sum + area : sum;
    }, 0)
  );

  const reservedAcres = 0;
  if (totalAcres === null) {
    return {
      totalAcres: null,
      occupiedAcres,
      reservedAcres,
      availableAcres: null,
      isOverAllocated: false,
      overAllocatedAcres: 0,
    };
  }

  const rawAvailable = roundArea(totalAcres - occupiedAcres - reservedAcres);
  const isOverAllocated = rawAvailable < -AREA_EPSILON;
  return {
    totalAcres,
    occupiedAcres,
    reservedAcres,
    availableAcres: Math.max(0, rawAvailable),
    isOverAllocated,
    overAllocatedAcres: isOverAllocated ? roundArea(Math.abs(rawAvailable)) : 0,
  };
}

module.exports = {
  ACRES_TO_CENTS,
  ACRES_TO_HECTARES,
  ACRES_TO_SQFT,
  ACRES_TO_SQM,
  AREA_EPSILON,
  VALID_AREA_UNITS,
  LAND_MEASUREMENT_UNITS,
  roundArea,
  toCanonicalAcres,
  fromCanonicalAcres,
  convertLandArea,
  getFarmCanonicalAcres,
  computeFarmLandUtilization,
};
