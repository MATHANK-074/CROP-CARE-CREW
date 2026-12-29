import type {
  MarketCommoditySummary,
  MarketDirectoryDistrict,
  MarketFreshnessStatus,
  MarketPriceRecord,
  MarketQueryParams,
  MarketQueryResult,
  MarketSyncState,
} from '../../types/market';
import type { SqliteLikeDb } from './marketDb.d';

const MARKET_SCHEMA_VERSION = 3;
const DEFAULT_SCOPE_KEY = 'tamil_nadu:data.gov.in';
const STALE_AFTER_HOURS = 36;

let defaultDbInstance: SqliteLikeDb | null = null;
const migratedDbs = new WeakSet<object>();

function getDb(customDb?: SqliteLikeDb): SqliteLikeDb {
  const db = customDb || getDefaultDb();
  if (!migratedDbs.has(db)) {
    runMigrations(db);
    migratedDbs.add(db);
  }
  return db;
}

function getDefaultDb(): SqliteLikeDb {
  if (defaultDbInstance) return defaultDbInstance;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const SQLite = require('expo-sqlite') as {
    openDatabaseSync: (name: string) => SqliteLikeDb;
  };
  defaultDbInstance = SQLite.openDatabaseSync('krishiguard_cache.db');
  return defaultDbInstance;
}

