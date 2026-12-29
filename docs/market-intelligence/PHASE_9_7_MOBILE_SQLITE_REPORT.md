# Phase 9.7 — Mobile SQLite Market Data Foundation Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.7 — Persistent Mobile SQLite Market Repository  
**Status:** Complete (Ready for Phase 9.8 Approval)

---

## 1. Modified & Created Files

| File | Action | Summary |
| :--- | :--- | :--- |
| `mobile app/types/market.ts` | Created | Typed contracts for `MarketPriceRecord`, `MarketSyncState`, `MarketQueryParams`, `MarketQueryResult`, `MarketDirectoryDistrict`, `MarketCommoditySummary`, `MarketImportProgress`, and `OfflinePersonalizedCropPricesResult`. |
| `mobile app/services/market/marketDb.d.ts` | Created | Cross-platform TypeScript declarations and `SqliteLikeDb` interface. |
| `mobile app/services/market/marketDb.native.ts` | Created | Reuses `krishiguard_cache.db` via `expo-sqlite` with versioned idempotent migrations (`v1`), staged snapshot import/commit/rollback, parameterized queries, and 5 targeted indexes. |
| `mobile app/services/market/marketDb.web.ts` | Created | `AsyncStorage`-backed web fallback implementing the identical TypeScript interface without importing `expo-sqlite`. |
| `mobile app/services/market/marketSyncClient.ts` | Created | Explicitly callable `importInitialMarketSnapshot()` (snapshot-ID verified multi-page staged import) and `getOfflinePersonalizedCropPrices()` (user/farm-scoped active cultivation matching). |
| `server/tests/mobileMarketDb.test.js` | Created | 22-case test suite executing compiled `marketDb.native.ts` & `marketSyncClient.ts` against real `node:sqlite` (`DatabaseSync`) and the actual 6,476-record Tamil Nadu fixture. |

---

## 2. SQLite Schema, Indexes & Non-Destructive Migration

- **Shared Database:** Reuses `krishiguard_cache.db` (`farm_records`, `plot_records`, `farm_outbox`, `farm_weather_cache` remain untouched).
- **Versioned Migration (`market_schema_migrations`):** Version `1` creates:
  - `market_prices` (PK `recordKey`, `isStaged` flag, source/normalized/raw fields, future livestock `productCategory` & `marketPriceType`, `priceUnit`, `unitVerified`)
  - `market_sync_state` (PK `scopeKey`, `activeSnapshotRunId`, `stagedSnapshotRunId`, `latestSourceArrivalDate`, `lastSyncedAt`, `lastSyncStatus`, `totalRecords`, `lastError`)
  - `market_directory` (PK `(districtKey, marketKey)`)
  - `market_commodities` (PK `commodityKey`)
- **Indexes:**
  - `idx_market_prices_snapshot_dist_comm` `(isStaged, snapshotRunId, districtKey, commodityKey)`
  - `idx_market_prices_comm_date` `(commodityKey, arrivalDate DESC)`
  - `idx_market_prices_market_date` `(marketKey, arrivalDate DESC)`
  - `idx_market_prices_category` `(productCategory, isStaged)`
  - `idx_market_prices_crop_id` `(cropId, districtKey, arrivalDate DESC)`

---

## 3. Staged Snapshot Import & Offline Read Behaviour

- `importInitialMarketSnapshot()` downloads pages from `/api/market/records`, verifies `snapshotRunId` consistency across all pages, stages rows with `isStaged = 1`, and commits atomically via `commitStagedMarketSnapshot()`.
- On mid-download failure or snapshot change, `rollbackStagedMarketSnapshot()` removes only `isStaged = 1` rows, preserving the previous valid snapshot.
- `queryLocalMarketPrices()` reads `isStaged = 0` rows offline with parameterized SQL, returning `empty_cache` when empty and `stale` when `latestSourceArrivalDate` exceeds 36 hours.
- Public market records are shared across users; private farm/cultivation personalization is filtered per `userId` and `activeFarm.farmId`.

---

## 4. Storage & Performance Measurements (6,476-Record TN Fixture on `node:sqlite`)

- **Normalized Records Imported:** `6,476`
- **Staged Import + Atomic Commit Duration:** `304 ms`
- **SQLite Database Size Increase:** `6,756 KB` (~`6.6 MB`)
- **Indexed District Query (`district='Erode'`, limit 25):** `1.53 ms`
- **Commodity Search Query (`search='tomato'`, limit 25):** `13.64 ms`

---

## 5. Verification Status

- **TypeScript (`mobile app`):** `npx tsc --noEmit` passed with exit code `0`.
- **SQLite & Repository Tests (`node --test server/tests/mobileMarketDb.test.js`):** **4/4 test groups passed (0 failed, 0 skipped)** covering all 22 cases using real `node:sqlite` (`DatabaseSync`).
- **Physical Android Verification:** Not yet performed in this phase (verified via `node:sqlite` + TypeScript compilation; on-device `expo-sqlite` verification to be completed in Phase 9.9).

---

## 6. Remaining Blockers & Phase 9.8 Recommendations

- **Remaining Blockers:** `priceUnit` remains `'unverified'`; physical Android `expo-sqlite` runtime check pending Phase 9.9.
- **Phase 9.8 Recommendations:** Add incremental `/api/market/sync` endpoint on the backend (reusing `getIncrementalMarketChanges`) and wire `marketSyncClient.ts` to `syncService` reconnect, app launch, and `AppState` resume triggers with retry/backoff and cursor checkpointing.
