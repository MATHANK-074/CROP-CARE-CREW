export type MarketProductCategory =
  | 'crop'
  | 'egg'
  | 'poultry_broiler'
  | 'poultry_country'
  | 'dairy_milk'
  | 'livestock';

export type MarketPriceType =
  | 'wholesale_mandi'
  | 'farm_gate'
  | 'retail'
  | 'procurement'
  | 'live_animal_quote'
  | 'unknown';

export type MarketFreshnessStatus =
  | 'latest_available'
  | 'stale'
  | 'unavailable'
  | 'empty_cache'
  | 'incomplete';

export interface MarketPriceRecord {
  recordKey: string;
  sourceId: string;
  sourceAttribution: string;
  resourceId: string;
  productCategory: MarketProductCategory;
  marketPriceType: MarketPriceType;
  state: string;
  district: string;
  districtKey: string;
  market: string;
  marketKey: string;
  commodity: string;
  commodityKey: string;
  commodityTa?: string | null;
  cropId?: string | null;
  variety: string;
  varietyKey: string;
  grade: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number;
  originalMinPrice?: number | null;
  originalMaxPrice?: number | null;
  originalModalPrice?: number | null;
  sourceUnit?: string;
  displayUnit?: string;
  conversionFactor?: number | null;
  priceUnit: string;
  unitVerified: boolean;
  unitVerificationSource?: string | null;
  unitConverted?: boolean;
  arrivalDate: string; // YYYY-MM-DD
  arrivalDateRaw: string;
  fetchedAt?: string | null;
  publishedAt?: string | null;
  cachedAt: string;
  revision: number;
  snapshotRunId: string;
  hasConflict?: boolean;
  raw?: Record<string, unknown> | null;
}

export interface MarketSyncState {
  scopeKey: string;
  activeSnapshotRunId: string | null;
  stagedSnapshotRunId: string | null;
  latestSourceArrivalDate: string | null;
  lastSyncedAt: string | null;
  lastAttemptedAt?: string | null;
  nextEligibleRefreshAt?: string | null;
  syncCursor?: string | null;
  watermark?: string | null;
  lastSyncStatus: 'idle' | 'importing' | 'complete' | 'failed';
  totalRecords: number;
  recordsDownloaded?: number;
  recordsChanged?: number;
  lastError?: string | null;
}

export type MarketSyncLifecycleStatus =
  | 'idle'
  | 'checking'
  | 'syncing'
  | 'up_to_date'
  | 'offline_with_cache'
  | 'offline_without_cache'
  | 'stale'
  | 'failed'
  | 'reset_required';

export interface MarketSyncStatusSnapshot {
  status: MarketSyncLifecycleStatus;
  lastAttemptedSync: string | null;
  lastSuccessfulSync: string | null;
  latestSourceMarketDate: string | null;
  publishedSnapshotId: string | null;
  recordsDownloaded: number;
  recordsChanged: number;
  hasCache: boolean;
  lastError: string | null;
  nextEligibleRefreshTime: string | null;
}

export interface MarketQueryParams {
  district?: string;
  market?: string;
  commodity?: string;
  cropId?: string;
  variety?: string;
  grade?: string;
  productCategory?: MarketProductCategory;
  arrivalDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface MarketQueryResult {
  records: MarketPriceRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  isOfflineCache: boolean;
  freshnessStatus: MarketFreshnessStatus;
  latestSourceArrivalDate: string | null;
  lastSyncedAt: string | null;
  activeSnapshotRunId: string | null;
  storageEngine: 'sqlite' | 'async_storage';
}

export interface MarketDirectoryDistrict {
  district: string;
  districtKey: string;
  markets: string[];
  marketCount: number;
}

export interface MarketCommoditySummary {
  commodity: string;
  commodityKey: string;
  commodityTa: string | null;
  cropId: string | null;
  mappingStatus: 'mapped' | 'unmapped';
  marketCount: number;
}

export interface MarketImportProgress {
  page: number;
  totalPages: number | null;
  importedCount: number;
  snapshotRunId: string | null;
}

export interface PersonalizedCropPriceGroup {
  cycleId: string;
  cropName: string;
  cropId: string | null;
  status: 'available' | 'unavailable';
  reasonCode?: 'empty_cache' | 'unmatched_crop' | 'no_district_observations' | 'no_farm_district';
  reason?: string;
  observations: MarketPriceRecord[];
}

export interface OfflinePersonalizedCropPricesResult {
  farmId: string;
  farmName: string;
  district: string | null;
  freshnessStatus: MarketFreshnessStatus;
  lastSyncedAt: string | null;
  latestSourceArrivalDate: string | null;
  crops: PersonalizedCropPriceGroup[];
}