function runMigrations(db: SqliteLikeDb): void {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS market_schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      appliedAt TEXT NOT NULL
    );
  `);

  const v1Applied = db.getFirstSync<{ version: number }>(
    'SELECT version FROM market_schema_migrations WHERE version = 1 LIMIT 1;'
  );

  if (!v1Applied) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS market_prices (
          recordKey TEXT PRIMARY KEY NOT NULL,
          sourceId TEXT NOT NULL,
          sourceAttribution TEXT NOT NULL,
          resourceId TEXT NOT NULL,
          productCategory TEXT NOT NULL DEFAULT 'crop',
          marketPriceType TEXT NOT NULL DEFAULT 'wholesale_mandi',
          state TEXT NOT NULL,
          district TEXT NOT NULL,
          districtKey TEXT NOT NULL,
          market TEXT NOT NULL,
          marketKey TEXT NOT NULL,
          commodity TEXT NOT NULL,
          commodityKey TEXT NOT NULL,
          commodityTa TEXT,
          cropId TEXT,
          variety TEXT NOT NULL DEFAULT '',
          varietyKey TEXT NOT NULL DEFAULT '',
          grade TEXT NOT NULL DEFAULT '',
          minPrice REAL,
          maxPrice REAL,
          modalPrice REAL NOT NULL,
          priceUnit TEXT NOT NULL DEFAULT 'unverified',
          unitVerified INTEGER NOT NULL DEFAULT 0,
          arrivalDate TEXT NOT NULL,
          arrivalDateRaw TEXT NOT NULL,
          fetchedAt TEXT,
          publishedAt TEXT,
          cachedAt TEXT NOT NULL,
          revision INTEGER NOT NULL DEFAULT 1,
          snapshotRunId TEXT NOT NULL,
          hasConflict INTEGER NOT NULL DEFAULT 0,
          isStaged INTEGER NOT NULL DEFAULT 0,
          rawJson TEXT
        );

        CREATE TABLE IF NOT EXISTS market_sync_state (
          scopeKey TEXT PRIMARY KEY NOT NULL,
          activeSnapshotRunId TEXT,
          stagedSnapshotRunId TEXT,
          latestSourceArrivalDate TEXT,
          lastSyncedAt TEXT,
          lastSyncStatus TEXT NOT NULL DEFAULT 'idle',
          totalRecords INTEGER NOT NULL DEFAULT 0,
          lastError TEXT
        );

        CREATE TABLE IF NOT EXISTS market_directory (
          districtKey TEXT NOT NULL,
          district TEXT NOT NULL,
          marketKey TEXT NOT NULL,
          market TEXT NOT NULL,
          snapshotRunId TEXT NOT NULL,
          PRIMARY KEY (districtKey, marketKey)
        );

        CREATE TABLE IF NOT EXISTS market_commodities (
          commodityKey TEXT PRIMARY KEY NOT NULL,
          commodity TEXT NOT NULL,
          commodityTa TEXT,
          cropId TEXT,
          mappingStatus TEXT NOT NULL,
          marketCount INTEGER NOT NULL DEFAULT 0,
          snapshotRunId TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_market_prices_snapshot_dist_comm
          ON market_prices (isStaged, snapshotRunId, districtKey, commodityKey);
        CREATE INDEX IF NOT EXISTS idx_market_prices_comm_date
          ON market_prices (commodityKey, arrivalDate DESC);
        CREATE INDEX IF NOT EXISTS idx_market_prices_market_date
          ON market_prices (marketKey, arrivalDate DESC);
        CREATE INDEX IF NOT EXISTS idx_market_prices_category
          ON market_prices (productCategory, isStaged);
        CREATE INDEX IF NOT EXISTS idx_market_prices_crop_id
          ON market_prices (cropId, districtKey, arrivalDate DESC);
      `);

      db.runSync(
        'INSERT OR IGNORE INTO market_schema_migrations (version, appliedAt) VALUES (?, ?);',
        [1, new Date().toISOString()]
      );
    });
  }

  const v2Applied = db.getFirstSync<{ version: number }>(
    'SELECT version FROM market_schema_migrations WHERE version = 2 LIMIT 1;'
  );

  if (!v2Applied) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS market_prices_staged (
          recordKey TEXT PRIMARY KEY NOT NULL,
          sourceId TEXT NOT NULL,
          sourceAttribution TEXT NOT NULL,
          resourceId TEXT NOT NULL,
          productCategory TEXT NOT NULL DEFAULT 'crop',
          marketPriceType TEXT NOT NULL DEFAULT 'wholesale_mandi',
          state TEXT NOT NULL,
          district TEXT NOT NULL,
          districtKey TEXT NOT NULL,
          market TEXT NOT NULL,
          marketKey TEXT NOT NULL,
          commodity TEXT NOT NULL,
          commodityKey TEXT NOT NULL,
          commodityTa TEXT,
          cropId TEXT,
          variety TEXT NOT NULL DEFAULT '',
          varietyKey TEXT NOT NULL DEFAULT '',
          grade TEXT NOT NULL DEFAULT '',
          minPrice REAL,
          maxPrice REAL,
          modalPrice REAL NOT NULL,
          priceUnit TEXT NOT NULL DEFAULT 'unverified',
          unitVerified INTEGER NOT NULL DEFAULT 0,
          arrivalDate TEXT NOT NULL,
          arrivalDateRaw TEXT NOT NULL,
          fetchedAt TEXT,
          publishedAt TEXT,
          cachedAt TEXT NOT NULL,
          revision INTEGER NOT NULL DEFAULT 1,
          snapshotRunId TEXT NOT NULL,
          hasConflict INTEGER NOT NULL DEFAULT 0,
          isStaged INTEGER NOT NULL DEFAULT 1,
          rawJson TEXT
        );
      `);

      const cols = db.getAllSync<{ name: string }>('PRAGMA table_info(market_sync_state);');
      const existing = new Set(cols.map((c) => c.name));
      const additions: Array<[string, string]> = [
        ['lastAttemptedAt', 'TEXT'],
        ['nextEligibleRefreshAt', 'TEXT'],
        ['syncCursor', 'TEXT'],
        ['watermark', 'TEXT'],
        ['recordsDownloaded', 'INTEGER NOT NULL DEFAULT 0'],
        ['recordsChanged', 'INTEGER NOT NULL DEFAULT 0'],
      ];
      for (const [col, def] of additions) {
        if (!existing.has(col)) {
          db.execSync(`ALTER TABLE market_sync_state ADD COLUMN ${col} ${def};`);
        }
      }

      db.runSync(
        'INSERT OR IGNORE INTO market_schema_migrations (version, appliedAt) VALUES (?, ?);',
        [2, new Date().toISOString()]
      );
    });
  }

  const v3Applied = db.getFirstSync<{ version: number }>(
    'SELECT version FROM market_schema_migrations WHERE version = 3 LIMIT 1;'
  );

  if (!v3Applied) {
    db.withTransactionSync(() => {
      const unitCols: Array<[string, string]> = [
        ['originalMinPrice', 'REAL'],
        ['originalMaxPrice', 'REAL'],
        ['originalModalPrice', 'REAL'],
        ['sourceUnit', "TEXT NOT NULL DEFAULT 'unverified'"],
        ['displayUnit', "TEXT NOT NULL DEFAULT 'unverified'"],
        ['conversionFactor', 'REAL'],
        ['unitVerificationSource', 'TEXT'],
        ['unitConverted', 'INTEGER NOT NULL DEFAULT 0'],
      ];

      for (const table of ['market_prices', 'market_prices_staged']) {
        const cols = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table});`);
        const existingCols = new Set(cols.map((c) => c.name));
        for (const [col, def] of unitCols) {
          if (!existingCols.has(col)) {
            db.execSync(`ALTER TABLE ${table} ADD COLUMN ${col} ${def};`);
          }
        }
      }

      db.runSync(
        'INSERT OR IGNORE INTO market_schema_migrations (version, appliedAt) VALUES (?, ?);',
        [3, new Date().toISOString()]
      );
    });
  }
}

