import AsyncStorage from '@react-native-async-storage/async-storage';
import { utf8ByteLength } from './offlineStorageService';

export type DataUsagePeriod = 'today' | '7d' | 'month';
export type NetworkClassType = 'cellular' | 'wifi' | 'other' | 'unknown';

export type DataUsageModuleKey =
  | 'my_farm'
  | 'crop_management'
  | 'weather'
  | 'market'
  | 'livestock'
  | 'feed_inventory'
  | 'milk_production'
  | 'dairy_finance'
  | 'other';

export interface DailyDataUsagePoint {
  dateLabel: string;
  totalBytes: number;
}

export interface ModuleDataUsageRow {
  key: DataUsageModuleKey;
  bytes: number | null;
  percentage: number | null;
}

export interface DataUsageOverview {
  period: DataUsagePeriod;
  instrumentationAvailable: boolean;
  trackingStartedAt: string | null;
  totalEstimatedBytes: number | null;
  downloadedBytes: number | null;
  uploadedBytes: number | null;
  mobileDataBytes: number | null;
  wifiDataBytes: number | null;
  unknownNetworkBytes: number | null;
  dailyPoints: DailyDataUsagePoint[];
  moduleRows: ModuleDataUsageRow[];
}

interface UsageAggregateBucket {
  dateKey: string;
  module: DataUsageModuleKey;
  networkType: NetworkClassType;
  uploadBytes: number;
  downloadBytes: number;
  requestCount: number;
  unknownCount: number;
}

interface StoredUsageHistory {
  trackingStartedAt: string;
  buckets: UsageAggregateBucket[];
}

const USAGE_HISTORY_PREFIX = 'kg_du_usage_v1:';
const RETENTION_DAYS = 90;
const writeLocks = new Map<string, Promise<void>>();

export function estimateSerializedBytes(value: unknown): number {
  if (value === undefined || value === null) return 0;
  try {
    return utf8ByteLength(typeof value === 'string' ? value : JSON.stringify(value));
  } catch {
    return 0;
  }
}

export function classifyModuleFromPath(path: string): DataUsageModuleKey {
  const clean = path.toLowerCase();
  if (clean.includes('feed-inventory') || clean.includes('feed-catalogue')) return 'feed_inventory';
  if (clean.includes('milk')) return 'milk_production';
  if (clean.includes('dairy-finance') || clean.includes('finance')) return 'dairy_finance';
  if (clean.includes('/livestock')) return 'livestock';
  if (clean.includes('/weather')) return 'weather';
  if (clean.includes('/market')) return 'market';
  if (clean.includes('/crops') || clean.includes('/disease')) return 'crop_management';
  if (clean.includes('/farms') || clean.includes('/plots')) return 'my_farm';
  return 'other';
}

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function recordNetworkTransfer(params: {
  userId: string;
  path: string;
  uploadBytes: number | null;
  downloadBytes: number | null;
  networkType: NetworkClassType;
}): Promise<void> {
  const { userId, path, uploadBytes, downloadBytes, networkType } = params;
  if (!userId) return;

  const prev = writeLocks.get(userId) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      const key = `${USAGE_HISTORY_PREFIX}${userId}`;
      const now = new Date();
      const dateKey = getLocalDateKey(now);
      const moduleKey = classifyModuleFromPath(path);
      const cutoffDate = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
      const cutoffKey = getLocalDateKey(cutoffDate);

      let stored: StoredUsageHistory = {
        trackingStartedAt: now.toISOString(),
        buckets: [],
      };
      try {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredUsageHistory;
          if (parsed && Array.isArray(parsed.buckets)) {
            stored = {
              trackingStartedAt: parsed.trackingStartedAt || now.toISOString(),
              buckets: parsed.buckets.filter((b) => b.dateKey >= cutoffKey),
            };
          }
        }
      } catch {
        // Start fresh
      }

      const up = typeof uploadBytes === 'number' && uploadBytes >= 0 ? uploadBytes : 0;
      const down = typeof downloadBytes === 'number' && downloadBytes >= 0 ? downloadBytes : 0;
      const unknownInc = uploadBytes === null || downloadBytes === null ? 1 : 0;

      const existing = stored.buckets.find(
        (b) =>
          b.dateKey === dateKey &&
          b.module === moduleKey &&
          b.networkType === networkType
      );
      if (existing) {
        existing.uploadBytes += up;
        existing.downloadBytes += down;
        existing.requestCount += 1;
        existing.unknownCount += unknownInc;
      } else {
        stored.buckets.push({
          dateKey,
          module: moduleKey,
          networkType,
          uploadBytes: up,
          downloadBytes: down,
          requestCount: 1,
          unknownCount: unknownInc,
        });
      }

      await AsyncStorage.setItem(key, JSON.stringify(stored)).catch(() => {});
    });

  writeLocks.set(userId, next);
  await next;
}

