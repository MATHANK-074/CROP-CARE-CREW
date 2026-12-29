import type {
  MarketCommoditySummary,
  MarketDirectoryDistrict,
  MarketPriceRecord,
  MarketQueryParams,
  MarketQueryResult,
  MarketSyncState,
} from '../../types/market';

export interface SqliteLikeDb {
  execSync: (sql: string) => void;
  runSync: (sql: string, params?: unknown[]) => void;
  getFirstSync: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => T | null;
  getAllSync: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => T[];
  withTransactionSync: (fn: () => void) => void;
}

export declare function initializeMarketDb(customDb?: SqliteLikeDb): Promise<{ version: number }>;
export declare function upsertTargetedMarketPrices(
  records: MarketPriceRecord[],
  customDb?: SqliteLikeDb
): Promise<number>;
export declare function upsertStagedMarketPrices(
  records: MarketPriceRecord[],
  snapshotRunId: string,
  customDb?: SqliteLikeDb
): Promise<number>;
export declare function commitStagedMarketSnapshot(
  params: {
    snapshotRunId: string;
    latestSourceArrivalDate: string | null;
    totalRecords: number;
    syncCursor?: string | null;
    watermark?: string | null;
    nextEligibleRefreshAt?: string | null;
    retainPreviousSnapshots?: number;
  },
  customDb?: SqliteLikeDb
): Promise<MarketSyncState>;
export declare function commitIncrementalMarketChanges(
  params: {
    snapshotRunId: string;
    stagingRunId?: string;
    invalidatedKeys: string[];
    syncCursor: string | null;
    watermark: string | null;
    latestSourceArrivalDate: string | null;
    nextEligibleRefreshAt: string | null;
    recordsDownloaded: number;
    recordsChanged: number;
  },
  customDb?: SqliteLikeDb
): Promise<MarketSyncState>;
export declare function markMarketSyncAttempt(
  params: { lastAttemptedAt: string; lastError?: string | null; status?: 'idle' | 'importing' | 'complete' | 'failed' },
  customDb?: SqliteLikeDb
): Promise<void>;
export declare function rollbackStagedMarketSnapshot(
  snapshotRunId: string,
  errorMessage?: string,
  customDb?: SqliteLikeDb
): Promise<void>;
export declare function queryLocalMarketPrices(
  params?: MarketQueryParams,
  customDb?: SqliteLikeDb
): Promise<MarketQueryResult>;
export declare function getLocalMarketDirectory(
  district?: string,
  customDb?: SqliteLikeDb
): Promise<MarketDirectoryDistrict[]>;
export declare function getLocalMarketCommodities(
  customDb?: SqliteLikeDb,
  options?: { district?: string }
): Promise<MarketCommoditySummary[]>;
export declare function getMarketSyncState(
  scopeKey?: string,
  customDb?: SqliteLikeDb
): Promise<MarketSyncState>;