export async function initializeMarketDb(customDb?: SqliteLikeDb): Promise<{ version: number }> {
  getDb(customDb);
  return { version: MARKET_SCHEMA_VERSION };
}

function normKey(v?: string | null): string {
  return String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function computeFreshness(
  latestSourceArrivalDate: string | null,
  hasRecords: boolean
): MarketFreshnessStatus {
  if (!hasRecords) return 'empty_cache';
  if (!latestSourceArrivalDate) return 'stale';
  const ms = Date.parse(`${latestSourceArrivalDate}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return 'stale';
  const ageHours = (Date.now() - ms) / 3600000;
  return ageHours <= STALE_AFTER_HOURS ? 'latest_available' : 'stale';
}

export async function upsertStagedMarketPrices(
  records: MarketPriceRecord[],
  snapshotRunId: string,
  customDb?: SqliteLikeDb
): Promise<number> {
  if (!Array.isArray(records) || records.length === 0) return 0;
  const db = getDb(customDb);
  const nowIso = new Date().toISOString();

  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO market_sync_state (scopeKey, stagedSnapshotRunId, lastSyncStatus)
       VALUES (?, ?, 'importing')
       ON CONFLICT(scopeKey) DO UPDATE SET
         stagedSnapshotRunId = excluded.stagedSnapshotRunId,
         lastSyncStatus = 'importing';`,
      [DEFAULT_SCOPE_KEY, snapshotRunId]
    );

    for (const r of records) {
      db.runSync(
        `INSERT OR REPLACE INTO market_prices_staged (
          recordKey, sourceId, sourceAttribution, resourceId, productCategory, marketPriceType,
          state, district, districtKey, market, marketKey, commodity, commodityKey, commodityTa,
          cropId, variety, varietyKey, grade, minPrice, maxPrice, modalPrice,
          originalMinPrice, originalMaxPrice, originalModalPrice, sourceUnit, displayUnit,
          conversionFactor, priceUnit, unitVerified, unitVerificationSource, unitConverted,
          arrivalDate, arrivalDateRaw, fetchedAt, publishedAt, cachedAt, revision, snapshotRunId,
          hasConflict, isStaged, rawJson
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?);`,
        [
          r.recordKey,
          r.sourceId || 'data.gov.in',
          r.sourceAttribution || 'Data.gov.in AGMARKNET',
          r.resourceId || '9ef84268-d588-465a-a308-a864a43d0070',
          r.productCategory || 'crop',
          r.marketPriceType || 'wholesale_mandi',
          r.state || 'Tamil Nadu',
          r.district,
          r.districtKey || normKey(r.district),
          r.market,
          r.marketKey || normKey(r.market),
          r.commodity,
          r.commodityKey || normKey(r.commodity),
          r.commodityTa ?? null,
          r.cropId ?? null,
          r.variety || '',
          r.varietyKey || normKey(r.variety),
          r.grade || '',
          r.minPrice ?? null,
          r.maxPrice ?? null,
          r.modalPrice,
          r.originalMinPrice ?? r.minPrice ?? null,
          r.originalMaxPrice ?? r.maxPrice ?? null,
          r.originalModalPrice ?? r.modalPrice,
          r.sourceUnit || 'unverified',
          r.displayUnit || r.priceUnit || 'unverified',
          r.conversionFactor ?? null,
          r.priceUnit || 'unverified',
          r.unitVerified ? 1 : 0,
          r.unitVerificationSource ?? null,
          r.unitConverted ? 1 : 0,
          r.arrivalDate,
          r.arrivalDateRaw || r.arrivalDate,
          r.fetchedAt ?? null,
          r.publishedAt ?? null,
          r.cachedAt || nowIso,
          r.revision || 1,
          snapshotRunId,
          r.hasConflict ? 1 : 0,
          r.raw ? JSON.stringify(r.raw) : null,
        ]
      );
    }
  });

  return records.length;
}

/**
 * Fast-path targeted upsert directly into `market_prices` (isStaged = 0)
 * without overwriting activeSnapshotRunId or deleting existing cached rows.
 */
