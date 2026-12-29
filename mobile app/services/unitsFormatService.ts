import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';
import {
  convertCanonicalAcresToUnit,
  type LandMeasurementUnit,
} from './farmPreferencesService';
import {
  convertTemperatureFromCelsius,
  convertVolumeFromLiters,
  convertWeightFromKg,
  normalizeLiquidVolumeUnit,
  normalizeTemperatureUnit,
  normalizeWeightUnit,
  toBackendLiquidVolumeUnit,
  toBackendTemperatureUnit,
  toBackendWeightUnit,
  type LiquidVolumeUnit,
  type TemperatureUnit,
  type WeightUnit,
} from '../utils/unitConversions';
import {
  AREA_UNIT_LABELS,
  formatCurrency,
  formatDate,
  formatNumber,
  formatTime,
  type DateFormatOption,
  type DecimalPrecisionOption,
  type NumberFormatOption,
  type TimeFormatOption,
} from '../utils/unitFormatters';

export type {
  WeightUnit,
  LiquidVolumeUnit,
  TemperatureUnit,
  DateFormatOption,
  TimeFormatOption,
  NumberFormatOption,
  DecimalPrecisionOption,
};

export interface UnitsFormatDraft {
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

export interface UnitsFormatBundle {
  preferences: UnitsFormatDraft;
  version: number;
  updatedAt: string | null;
}

export interface UpdateUnitsFormatResult {
  bundle: UnitsFormatBundle;
  pendingSync: boolean;
  conflict?: boolean;
  errorMessage?: string;
}

export const DEFAULT_UNITS_FORMAT_DRAFT: UnitsFormatDraft = {
  landArea: 'acre',
  weight: 'kg',
  liquidVolume: 'L',
  temperature: 'C',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '12h',
  numberFormat: 'indian',
  decimalPrecision: 2,
  currency: 'INR',
};

const CACHE_PREFIX = 'kg_uf_cache_v1:';
const PENDING_PREFIX = 'kg_uf_pending_v1:';
const ATTENTION_PREFIX = 'kg_uf_attention_v1:';

interface PendingUnitsFormatOp {
  idempotencyKey: string;
  draft: UnitsFormatDraft;
  expectedVersion: number;
  createdAt: string;
}

interface BackendUnitsFormatResponse {
  preferences: {
    landMeasurement: LandMeasurementUnit;
    weightUnit: 'kg' | 'g' | 'tonne';
    liquidVolumeUnit: 'litre' | 'ml';
    temperatureUnit: 'celsius' | 'fahrenheit';
    dateFormat: DateFormatOption;
    timeFormat: TimeFormatOption;
    numberFormat: NumberFormatOption;
    decimalPrecision: DecimalPrecisionOption;
    currency: 'INR';
  };
  version: number;
  updatedAt: string | null;
}

function fromBackendResponse(res: BackendUnitsFormatResponse): UnitsFormatBundle {
  const p = res?.preferences;
  return {
    preferences: {
      landArea: p?.landMeasurement || 'acre',
      weight: normalizeWeightUnit(p?.weightUnit),
      liquidVolume: normalizeLiquidVolumeUnit(p?.liquidVolumeUnit),
      temperature: normalizeTemperatureUnit(p?.temperatureUnit),
      dateFormat: p?.dateFormat || 'DD/MM/YYYY',
      timeFormat: p?.timeFormat || '12h',
      numberFormat: p?.numberFormat || 'indian',
      decimalPrecision:
        typeof p?.decimalPrecision === 'number' ? p.decimalPrecision : 2,
      currency: 'INR',
    },
    version: typeof res?.version === 'number' ? res.version : 1,
    updatedAt: res?.updatedAt || null,
  };
}

function toBackendPayload(
  draft: UnitsFormatDraft,
  extra: { version?: number; idempotencyKey?: string } = {}
) {
  return {
    landMeasurement: draft.landArea,
    weightUnit: toBackendWeightUnit(draft.weight),
    liquidVolumeUnit: toBackendLiquidVolumeUnit(draft.liquidVolume),
    temperatureUnit: toBackendTemperatureUnit(draft.temperature),
    dateFormat: draft.dateFormat,
    timeFormat: draft.timeFormat,
    numberFormat: draft.numberFormat,
    decimalPrecision: draft.decimalPrecision,
    currency: draft.currency,
    ...(extra.version !== undefined ? { version: extra.version } : {}),
    ...(extra.idempotencyKey ? { idempotencyKey: extra.idempotencyKey } : {}),
  };
}

function createIdempotencyKey() {
  return `uf_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function areUnitsFormatDraftsEqual(
  a: UnitsFormatDraft,
  b: UnitsFormatDraft
): boolean {
  return (
    a.landArea === b.landArea &&
    a.weight === b.weight &&
    a.liquidVolume === b.liquidVolume &&
    a.temperature === b.temperature &&
    a.dateFormat === b.dateFormat &&
    a.timeFormat === b.timeFormat &&
    a.numberFormat === b.numberFormat &&
    a.decimalPrecision === b.decimalPrecision &&
    a.currency === b.currency
  );
}

export async function getCachedUnitsFormatPreferences(
  userId: string
): Promise<UnitsFormatBundle | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnitsFormatBundle;
    if (!parsed?.preferences) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function setCachedUnitsFormatPreferences(
  userId: string,
  bundle: UnitsFormatBundle
): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(bundle));
  } catch {
    // Non-blocking cache write
  }
}

async function getPendingOp(userId: string): Promise<PendingUnitsFormatOp | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(`${PENDING_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as PendingUnitsFormatOp) : null;
  } catch {
    return null;
  }
}

