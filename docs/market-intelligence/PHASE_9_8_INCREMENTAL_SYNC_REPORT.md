# Phase 9.8 — Intelligent Incremental Market Synchronization Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.8 — Incremental Online/Offline Synchronization  
**Status:** Complete (Ready for Phase 9.9 Approval)

---

## 1. Modified & Created Files

| File | Action | Summary |
| :--- | :--- | :--- |
| `server/models/MarketPrice.js` | Updated | Added `isInvalidated` and `invalidatedAt` fields for explicit record invalidation propagation. |
| `server/services/marketIngestionService.js` | Updated | Implemented opaque base64url cursor (`encodeSyncCursor`/`decodeSyncCursor`), upper `watermark` pinning across multi-page batches (`watermark: null` when `hasMore === false`), `(updatedAt, _id)` tie-breaking, `resetRequired` on invalid cursors, and `invalidatedKeys` emission. |
| `server/routes/market.js` | Updated | Exposed `GET /api/market/sync` reading only published MongoDB records (`publishedAt != null`). |
| `mobile app/types/market.ts` | Updated | Added `syncCursor`, `watermark`, `nextEligibleRefreshAt`, `lastAttemptedAt`, `recordsDownloaded`, `recordsChanged`, `MarketSyncLifecycleStatus`, and `MarketSyncStatusSnapshot`. |
| `mobile app/services/market/marketDb.d.ts`, `marketDb.native.ts`, `marketDb.web.ts` | Updated | Non-destructive `v2` SQLite migration adding `market_prices_staged` (isolating staged writes from live `market_prices`), `commitIncrementalMarketChanges()`, and `markMarketSyncAttempt()`. |
| `mobile app/services/market/marketSyncClient.ts` | Updated | Added single-flight `syncMarketData()`, 30-min refresh cooldown + manual rate protection, `/api/health-check` reachability check, exponential backoff + jitter, `getMarketSyncStatusSnapshot()`, and `cancelMarketSync()`. |
| `mobile app/services/market/marketSyncCoordinator.ts` | Created | Singleton `AppState` resume + `subscribeNetworkChanges()` reconnect (1500ms debounce) + startup trigger coordinator. |
| `mobile app/hooks/useMarketSync.ts` | Created | Typed React hook exposing `syncSnapshot`, `isManualRefreshing`, and `refreshMarket` for Phase 9.10 UI. |
| `server/tests/incrementalSync.test.js` | Created | End-to-end Express + isolated MongoDB + `node:sqlite` incremental sync test suite. |

---

## 2. Incremental Sync Contract (`GET /api/market/sync`)

- **Query params:** `cursor` (opaque base64url), `sinceUpdatedAt` (fallback ISO timestamp), `limit` (`1–500`, default `200`), `state` (default `Tamil Nadu`).
- **Response:** `{ success, resetRequired, resetReason?, snapshotRunId, watermark, records, invalidatedKeys, nextCursor, hasMore, latestSourceArrivalDate, serverSyncTime }`.
- **Cursor & Watermark Correctness:** Multi-page syncs pin an upper `watermark` (`latestPublishedRun.publishedAt`) across all pages (`hasMore: true`) so concurrent publications never leak mid-pagination; once `hasMore: false`, `nextCursor` clears `watermark: null` so the next sync session advances to the new `latestPublishedRun.publishedAt`.

---

## 3. SQLite Atomicity, Triggers & Failure Recovery

- **Staged Isolation (`market_prices_staged`):** All incoming initial and incremental pages write to `market_prices_staged` without touching `market_prices`. On failure or cancellation, `rollbackStagedMarketSnapshot()` clears only `market_prices_staged`. On completion, `commitIncrementalMarketChanges()` deletes `invalidatedKeys`, upserts from `market_prices_staged` into `market_prices`, rebuilds directory/commodities, and advances `syncCursor`/`watermark` inside a single `withTransactionSync`.
- **Automatic Triggers & Background Caveat:** `marketSyncCoordinator.ts` triggers on startup, `AppState` `'active'` resume, and `subscribeNetworkChanges` reconnect (1500ms debounce) after verifying `/api/health-check` reachability. Android background execution is not guaranteed when suspended/terminated; sync catches up on resume.

---

## 4. Verification Results

- **TypeScript (`mobile app`):** `npx tsc --noEmit` passed with exit code `0`.
- **All Phase 9.2–9.8 Test Suites (`node --test`):** **46/46 test groups passed (0 failed, 0 skipped)** across `govPriceService.test.js`, `marketNormalizationService.test.js`, `marketIngestionService.test.js`, `marketSchedulerService.test.js`, `marketQueryService.test.js`, `mobileMarketDb.test.js`, and `incrementalSync.test.js`.
- **Physical Android Verification:** Not yet performed (simulated HTTP + `node:sqlite` + isolated MongoDB used; physical device/Expo Go verification scheduled in Phase 9.9).

---

## 5. Remaining Blockers & Phase 9.9 Recommendations

- **Remaining Blockers:** `priceUnit` remains `'unverified'`; physical Android verification pending Phase 9.9.
- **Phase 9.9 Recommendations:** Run end-to-end reliability tests covering full 7,197-record TN deduplication → MongoDB → incremental mobile sync → offline restart persistence and physical Android runtime checks.