export async function upsertTargetedMarketPrices(
  records: MarketPriceRecord[],
  customDb?: SqliteLikeDb
): Promise<number> {
  if (!Array.isArray(records) || records.length === 0) return 0;
  const db = getDb(customDb);
  const nowIso = new Date().toISOString();

  db.withTransactionSync(() => {
    for (const r of records) {
      db.runSync(
        `INSERT OR REPLACE INTO market_prices (
          recordKey, sourceId, sourceAttribution, resourceId, productCategory, marketPriceType,
          state, district, districtKey, market, marketKey, commodity, commodityKey, commodityTa,
          cropId, variety, varietyKey, grade, minPrice, maxPrice, modalPrice,
          originalMinPrice, originalMaxPrice, originalModalPrice, sourceUnit, displayUnit,
          conversionFactor, priceUnit, unitVerified, unitVerificationSource, unitConverted,
          arrivalDate, arrivalDateRaw, fetchedAt, publishedAt, cachedAt, revision, snapshotRunId,
          hasConflict, isStaged, rawJson
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?);`,
        [
          r.recordKey,
          r.sourceId || 'data.gov.in',
          r.sourceAttribution || 'Data.gov.in AGMARKNET',
          r.resourceId || '9ef84268-d588-465a-a308-a864a43d0070',
          r.productCategory || 'crop',
          r.marketPriceType || 'wholesale_mandi',
          r.state || 'Tamil Nadu',
          r.district,
          r.districtKey || normKey(r.district),
          r.market,
          r.marketKey || normKey(r.market),
          r.commodity,
          r.commodityKey || normKey(r.commodity),
          r.commodityTa ?? null,
          r.cropId ?? null,
          r.variety || '',
          r.varietyKey || normKey(r.variety),
          r.grade || '',
          r.minPrice ?? null,
          r.maxPrice ?? null,
          r.modalPrice,
          r.originalMinPrice ?? r.minPrice ?? null,
          r.originalMaxPrice ?? r.maxPrice ?? null,
          r.originalModalPrice ?? r.modalPrice,
          r.sourceUnit || 'unverified',
          r.displayUnit || r.priceUnit || 'unverified',
          r.conversionFactor ?? null,
          r.priceUnit || 'unverified',
          r.unitVerified ? 1 : 0,
          r.unitVerificationSource ?? null,
          r.unitConverted ? 1 : 0,
          r.arrivalDate,
          r.arrivalDateRaw || r.arrivalDate,
          r.fetchedAt ?? null,
          r.publishedAt ?? null,
          r.cachedAt || nowIso,
          r.revision || 1,
          r.snapshotRunId || 'targeted',
          r.hasConflict ? 1 : 0,
          r.raw ? JSON.stringify(r.raw) : null,
        ]
      );
    }
  });

  return records.length;
}

