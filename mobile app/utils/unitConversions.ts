import {
  convertCanonicalAcresToUnit,
  type LandMeasurementUnit,
} from '../services/farmPreferencesService';

export type WeightUnit = 'kg' | 'g' | 't';
export type BackendWeightUnit = 'kg' | 'g' | 'tonne';
export type LiquidVolumeUnit = 'L' | 'mL';
export type BackendLiquidVolumeUnit = 'litre' | 'ml';
export type TemperatureUnit = 'C' | 'F';
export type BackendTemperatureUnit = 'celsius' | 'fahrenheit';

export function normalizeWeightUnit(unit: string | null | undefined): WeightUnit {
  const clean = String(unit || '').trim().toLowerCase();
  if (clean === 'g' || clean === 'gram' || clean === 'grams') return 'g';
  if (clean === 't' || clean === 'tonne' || clean === 'tonnes' || clean === 'ton') return 't';
  return 'kg';
}

export function toBackendWeightUnit(unit: WeightUnit): BackendWeightUnit {
  if (unit === 't') return 'tonne';
  return unit;
}

export function normalizeLiquidVolumeUnit(unit: string | null | undefined): LiquidVolumeUnit {
  const clean = String(unit || '').trim().toLowerCase();
  if (clean === 'ml' || clean === 'millilitre' || clean === 'milliliter') return 'mL';
  return 'L';
}

export function toBackendLiquidVolumeUnit(unit: LiquidVolumeUnit): BackendLiquidVolumeUnit {
  return unit === 'mL' ? 'ml' : 'litre';
}

export function normalizeTemperatureUnit(unit: string | null | undefined): TemperatureUnit {
  const clean = String(unit || '').trim().toLowerCase();
  if (clean === 'f' || clean === 'fahrenheit' || clean === '°f') return 'F';
  return 'C';
}

export function toBackendTemperatureUnit(unit: TemperatureUnit): BackendTemperatureUnit {
  return unit === 'F' ? 'fahrenheit' : 'celsius';
}

export function convertAreaFromAcres(
  acres: number,
  targetUnit: LandMeasurementUnit = 'acre'
): number {
  return convertCanonicalAcresToUnit(acres, targetUnit);
}

export function convertWeightFromKg(
  kg: number,
  targetUnit: WeightUnit | BackendWeightUnit = 'kg'
): number {
  const numeric = Number(kg);
  if (!Number.isFinite(numeric)) return 0;
  const unit = normalizeWeightUnit(targetUnit);
  if (unit === 'g') return numeric * 1000;
  if (unit === 't') return numeric / 1000;
  return numeric;
}

export function convertVolumeFromLiters(
  liters: number,
  targetUnit: LiquidVolumeUnit | BackendLiquidVolumeUnit = 'L'
): number {
  const numeric = Number(liters);
  if (!Number.isFinite(numeric)) return 0;
  const unit = normalizeLiquidVolumeUnit(targetUnit);
  if (unit === 'mL') return numeric * 1000;
  return numeric;
}

export function convertVolumeFromMl(
  ml: number,
  targetUnit: LiquidVolumeUnit | BackendLiquidVolumeUnit = 'L'
): number {
  const numeric = Number(ml);
  if (!Number.isFinite(numeric)) return 0;
  const unit = normalizeLiquidVolumeUnit(targetUnit);
  if (unit === 'mL') return numeric;
  return numeric / 1000;
}

export function convertTemperatureFromCelsius(
  celsius: number,
  targetUnit: TemperatureUnit | BackendTemperatureUnit = 'C'
): number {
  const numeric = Number(celsius);
  if (!Number.isFinite(numeric)) return 0;
  const unit = normalizeTemperatureUnit(targetUnit);
  if (unit === 'F') return (numeric * 9) / 5 + 32;
  return numeric;
}