export async function getDataUsageOverview(
  period: DataUsagePeriod,
  userId?: string | null
): Promise<DataUsageOverview> {
  const emptyRows: ModuleDataUsageRow[] = [
    { key: 'my_farm', bytes: null, percentage: null },
    { key: 'crop_management', bytes: null, percentage: null },
    { key: 'weather', bytes: null, percentage: null },
    { key: 'market', bytes: null, percentage: null },
    { key: 'livestock', bytes: null, percentage: null },
    { key: 'feed_inventory', bytes: null, percentage: null },
    { key: 'milk_production', bytes: null, percentage: null },
    { key: 'dairy_finance', bytes: null, percentage: null },
    { key: 'other', bytes: null, percentage: null },
  ];

  if (!userId) {
    return {
      period,
      instrumentationAvailable: false,
      trackingStartedAt: null,
      totalEstimatedBytes: null,
      downloadedBytes: null,
      uploadedBytes: null,
      mobileDataBytes: null,
      wifiDataBytes: null,
      unknownNetworkBytes: null,
      dailyPoints: [],
      moduleRows: emptyRows,
    };
  }

  let stored: StoredUsageHistory | null = null;
  try {
    const raw = await AsyncStorage.getItem(`${USAGE_HISTORY_PREFIX}${userId}`);
    if (raw) {
      stored = JSON.parse(raw) as StoredUsageHistory;
    }
  } catch {
    stored = null;
  }

  if (!stored || !Array.isArray(stored.buckets)) {
    return {
      period,
      instrumentationAvailable: true,
      trackingStartedAt: null,
      totalEstimatedBytes: 0,
      downloadedBytes: 0,
      uploadedBytes: 0,
      mobileDataBytes: 0,
      wifiDataBytes: 0,
      unknownNetworkBytes: 0,
      dailyPoints: [],
      moduleRows: emptyRows.map((r) => ({ ...r, bytes: 0, percentage: 0 })),
    };
  }

  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const startKey =
    period === 'today'
      ? todayKey
      : period === '7d'
        ? getLocalDateKey(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000))
        : `${todayKey.slice(0, 7)}-01`;

  const scoped = stored.buckets.filter((b) => b.dateKey >= startKey && b.dateKey <= todayKey);

  let uploadedBytes = 0;
  let downloadedBytes = 0;
  let mobileDataBytes = 0;
  let wifiDataBytes = 0;
  let unknownNetworkBytes = 0;
  const dailyMap = new Map<string, number>();
  const moduleMap = new Map<DataUsageModuleKey, number>();

  for (const b of scoped) {
    const total = b.uploadBytes + b.downloadBytes;
    uploadedBytes += b.uploadBytes;
    downloadedBytes += b.downloadBytes;
    if (b.networkType === 'cellular') mobileDataBytes += total;
    else if (b.networkType === 'wifi') wifiDataBytes += total;
    else unknownNetworkBytes += total;

    dailyMap.set(b.dateKey, (dailyMap.get(b.dateKey) || 0) + total);
    moduleMap.set(b.module, (moduleMap.get(b.module) || 0) + total);
  }

  const totalEstimatedBytes = uploadedBytes + downloadedBytes;
  const dailyPoints = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, totalBytes]) => ({
      dateLabel: dateKey.slice(5),
      totalBytes,
    }));

  const moduleRows = emptyRows.map((row) => {
    const bytes = moduleMap.get(row.key) || 0;
    const percentage =
      totalEstimatedBytes > 0 ? Math.round((bytes / totalEstimatedBytes) * 100) : 0;
    return { key: row.key, bytes, percentage };
  });

  return {
    period,
    instrumentationAvailable: true,
    trackingStartedAt: stored.trackingStartedAt,
    totalEstimatedBytes,
    downloadedBytes,
    uploadedBytes,
    mobileDataBytes,
    wifiDataBytes,
    unknownNetworkBytes,
    dailyPoints,
    moduleRows,
  };
}