export async function commitStagedMarketSnapshot(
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
): Promise<MarketSyncState> {
  const db = getDb(customDb);
  const nowIso = new Date().toISOString();
  const {
    snapshotRunId,
    latestSourceArrivalDate,
    totalRecords,
    syncCursor = null,
    watermark = null,
    nextEligibleRefreshAt = null,
  } = params;

  db.withTransactionSync(() => {
    db.runSync('DELETE FROM market_prices WHERE snapshotRunId != ?;', [snapshotRunId]);
    db.runSync(
      `INSERT OR REPLACE INTO market_prices (
        recordKey, sourceId, sourceAttribution, resourceId, productCategory, marketPriceType,
        state, district, districtKey, market, marketKey, commodity, commodityKey, commodityTa,
        cropId, variety, varietyKey, grade, minPrice, maxPrice, modalPrice,
        originalMinPrice, originalMaxPrice, originalModalPrice, sourceUnit, displayUnit,
        conversionFactor, priceUnit, unitVerified, unitVerificationSource, unitConverted,
        arrivalDate, arrivalDateRaw, fetchedAt, publishedAt, cachedAt, revision, snapshotRunId,
        hasConflict, isStaged, rawJson
      )
      SELECT
        recordKey, sourceId, sourceAttribution, resourceId, productCategory, marketPriceType,
        state, district, districtKey, market, marketKey, commodity, commodityKey, commodityTa,
        cropId, variety, varietyKey, grade, minPrice, maxPrice, modalPrice,
        originalMinPrice, originalMaxPrice, originalModalPrice, sourceUnit, displayUnit,
        conversionFactor, priceUnit, unitVerified, unitVerificationSource, unitConverted,
        arrivalDate, arrivalDateRaw, fetchedAt, publishedAt, ?, revision, snapshotRunId,
        hasConflict, 0, rawJson
      FROM market_prices_staged WHERE snapshotRunId = ?;`,
      [nowIso, snapshotRunId]
    );
    db.runSync('DELETE FROM market_prices_staged;');

    db.runSync('DELETE FROM market_directory;');
    db.runSync(
      `INSERT OR REPLACE INTO market_directory (districtKey, district, marketKey, market, snapshotRunId)
       SELECT DISTINCT districtKey, district, marketKey, market, ?
       FROM market_prices WHERE isStaged = 0;`,
      [snapshotRunId]
    );

    db.runSync('DELETE FROM market_commodities;');
    db.runSync(
      `INSERT OR REPLACE INTO market_commodities (commodityKey, commodity, commodityTa, cropId, mappingStatus, marketCount, snapshotRunId)
       SELECT commodityKey, MAX(commodity), MAX(commodityTa), MAX(cropId),
         CASE WHEN MAX(cropId) IS NOT NULL THEN 'mapped' ELSE 'unmapped' END,
         COUNT(DISTINCT marketKey), ?
       FROM market_prices WHERE isStaged = 0
       GROUP BY commodityKey;`,
      [snapshotRunId]
    );

    db.runSync(
      `INSERT INTO market_sync_state (
        scopeKey, activeSnapshotRunId, stagedSnapshotRunId, latestSourceArrivalDate,
        lastSyncedAt, lastAttemptedAt, nextEligibleRefreshAt, syncCursor, watermark,
        lastSyncStatus, totalRecords, recordsDownloaded, recordsChanged, lastError
      ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'complete', ?, ?, ?, NULL)
      ON CONFLICT(scopeKey) DO UPDATE SET
        activeSnapshotRunId = excluded.activeSnapshotRunId,
        stagedSnapshotRunId = NULL,
        latestSourceArrivalDate = excluded.latestSourceArrivalDate,
        lastSyncedAt = excluded.lastSyncedAt,
        lastAttemptedAt = excluded.lastAttemptedAt,
        nextEligibleRefreshAt = excluded.nextEligibleRefreshAt,
        syncCursor = excluded.syncCursor,
        watermark = excluded.watermark,
        lastSyncStatus = 'complete',
        totalRecords = excluded.totalRecords,
        recordsDownloaded = excluded.recordsDownloaded,
        recordsChanged = excluded.recordsChanged,
        lastError = NULL;`,
      [
        DEFAULT_SCOPE_KEY,
        snapshotRunId,
        latestSourceArrivalDate,
        nowIso,
        nowIso,
        nextEligibleRefreshAt,
        syncCursor,
        watermark,
        totalRecords,
        totalRecords,
        totalRecords,
      ]
    );
  });

  return getMarketSyncState(DEFAULT_SCOPE_KEY, db);
}

