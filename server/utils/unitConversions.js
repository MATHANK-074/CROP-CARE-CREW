const {
  LAND_MEASUREMENT_UNITS,
  toCanonicalAcres,
  fromCanonicalAcres,
  convertLandArea,
} = require('./areaUnits');

const WEIGHT_UNITS = Object.freeze(['kg', 'g', 'tonne']);
const LIQUID_VOLUME_UNITS = Object.freeze(['litre', 'ml']);
const TEMPERATURE_UNITS = Object.freeze(['celsius', 'fahrenheit']);

function toFiniteNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeWeightUnit(unit) {
  const normalized = String(unit || '').trim().toLowerCase();
  if (normalized === 'kg' || normalized === 'kilogram' || normalized === 'kilograms') return 'kg';
  if (normalized === 'g' || normalized === 'gram' || normalized === 'grams') return 'g';
  if (normalized === 't' || normalized === 'tonne' || normalized === 'tonnes' || normalized === 'ton') {
    return 'tonne';
  }
  return null;
}

function normalizeLiquidVolumeUnit(unit) {
  const normalized = String(unit || '').trim().toLowerCase();
  if (normalized === 'l' || normalized === 'litre' || normalized === 'litres' || normalized === 'liter' || normalized === 'liters') {
    return 'litre';
  }
  if (normalized === 'ml' || normalized === 'millilitre' || normalized === 'milliliter') {
    return 'ml';
  }
  return null;
}

function normalizeTemperatureUnit(unit) {
  const normalized = String(unit || '').trim().toLowerCase();
  if (normalized === 'c' || normalized === 'celsius' || normalized === '°c') return 'celsius';
  if (normalized === 'f' || normalized === 'fahrenheit' || normalized === '°f') return 'fahrenheit';
  return null;
}

/**
 * Convert weight between kg, g, and tonne.
 * Canonical storage for weight is kg.
 */
function convertWeight(value, fromUnit = 'kg', toUnit = 'kg') {
  const numeric = toFiniteNumber(value);
  if (numeric === null) return null;
  const src = normalizeWeightUnit(fromUnit);
  const dst = normalizeWeightUnit(toUnit);
  if (!src || !dst) {
    throw new Error(`Unsupported weight unit conversion: ${fromUnit} -> ${toUnit}`);
  }
  if (src === dst) return numeric;

  let kg = numeric;
  if (src === 'g') kg = numeric / 1000;
  else if (src === 'tonne') kg = numeric * 1000;

  if (dst === 'kg') return kg;
  if (dst === 'g') return kg * 1000;
  return kg / 1000;
}

/**
 * Convert liquid volume between litre and ml.
 * Canonical storage for liquid volume is ml (or litres converted explicitly).
 */
function convertLiquidVolume(value, fromUnit = 'ml', toUnit = 'litre') {
  const numeric = toFiniteNumber(value);
  if (numeric === null) return null;
  const src = normalizeLiquidVolumeUnit(fromUnit);
  const dst = normalizeLiquidVolumeUnit(toUnit);
  if (!src || !dst) {
    throw new Error(`Unsupported liquid volume unit conversion: ${fromUnit} -> ${toUnit}`);
  }
  if (src === dst) return numeric;
  return src === 'ml' ? numeric / 1000 : numeric * 1000;
}

/**
 * Convert temperature between celsius and fahrenheit.
 * Canonical storage for weather temperature is celsius.
 */
function convertTemperature(value, fromUnit = 'celsius', toUnit = 'celsius') {
  const numeric = toFiniteNumber(value);
  if (numeric === null) return null;
  const src = normalizeTemperatureUnit(fromUnit);
  const dst = normalizeTemperatureUnit(toUnit);
  if (!src || !dst) {
    throw new Error(`Unsupported temperature unit conversion: ${fromUnit} -> ${toUnit}`);
  }
  if (src === dst) return numeric;
  if (src === 'celsius') return (numeric * 9) / 5 + 32;
  return ((numeric - 32) * 5) / 9;
}

module.exports = {
  LAND_MEASUREMENT_UNITS,
  WEIGHT_UNITS,
  LIQUID_VOLUME_UNITS,
  TEMPERATURE_UNITS,
  toCanonicalAcres,
  fromCanonicalAcres,
  convertLandArea,
  convertWeight,
  convertLiquidVolume,
  convertTemperature,
  normalizeWeightUnit,
  normalizeLiquidVolumeUnit,
  normalizeTemperatureUnit,
};
