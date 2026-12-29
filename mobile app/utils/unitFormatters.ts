import type { LandMeasurementUnit } from '../services/farmPreferencesService';
import {
  convertAreaFromAcres,
  convertTemperatureFromCelsius,
  convertVolumeFromLiters,
  convertVolumeFromMl,
  convertWeightFromKg,
  type LiquidVolumeUnit,
  type TemperatureUnit,
  type WeightUnit,
} from './unitConversions';

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type TimeFormatOption = '12h' | '24h';
export type NumberFormatOption = 'indian' | 'international';
export type DecimalPrecisionOption = 0 | 1 | 2 | 3;

export interface FormatPreferences {
  landArea: LandMeasurementUnit;
  weight: WeightUnit;
  liquidVolume: LiquidVolumeUnit;
  temperature: TemperatureUnit;
  dateFormat: DateFormatOption;
  timeFormat: TimeFormatOption;
  numberFormat: NumberFormatOption;
  decimalPrecision: DecimalPrecisionOption;
  currency: 'INR';
}

export const AREA_UNIT_LABELS: Record<LandMeasurementUnit, { en: string; ta: string }> = {
  acre: { en: 'acres', ta: 'ஏக்கர்' },
  cent: { en: 'cents', ta: 'சென்ட்' },
  hectare: { en: 'ha', ta: 'ஹெக்டேர்' },
  sqft: { en: 'sq ft', ta: 'ச.அடி' },
  sqm: { en: 'sq m', ta: 'ச.மீ' },
};

export const WEIGHT_UNIT_LABELS: Record<WeightUnit, string> = {
  kg: 'kg',
  g: 'g',
  t: 't',
};

export const VOLUME_UNIT_LABELS: Record<LiquidVolumeUnit, string> = {
  L: 'L',
  mL: 'mL',
};

export const TEMP_UNIT_LABELS: Record<TemperatureUnit, string> = {
  C: '°C',
  F: '°F',
};

export function formatNumber(
  value: number,
  numberFormat: NumberFormatOption = 'indian',
  decimals = 2
): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  const locale = numberFormat === 'indian' ? 'en-IN' : 'en-US';
  return num.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(
  amountInr: number,
  numberFormat: NumberFormatOption = 'indian',
  decimals = 2
): string {
  const num = Number(amountInr);
  if (!Number.isFinite(num)) return '₹0';
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${formatNumber(Math.abs(num), numberFormat, decimals)}`;
}

export function formatCurrencyFromPaise(
  amountPaise: number,
  numberFormat: NumberFormatOption = 'indian',
  decimals = 2
): string {
  return formatCurrency(Number(amountPaise || 0) / 100, numberFormat, decimals);
}

export function formatLandArea(
  canonicalAcres: number,
  prefs: Pick<FormatPreferences, 'landArea' | 'numberFormat' | 'decimalPrecision'>,
  isTamil = false
): string {
  const converted =
    prefs.landArea === 'acre'
      ? Number(canonicalAcres || 0)
      : convertAreaFromAcres(canonicalAcres, prefs.landArea);
  const label = isTamil
    ? AREA_UNIT_LABELS[prefs.landArea].ta
    : AREA_UNIT_LABELS[prefs.landArea].en;
  return `${formatNumber(converted, prefs.numberFormat, prefs.decimalPrecision)} ${label}`;
}

export function formatWeight(
  canonicalKg: number,
  prefs: Pick<FormatPreferences, 'weight' | 'numberFormat' | 'decimalPrecision'>
): string {
  const converted = convertWeightFromKg(canonicalKg, prefs.weight);
  return `${formatNumber(converted, prefs.numberFormat, prefs.decimalPrecision)} ${WEIGHT_UNIT_LABELS[prefs.weight]}`;
}

export function formatLiquidVolume(
  liters: number,
  prefs: Pick<FormatPreferences, 'liquidVolume' | 'numberFormat' | 'decimalPrecision'>
): string {
  const converted = convertVolumeFromLiters(liters, prefs.liquidVolume);
  return `${formatNumber(converted, prefs.numberFormat, prefs.decimalPrecision)} ${VOLUME_UNIT_LABELS[prefs.liquidVolume]}`;
}

export function formatLiquidVolumeFromMl(
  canonicalMl: number,
  prefs: Pick<FormatPreferences, 'liquidVolume' | 'numberFormat' | 'decimalPrecision'>
): string {
  const converted = convertVolumeFromMl(canonicalMl, prefs.liquidVolume);
  return `${formatNumber(converted, prefs.numberFormat, prefs.decimalPrecision)} ${VOLUME_UNIT_LABELS[prefs.liquidVolume]}`;
}

export function formatTemperature(
  canonicalCelsius: number,
  prefs: Pick<FormatPreferences, 'temperature' | 'numberFormat' | 'decimalPrecision'>,
  overrideDecimals?: number
): string {
  const converted = convertTemperatureFromCelsius(canonicalCelsius, prefs.temperature);
  const decimals = overrideDecimals !== undefined ? overrideDecimals : prefs.decimalPrecision;
  return `${formatNumber(converted, prefs.numberFormat, decimals)} ${TEMP_UNIT_LABELS[prefs.temperature]}`;
}

function extractDateParts(input: string | Date): { y: number; m: number; d: number; hh: number; mm: number } | null {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return {
      y: input.getFullYear(),
      m: input.getMonth() + 1,
      d: input.getDate(),
      hh: input.getHours(),
      mm: input.getMinutes(),
    };
  }

  const raw = String(input || '').trim();
  if (!raw) return null;

  const isoOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoOnly) {
    return {
      y: Number(isoOnly[1]),
      m: Number(isoOnly[2]),
      d: Number(isoOnly[3]),
      hh: 0,
      mm: 0,
    };
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    y: parsed.getFullYear(),
    m: parsed.getMonth() + 1,
    d: parsed.getDate(),
    hh: parsed.getHours(),
    mm: parsed.getMinutes(),
  };
}

export function formatDate(
  input: string | Date,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): string {
  const parts = extractDateParts(input);
  if (!parts) return String(input || '');
  const y = String(parts.y);
  const m = String(parts.m).padStart(2, '0');
  const d = String(parts.d).padStart(2, '0');
  if (dateFormat === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  if (dateFormat === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  return `${d}/${m}/${y}`;
}

export function formatTime(
  input: string | Date,
  timeFormat: TimeFormatOption = '12h'
): string {
  const raw = typeof input === 'string' ? input.trim() : '';
  const hhmmMatch = raw.match(/^(\d{1,2}):(\d{2})$/);

  let h: number;
  let m: number;

  if (hhmmMatch) {
    h = Number(hhmmMatch[1]);
    m = Number(hhmmMatch[2]);
  } else {
    const parts = extractDateParts(input);
    if (!parts) return raw;
    h = parts.hh;
    m = parts.mm;
  }

  if (!Number.isFinite(h) || !Number.isFinite(m)) return raw;
  if (timeFormat === '24h') {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDateTime(
  input: string | Date,
  prefs: Pick<FormatPreferences, 'dateFormat' | 'timeFormat'>
): string {
  return `${formatDate(input, prefs.dateFormat)} · ${formatTime(input, prefs.timeFormat)}`;
}