export async function commitIncrementalMarketChanges(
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
): Promise<MarketSyncState> {
  const db = getDb(customDb);
  const nowIso = new Date().toISOString();
  const {
    snapshotRunId,
    stagingRunId,
    invalidatedKeys,
    syncCursor,
    watermark,
    latestSourceArrivalDate,
    nextEligibleRefreshAt,
    recordsDownloaded,
    recordsChanged,
  } = params;
  const stageKey = stagingRunId || snapshotRunId;

  db.withTransactionSync(() => {
    for (const key of invalidatedKeys) {
      db.runSync('DELETE FROM market_prices WHERE recordKey = ?;', [key]);
    }

    db.runSync(
      `INSERT OR REPLACE INTO market_prices (
        recordKey, sourceId, sourceAttribution, resourceId, productCategory, marketPriceType,
        state, district, districtKey, market, marketKey, commodity, commodityKey, commodityTa,
        cropId, variety, varietyKey, grade, minPrice, maxPrice, modalPrice,
        originalMinPrice, originalMaxPrice, originalModalPrice, sourceUnit, displayUnit,
        conversionFactor, priceUnit, unitVerified, unitVerificationSource, unitConverted,
        arrivalDate, arrivalDateRaw, fetchedAt, publishedAt, cachedAt, revision, snapshotRunId,
        hasConflict, isStaged, rawJson
      )
      SELECT
        recordKey, sourceId, sourceAttribution, resourceId, productCategory, marketPriceType,
        state, district, districtKey, market, marketKey, commodity, commodityKey, commodityTa,
        cropId, variety, varietyKey, grade, minPrice, maxPrice, modalPrice,
        originalMinPrice, originalMaxPrice, originalModalPrice, sourceUnit, displayUnit,
        conversionFactor, priceUnit, unitVerified, unitVerificationSource, unitConverted,
        arrivalDate, arrivalDateRaw, fetchedAt, publishedAt, ?, revision, ?,
        hasConflict, 0, rawJson
      FROM market_prices_staged WHERE snapshotRunId = ?;`,
      [nowIso, snapshotRunId, stageKey]
    );
    db.runSync('DELETE FROM market_prices_staged;');

    if (recordsChanged > 0 || invalidatedKeys.length > 0) {
      db.runSync('DELETE FROM market_directory;');
      db.runSync(
        `INSERT OR REPLACE INTO market_directory (districtKey, district, marketKey, market, snapshotRunId)
         SELECT DISTINCT districtKey, district, marketKey, market, ?
         FROM market_prices WHERE isStaged = 0;`,
        [snapshotRunId]
      );

      db.runSync('DELETE FROM market_commodities;');
      db.runSync(
        `INSERT OR REPLACE INTO market_commodities (commodityKey, commodity, commodityTa, cropId, mappingStatus, marketCount, snapshotRunId)
         SELECT commodityKey, MAX(commodity), MAX(commodityTa), MAX(cropId),
           CASE WHEN MAX(cropId) IS NOT NULL THEN 'mapped' ELSE 'unmapped' END,
           COUNT(DISTINCT marketKey), ?
         FROM market_prices WHERE isStaged = 0
         GROUP BY commodityKey;`,
        [snapshotRunId]
      );
    }

    const cntRow = db.getFirstSync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM market_prices WHERE isStaged = 0;'
    );
    const totalCount = Number(cntRow?.cnt || 0);

    db.runSync(
      `INSERT INTO market_sync_state (
        scopeKey, activeSnapshotRunId, stagedSnapshotRunId, latestSourceArrivalDate,
        lastSyncedAt, lastAttemptedAt, nextEligibleRefreshAt, syncCursor, watermark,
        lastSyncStatus, totalRecords, recordsDownloaded, recordsChanged, lastError
      ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'complete', ?, ?, ?, NULL)
      ON CONFLICT(scopeKey) DO UPDATE SET
        activeSnapshotRunId = COALESCE(excluded.activeSnapshotRunId, market_sync_state.activeSnapshotRunId),
        stagedSnapshotRunId = NULL,
        latestSourceArrivalDate = COALESCE(excluded.latestSourceArrivalDate, market_sync_state.latestSourceArrivalDate),
        lastSyncedAt = excluded.lastSyncedAt,
        lastAttemptedAt = excluded.lastAttemptedAt,
        nextEligibleRefreshAt = excluded.nextEligibleRefreshAt,
        syncCursor = COALESCE(excluded.syncCursor, market_sync_state.syncCursor),
        watermark = COALESCE(excluded.watermark, market_sync_state.watermark),
        lastSyncStatus = 'complete',
        totalRecords = excluded.totalRecords,
        recordsDownloaded = excluded.recordsDownloaded,
        recordsChanged = excluded.recordsChanged,
        lastError = NULL;`,
      [
        DEFAULT_SCOPE_KEY,
        snapshotRunId,
        latestSourceArrivalDate,
        nowIso,
        nowIso,
        nextEligibleRefreshAt,
        syncCursor,
        watermark,
        totalCount,
        recordsDownloaded,
        recordsChanged,
      ]
    );
  });

  return getMarketSyncState(DEFAULT_SCOPE_KEY, db);
}

export async function markMarketSyncAttempt(
  params: {
    lastAttemptedAt: string;
    lastError?: string | null;
    status?: 'idle' | 'importing' | 'complete' | 'failed';
  },
  customDb?: SqliteLikeDb
): Promise<void> {
  const db = getDb(customDb);
  db.runSync(
    `INSERT INTO market_sync_state (scopeKey, lastAttemptedAt, lastSyncStatus, lastError)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(scopeKey) DO UPDATE SET
       lastAttemptedAt = excluded.lastAttemptedAt,
       lastSyncStatus = excluded.lastSyncStatus,
       lastError = excluded.lastError;`,
    [
      DEFAULT_SCOPE_KEY,
      params.lastAttemptedAt,
      params.status || 'failed',
      params.lastError ?? null,
    ]
  );
}

export async function rollbackStagedMarketSnapshot(
  snapshotRunId: string,
  errorMessage?: string,
  customDb?: SqliteLikeDb
): Promise<void> {
  const db = getDb(customDb);
  const nowIso = new Date().toISOString();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM market_prices_staged;');
    db.runSync(
      `INSERT INTO market_sync_state (scopeKey, stagedSnapshotRunId, lastAttemptedAt, lastSyncStatus, lastError)
       VALUES (?, NULL, ?, 'failed', ?)
       ON CONFLICT(scopeKey) DO UPDATE SET
         stagedSnapshotRunId = NULL,
         lastAttemptedAt = excluded.lastAttemptedAt,
         lastSyncStatus = 'failed',
         lastError = excluded.lastError;`,
      [DEFAULT_SCOPE_KEY, nowIso, errorMessage || 'Import rolled back']
    );
  });
}

