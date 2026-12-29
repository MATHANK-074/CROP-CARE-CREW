# Phase 9.5 — Smart Scheduled Backend Market Synchronization Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.5 — Centralized Scheduled Synchronization & Locking  
**Status:** Complete (Ready for Phase 9.6 Approval)

---

## 1. Modified & Created Files

| File | Action | Summary |
| :--- | :--- | :--- |
| `server/models/MarketSyncLock.js` | Created | Durable MongoDB lease schema (`market_sync_locks`) with `lockKey` unique index, `ownerId`, monotonic `fencingToken`, `heartbeatAt`, and `expiresAt`. |
| `server/models/MarketCollectionRun.js` | Updated | Added `latestSourceArrivalDate`, `lockOwnerId`, and `fencingToken`. |
| `server/services/marketIngestionService.js` | Updated | Fixed Phase 9.4 publication safety: `publishedAt` is now stamped only upon complete snapshot publication, `verifyLockFn` prevents expired workers from publishing, and `getIncrementalMarketChanges()` filters `{ publishedAt: { $ne: null } }`. |
| `server/services/marketSchedulerService.js` | Created | Configurable `node-schedule` orchestrator, startup catch-up policy, MongoDB readiness check, durable lease + heartbeat, orphaned run recovery, `getMarketSyncStatus()`, and extensible `SOURCE_POLICIES`. |
| `server/scripts/syncMarketPrices.js` | Created | Secure manual administrative CLI (`node scripts/syncMarketPrices.js [--force]`) using the same lock & ingestion pipeline without exposing `GOV_API_KEY`. |
| `server/server.js` | Updated | Wired `startMarketScheduler()` after MongoDB connection and `stopMarketScheduler()` on `SIGINT`/`SIGTERM`. |
| `server/tests/marketSchedulerService.test.js` | Created | 20-case test suite using isolated MongoDB (`krishiguard_market_phase95_test`) and the TN fixture subset. |

---

## 2. Scheduler Configuration & Refresh Policy

- **Defaults (`parseMarketSyncConfig`):**
  - `MARKET_SYNC_ENABLED=false` (disabled by default until explicitly enabled)
  - `MARKET_SYNC_INTERVAL_HOURS=6` (configurable `1–168`; initial policy, not a verified upstream cadence)
  - `MARKET_SYNC_MIN_INTERVAL_MINUTES=30` (quota cooldown across restarts/manual runs)
  - `MARKET_SYNC_ON_STARTUP=true`
  - `MARKET_SYNC_STATE=Tamil Nadu`
  - `MARKET_SYNC_TIMEZONE=Asia/Kolkata`
- **Startup & Refresh Policy:** Starts only when `mongoose.connection.readyState === 1`. Skips collection when the latest published snapshot is `< intervalHours` old (`snapshot_fresh`) or when an attempt occurred within `minIntervalMinutes` (`min_interval_cooldown`). Triggers collection when no snapshot exists (`no_published_snapshot`) or when overdue (`snapshot_overdue`). Tracks `latestSourceArrivalDate` separately from `publishedAt`.

---

## 3. Concurrency, Quota & Publication Safety Findings

- **Durable MongoDB Lease:** Atomic `findOneAndUpdate` acquisition with `ownerId`, `expiresAt`, and incrementing `fencingToken`; periodic heartbeat renewal (`leaseDurationMs / 3`); owner-verified release.
- **Publication Safety Fix Discovered & Resolved:** Phase 9.4 `getIncrementalMarketChanges` previously queried `{ stateKey }` without `publishedAt: { $ne: null }`, which could expose records from partial runs. Fixed by stamping `publishedAt` only when `isCompleteCollection === true`, checking `verifyLockFn()` right before promotion, and filtering `publishedAt: { $ne: null }` in incremental sync.
- **Quota Protection:** Single retry/backoff/429 layer inside `govPriceService.fetchAgmarknetRecords()`, `minIntervalMinutes` cooldown, and `maxPages`/`maxRequests` bounds.

---

## 4. Deployment Limitations

- An in-process `node-schedule` scheduler cannot execute while the Node.js backend process is stopped or sleeping (e.g. free-tier PaaS sleep). Startup catch-up (`MARKET_SYNC_ON_STARTUP=true`) mitigates missed runs when the process wakes, bounded by `minIntervalMinutes` to prevent restart storms.

---

## 5. Targeted Test Results

Executed `node --test govPriceService.test.js marketNormalizationService.test.js marketIngestionService.test.js marketSchedulerService.test.js`:
- **33/33 test groups passed (0 failed, 0 skipped)** across Phase 9.2 (10), Phase 9.3 (12), Phase 9.4 (6), and Phase 9.5 (5 test groups covering all 20 scheduler/lock/publication cases).

---

## 6. Unresolved Blockers & Phase 9.6 Recommendations

- **Unresolved Blockers:** `priceUnit` remains `'unverified'`; `MARKET_SYNC_ENABLED` remains `false` by default until explicitly enabled in deployment.
- **Phase 9.6 Recommendations:** Implement authenticated/public read-only market intelligence endpoints (`GET /api/market/prices`, personalized farm/crop query endpoint using active farm district + `CultivationCycle` crops, and `GET /api/market/sync` incremental cursor endpoint reading from `MarketPrice` where `publishedAt != null`).