async function setPendingOp(userId: string, op: PendingUnitsFormatOp | null): Promise<void> {
  if (!userId) return;
  try {
    if (!op) {
      await AsyncStorage.removeItem(`${PENDING_PREFIX}${userId}`);
    } else {
      await AsyncStorage.setItem(`${PENDING_PREFIX}${userId}`, JSON.stringify(op));
    }
  } catch {
    // Non-blocking queue write
  }
}

export async function getUnitsFormatNeedsAttention(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    return (await AsyncStorage.getItem(`${ATTENTION_PREFIX}${userId}`)) === 'true';
  } catch {
    return false;
  }
}

async function setUnitsFormatNeedsAttention(userId: string, value: boolean): Promise<void> {
  if (!userId) return;
  try {
    if (value) {
      await AsyncStorage.setItem(`${ATTENTION_PREFIX}${userId}`, 'true');
    } else {
      await AsyncStorage.removeItem(`${ATTENTION_PREFIX}${userId}`);
    }
  } catch {
    // Non-blocking
  }
}

export async function clearUnitsFormatLocalState(userId?: string | null): Promise<void> {
  if (!userId) return;
  try {
    await Promise.all([
      AsyncStorage.removeItem(`${CACHE_PREFIX}${userId}`),
      AsyncStorage.removeItem(`${PENDING_PREFIX}${userId}`),
      AsyncStorage.removeItem(`${ATTENTION_PREFIX}${userId}`),
    ]);
  } catch {
    // Non-blocking
  }
}

export async function fetchUnitsFormatPreferences(
  session: AuthSession
): Promise<UnitsFormatBundle> {
  const userId = session.user?.id;
  const cached = userId ? await getCachedUnitsFormatPreferences(userId) : null;

  const online = await checkIsOnline();
  if (!online) {
    return (
      cached || {
        preferences: { ...DEFAULT_UNITS_FORMAT_DRAFT },
        version: 1,
        updatedAt: null,
      }
    );
  }

  const res = await apiRequest<BackendUnitsFormatResponse>('/api/profile/units-format', {
    method: 'GET',
    token: session.token,
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      const pending = await getPendingOp(userId);
      if (pending) {
        return {
          ...bundle,
          preferences: pending.draft,
        };
      }
      await setCachedUnitsFormatPreferences(userId, bundle);
    }
    return bundle;
  }

  if (cached) return cached;
  throw new Error(res.message || 'Unable to load units & format preferences');
}

export async function updateUnitsFormatPreferences(
  session: AuthSession,
  draft: UnitsFormatDraft,
  expectedVersion: number
): Promise<UpdateUnitsFormatResult> {
  const userId = session.user?.id || '';
  const idempotencyKey = createIdempotencyKey();
  const optimisticBundle: UnitsFormatBundle = {
    preferences: { ...draft },
    version: expectedVersion,
    updatedAt: new Date().toISOString(),
  };

  if (userId) {
    await setCachedUnitsFormatPreferences(userId, optimisticBundle);
  }

  const online = await checkIsOnline();
  if (!online) {
    if (userId) {
      await setPendingOp(userId, {
        idempotencyKey,
        draft: { ...draft },
        expectedVersion,
        createdAt: new Date().toISOString(),
      });
    }
    return { bundle: optimisticBundle, pendingSync: true };
  }

  const res = await apiRequest<BackendUnitsFormatResponse>('/api/profile/units-format', {
    method: 'PATCH',
    token: session.token,
    body: toBackendPayload(draft, {
      version: expectedVersion,
      idempotencyKey,
    }),
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      await setCachedUnitsFormatPreferences(userId, bundle);
      await setPendingOp(userId, null);
      await setUnitsFormatNeedsAttention(userId, false);
    }
    return { bundle, pendingSync: false };
  }

  if (res.status === 409) {
    const latestRaw = (res.data as unknown as { latest?: BackendUnitsFormatResponse } | undefined)?.latest;
    const latestBundle = latestRaw
      ? fromBackendResponse(latestRaw)
      : await fetchUnitsFormatPreferences(session);
    if (userId) {
      await setCachedUnitsFormatPreferences(userId, latestBundle);
      await setPendingOp(userId, null);
      await setUnitsFormatNeedsAttention(userId, true);
    }
    return {
      bundle: latestBundle,
      pendingSync: false,
      conflict: true,
      errorMessage: res.message || 'Preferences changed on another device',
    };
  }

  if (!res.status || res.status >= 500) {
    if (userId) {
      await setPendingOp(userId, {
        idempotencyKey,
        draft: { ...draft },
        expectedVersion,
        createdAt: new Date().toISOString(),
      });
    }
    return {
      bundle: optimisticBundle,
      pendingSync: true,
      errorMessage: res.message,
    };
  }

  throw new Error(res.message || 'Unable to save units & format preferences');
}