export async function getMarketSyncState(
  scopeKey = DEFAULT_SCOPE_KEY,
  customDb?: SqliteLikeDb
): Promise<MarketSyncState> {
  const db = getDb(customDb);
  const row = db.getFirstSync<MarketSyncState>(
    'SELECT * FROM market_sync_state WHERE scopeKey = ? LIMIT 1;',
    [scopeKey]
  );
  if (!row) {
    return {
      scopeKey,
      activeSnapshotRunId: null,
      stagedSnapshotRunId: null,
      latestSourceArrivalDate: null,
      lastSyncedAt: null,
      lastSyncStatus: 'idle',
      totalRecords: 0,
      lastError: null,
    };
  }
  return row;
}

export async function queryLocalMarketPrices(
  params: MarketQueryParams = {},
  customDb?: SqliteLikeDb
): Promise<MarketQueryResult> {
  const db = getDb(customDb);
  const syncState = await getMarketSyncState(DEFAULT_SCOPE_KEY, db);

  const where: string[] = ['isStaged = 0'];
  const args: unknown[] = [];

  if (params.district) {
    where.push('districtKey = ?');
    args.push(normKey(params.district));
  }
  if (params.market) {
    where.push('marketKey = ?');
    args.push(normKey(params.market));
  }
  if (params.commodity) {
    where.push('commodityKey = ?');
    args.push(normKey(params.commodity));
  }
  if (params.cropId) {
    where.push('cropId = ?');
    args.push(normKey(params.cropId));
  }
  if (params.variety) {
    where.push('varietyKey = ?');
    args.push(normKey(params.variety));
  }
  if (params.grade) {
    where.push('LOWER(grade) = ?');
    args.push(normKey(params.grade));
  }
  if (params.productCategory) {
    where.push('productCategory = ?');
    args.push(params.productCategory);
  }
  if (params.arrivalDate) {
    where.push('arrivalDate = ?');
    args.push(params.arrivalDate.trim());
  }
  if (params.search && params.search.trim()) {
    const like = `%${normKey(params.search)}%`;
    where.push('(commodityKey LIKE ? OR marketKey LIKE ? OR districtKey LIKE ? OR varietyKey LIKE ?)');
    args.push(like, like, like, like);
  }

  const whereSql = where.join(' AND ');
  const countRow = db.getFirstSync<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM market_prices WHERE ${whereSql};`,
    args
  );
  const total = Number(countRow?.cnt || 0);

  const safeLimit = Math.max(1, Math.min(Number(params.limit) || 25, 100));
  const safePage = Math.max(1, Number(params.page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const rows = db.getAllSync<Record<string, unknown>>(
    `SELECT * FROM market_prices WHERE ${whereSql}
     ORDER BY arrivalDate DESC, modalPrice DESC, recordKey ASC
     LIMIT ? OFFSET ?;`,
    [...args, safeLimit, offset]
  );

  const records: MarketPriceRecord[] = rows.map((r) => ({
    recordKey: String(r.recordKey),
    sourceId: String(r.sourceId),
    sourceAttribution: String(r.sourceAttribution),
    resourceId: String(r.resourceId),
    productCategory: r.productCategory as MarketPriceRecord['productCategory'],
    marketPriceType: r.marketPriceType as MarketPriceRecord['marketPriceType'],
    state: String(r.state),
    district: String(r.district),
    districtKey: String(r.districtKey),
    market: String(r.market),
    marketKey: String(r.marketKey),
    commodity: String(r.commodity),
    commodityKey: String(r.commodityKey),
    commodityTa: r.commodityTa ? String(r.commodityTa) : null,
    cropId: r.cropId ? String(r.cropId) : null,
    variety: String(r.variety || ''),
    varietyKey: String(r.varietyKey || ''),
    grade: String(r.grade || ''),
    minPrice: r.minPrice === null || r.minPrice === undefined ? null : Number(r.minPrice),
    maxPrice: r.maxPrice === null || r.maxPrice === undefined ? null : Number(r.maxPrice),
    modalPrice: Number(r.modalPrice),
    originalMinPrice:
      r.originalMinPrice === null || r.originalMinPrice === undefined ? null : Number(r.originalMinPrice),
    originalMaxPrice:
      r.originalMaxPrice === null || r.originalMaxPrice === undefined ? null : Number(r.originalMaxPrice),
    originalModalPrice:
      r.originalModalPrice === null || r.originalModalPrice === undefined
        ? null
        : Number(r.originalModalPrice),
    sourceUnit: r.sourceUnit ? String(r.sourceUnit) : 'unverified',
    displayUnit: r.displayUnit ? String(r.displayUnit) : String(r.priceUnit || 'unverified'),
    conversionFactor:
      r.conversionFactor === null || r.conversionFactor === undefined ? null : Number(r.conversionFactor),
    priceUnit: String(r.priceUnit || 'unverified'),
    unitVerified: Boolean(r.unitVerified),
    unitVerificationSource: r.unitVerificationSource ? String(r.unitVerificationSource) : null,
    unitConverted: Boolean(r.unitConverted),
    arrivalDate: String(r.arrivalDate),
    arrivalDateRaw: String(r.arrivalDateRaw),
    fetchedAt: r.fetchedAt ? String(r.fetchedAt) : null,
    publishedAt: r.publishedAt ? String(r.publishedAt) : null,
    cachedAt: String(r.cachedAt),
    revision: Number(r.revision || 1),
    snapshotRunId: String(r.snapshotRunId),
    hasConflict: Boolean(r.hasConflict),
  }));

  const anyCommitted = Boolean(syncState.activeSnapshotRunId) || total > 0;

  return {
    records,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.ceil(total / safeLimit),
    isOfflineCache: true,
    freshnessStatus: computeFreshness(syncState.latestSourceArrivalDate, anyCommitted),
    latestSourceArrivalDate: syncState.latestSourceArrivalDate,
    lastSyncedAt: syncState.lastSyncedAt,
    activeSnapshotRunId: syncState.activeSnapshotRunId,
    storageEngine: 'sqlite',
  };
}

export async function getLocalMarketDirectory(
  district?: string,
  customDb?: SqliteLikeDb
): Promise<MarketDirectoryDistrict[]> {
  const db = getDb(customDb);
  const rows = district
    ? db.getAllSync<{ district: string; districtKey: string; market: string }>(
        'SELECT district, districtKey, market FROM market_directory WHERE districtKey = ? ORDER BY district ASC, market ASC;',
        [normKey(district)]
      )
    : db.getAllSync<{ district: string; districtKey: string; market: string }>(
        'SELECT district, districtKey, market FROM market_directory ORDER BY district ASC, market ASC;'
      );

  const grouped = new Map<string, MarketDirectoryDistrict>();
  for (const r of rows) {
    if (!grouped.has(r.districtKey)) {
      grouped.set(r.districtKey, {
        district: r.district,
        districtKey: r.districtKey,
        markets: [],
        marketCount: 0,
      });
    }
    const entry = grouped.get(r.districtKey)!;
    entry.markets.push(r.market);
    entry.marketCount = entry.markets.length;
  }
  return Array.from(grouped.values());
}

export async function getLocalMarketCommodities(
  customDb?: SqliteLikeDb,
  options?: { district?: string }
): Promise<MarketCommoditySummary[]> {
  const db = getDb(customDb);
  const districtKey = options?.district ? normKey(options.district) : '';
  const rows = districtKey
    ? db.getAllSync<{
        commodity: string;
        commodityKey: string;
        commodityTa: string | null;
        cropId: string | null;
        mappingStatus: 'mapped' | 'unmapped';
        marketCount: number;
      }>(
        `SELECT commodityKey, MAX(commodity) AS commodity, MAX(commodityTa) AS commodityTa,
           MAX(cropId) AS cropId,
           CASE WHEN MAX(cropId) IS NOT NULL THEN 'mapped' ELSE 'unmapped' END AS mappingStatus,
           COUNT(DISTINCT marketKey) AS marketCount
         FROM market_prices
         WHERE isStaged = 0 AND districtKey = ?
         GROUP BY commodityKey
         ORDER BY commodity ASC;`,
        [districtKey]
      )
    : db.getAllSync<{
        commodity: string;
        commodityKey: string;
        commodityTa: string | null;
        cropId: string | null;
        mappingStatus: 'mapped' | 'unmapped';
        marketCount: number;
      }>('SELECT * FROM market_commodities ORDER BY commodity ASC;');

  return rows.map((r) => ({
    commodity: r.commodity,
    commodityKey: r.commodityKey,
    commodityTa: r.commodityTa ?? null,
    cropId: r.cropId ?? null,
    mappingStatus: r.mappingStatus,
    marketCount: Number(r.marketCount || 0),
  }));
}
