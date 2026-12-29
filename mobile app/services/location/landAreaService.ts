/**
 * Deterministic agricultural land area conversion utilities.
 * Exact conversion rules:
 * - 1 acre = 100 cents
 * - 1 acre = 0.40468564224 hectares
 * - 1 hectare = 2.471053814671653 acres
 */

export type LandAreaUnit = 'acres' | 'cents' | 'hectares';

export const CENTS_PER_ACRE = 100;
export const HECTARES_PER_ACRE = 0.40468564224;
export const ACRES_PER_HECTARE = 1 / HECTARES_PER_ACRE;

/**
 * Parses a numeric land area string. Returns null for empty, negative,
 * zero, NaN, or non-finite inputs.
 */
export function parseLandAreaInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (!/^\d*(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function toStandardizedAcres(value: number, unit: LandAreaUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  switch (unit) {
    case 'cents':
      return value / CENTS_PER_ACRE;
    case 'hectares':
      return value * ACRES_PER_HECTARE;
    case 'acres':
    default:
      return value;
  }
}

export function fromAcres(acres: number, unit: LandAreaUnit): number {
  if (!Number.isFinite(acres) || acres <= 0) return 0;
  switch (unit) {
    case 'cents':
      return acres * CENTS_PER_ACRE;
    case 'hectares':
      return acres * HECTARES_PER_ACRE;
    case 'acres':
    default:
      return acres;
  }
}

export function convertLandArea(
  value: number,
  fromUnit: LandAreaUnit,
  toUnit: LandAreaUnit
): number {
  if (fromUnit === toUnit) return value;
  const acres = toStandardizedAcres(value, fromUnit);
  return fromAcres(acres, toUnit);
}

export function formatConvertedArea(value: number, decimals = 2): string {
  if (!Number.isFinite(value) || value <= 0) return '0.00';
  return value.toFixed(decimals);
}

export function getAreaEquivalents(
  value: number,
  unit: LandAreaUnit
): { acres: number; cents: number; hectares: number } {
  const acres = toStandardizedAcres(value, unit);
  return {
    acres,
    cents: acres * CENTS_PER_ACRE,
    hectares: acres * HECTARES_PER_ACRE,
  };
}
