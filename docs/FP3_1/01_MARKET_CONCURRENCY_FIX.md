# 01 — Market Refresh Concurrency Fix Report (FP3.1)

## 1. Root Cause
- In `server/services/marketSchedulerService.js`, `runMarketSyncOnce()` had no process-level single-flight guard (`inFlightSyncs`) and no `try/catch` around `collector.fetchAgmarknetRecords()` or `ingestNormalizedMarketData()`.
- When a background `data.gov.in` sync was running or when an upstream/DB error occurred during `POST /api/market/refresh`, `server/routes/market.js` caught the unhandled exception and returned **HTTP 500** (`Unable to refresh market prices. Showing the last published price.`).

## 2. Implemented Fix
- **`server/services/marketSchedulerService.js`**:
  - Added process-level single-flight tracking (`inFlightSyncs`) keyed by `sourceId` so concurrent calls to `runMarketSyncOnce` return `{ success: true, skipped: true, inProgress: true, alreadyRunning: true, reason: 'refresh_already_running' }` without initiating duplicate external API requests or DB writes.
  - Added `lock_held` `inProgress: true, alreadyRunning: true` flags when MongoDB `MarketSyncLock` is held by another worker.
  - Wrapped `collector.fetchAgmarknetRecords()` and `ingestNormalizedMarketData()` in `try/catch` so provider timeouts, network errors, and DB write errors record a `failed` run safely, return `{ success: false, status: 'failed', isPublishedSnapshot: false }`, and ALWAYS release `MarketSyncLock` and clear `inFlightSyncs` in `finally`.
- **`server/routes/market.js`**:
  - `POST /api/market/refresh` returns HTTP `200` with `inProgress: true, alreadyRunning: true, hasNewerData: false, message: 'Market price refresh already in progress. Showing latest published data.'` when a sync is already active, preserving mobile API compatibility and never reporting completion while running.

## 3. Verification (`server/tests/marketRefreshConcurrency.test.js` & Live `5001`)
- `server/tests/marketRefreshConcurrency.test.js`: **2/2 passed** (`0` failed):
  - Background refresh + 2 simultaneous manual refresh requests -> `alreadyRunning: true, inProgress: true`, only `1` collector call, `1` DB write.
  - Provider timeout (`ETIMEDOUT`), upstream `503`, and simulated DB `bulkWrite` failure -> safe fallback preserving cached `INR/kg` Erode onion price (`42 INR/kg`), lock released, immediate retry succeeds.
- `server/tests/marketRefreshE2E.test.js`: **Passed** (`exit code 0`) against live Express `127.0.0.1:5001`.