export async function resetUnitsFormatPreferences(
  session: AuthSession
): Promise<UnitsFormatBundle> {
  const userId = session.user?.id || '';
  const online = await checkIsOnline();
  if (!online) {
    throw new Error('Internet connection required to reset preferences on server');
  }

  const res = await apiRequest<BackendUnitsFormatResponse>('/api/profile/units-format/reset', {
    method: 'POST',
    token: session.token,
    body: {},
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    if (userId) {
      await setCachedUnitsFormatPreferences(userId, bundle);
      await setPendingOp(userId, null);
      await setUnitsFormatNeedsAttention(userId, false);
    }
    return bundle;
  }

  throw new Error(res.message || 'Unable to reset units & format preferences');
}

export async function synchronizePendingUnitsFormatPreferences(
  session: AuthSession | null
): Promise<UnitsFormatBundle | null> {
  if (!session?.token || !session.user?.id) return null;
  const userId = session.user.id;
  const pending = await getPendingOp(userId);
  if (!pending) return null;

  const online = await checkIsOnline();
  if (!online) return null;

  const res = await apiRequest<BackendUnitsFormatResponse>('/api/profile/units-format', {
    method: 'PATCH',
    token: session.token,
    body: toBackendPayload(pending.draft, {
      version: pending.expectedVersion,
      idempotencyKey: pending.idempotencyKey,
    }),
  });

  if (res.ok && res.data) {
    const bundle = fromBackendResponse(res.data);
    await setCachedUnitsFormatPreferences(userId, bundle);
    await setPendingOp(userId, null);
    await setUnitsFormatNeedsAttention(userId, false);
    return bundle;
  }

  if (res.status === 409) {
    const latestRaw = (res.data as unknown as { latest?: BackendUnitsFormatResponse } | undefined)?.latest;
    if (latestRaw) {
      const latestBundle = fromBackendResponse(latestRaw);
      await setCachedUnitsFormatPreferences(userId, latestBundle);
      await setPendingOp(userId, null);
      await setUnitsFormatNeedsAttention(userId, true);
      return latestBundle;
    }
  }

  return null;
}

export {
  convertWeightFromKg,
  convertVolumeFromLiters,
  convertTemperatureFromCelsius,
};

export function formatNumberWithGrouping(
  value: number,
  numberFormat: NumberFormatOption,
  decimals: number
): string {
  return formatNumber(value, numberFormat, decimals);
}

export function formatCurrencyInr(
  amountInr: number,
  numberFormat: NumberFormatOption
): string {
  return formatCurrency(amountInr, numberFormat, 2);
}

export function formatDateByPreference(
  isoDate: string,
  dateFormat: DateFormatOption
): string {
  return formatDate(isoDate, dateFormat);
}

export function formatTimeByPreference(
  hhmm24: string,
  timeFormat: TimeFormatOption
): string {
  return formatTime(hhmm24, timeFormat);
}

export function buildLiveFormatPreview(draft: UnitsFormatDraft, isTamil: boolean) {
  const areaVal =
    draft.landArea === 'acre'
      ? 2
      : convertCanonicalAcresToUnit(2, draft.landArea);
  const weightVal = convertWeightFromKg(50, draft.weight);
  const volumeVal = convertVolumeFromLiters(25, draft.liquidVolume);
  const tempVal = convertTemperatureFromCelsius(30, draft.temperature);

  const weightUnitLabels: Record<WeightUnit, string> = {
    kg: 'kg',
    g: 'g',
    t: 't',
  };
  const volumeUnitLabels: Record<LiquidVolumeUnit, string> = {
    L: 'L',
    mL: 'mL',
  };
  const tempUnitLabels: Record<TemperatureUnit, string> = {
    C: '°C',
    F: '°F',
  };

  return {
    landArea: `${formatNumber(areaVal, draft.numberFormat, draft.decimalPrecision)} ${
      isTamil ? AREA_UNIT_LABELS[draft.landArea].ta : AREA_UNIT_LABELS[draft.landArea].en
    }`,
    weight: `${formatNumber(weightVal, draft.numberFormat, draft.decimalPrecision)} ${weightUnitLabels[draft.weight]}`,
    liquidVolume: `${formatNumber(volumeVal, draft.numberFormat, draft.decimalPrecision)} ${volumeUnitLabels[draft.liquidVolume]}`,
    temperature: `${formatNumber(tempVal, draft.numberFormat, draft.decimalPrecision)} ${tempUnitLabels[draft.temperature]}`,
    date: formatDate('2026-12-25', draft.dateFormat),
    time: formatTime('16:30', draft.timeFormat),
    amount: formatCurrency(125000.5, draft.numberFormat, 2),
  };
}
