# MI-03 — Market Intelligence Performance Optimization Report

## 1. Bottleneck Profiling & Root Cause

- **Before (~180s on cold start):**
  - [market.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/market.tsx) read only local SQLite (`getOfflinePersonalizedCropPrices`) and waited for `useMarketSync()` → `startMarketSyncCoordinator()` → `importInitialMarketSnapshot()` in [marketSyncClient.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketSyncClient.ts).
  - On a cold cache (`activeSnapshotRunId === null`), `importInitialMarketSnapshot()` downloaded the entire statewide dataset (~65 sequential pages × 500 records = ~32,413 records) and staged them into SQLite **before** committing to `market_prices` and rendering Erode Potato and Onion prices (~180 seconds on physical Android).

## 2. Optimization Implemented

1. **Decoupled Targeted Fast-Path (`fetchAndCacheTargetedCropPrices`):**
   - Added `upsertTargetedMarketPrices()` to [marketDb.d.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketDb.d.ts), [marketDb.native.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketDb.native.ts), and [marketDb.web.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketDb.web.ts) to insert targeted records directly into `market_prices` (`isStaged = 0`) in a single atomic transaction without overwriting `activeSnapshotRunId` or deleting existing cached rows.
   - Added `fetchAndCacheTargetedCropPrices()` to [marketSyncClient.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketSyncClient.ts) calling `GET /api/market/my-crops?farmId=<farmId>` (1 lightweight request) and caching the returned observations immediately.
2. **Immediate Cache-First Render + Non-Blocking Background Sync:**
   - [market.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/market.tsx) renders local SQLite cached prices immediately on mount/focus/farm switch, then runs `fetchAndCacheTargetedCropPrices()` independently with request-sequence cancellation (`targetedSeqRef`) when switching farms/districts.
   - Broader statewide synchronization remains non-blocking and resumable in the background via `marketSyncCoordinator.ts`.

## 3. Measured Before & After Performance

| Metric | Before | After |
|---|---|---|
| Cold-start crop price API requests before render | ~65 sequential pages (`32,413` records) | **1** targeted request (`GET /api/market/my-crops?farmId=...`) |
| Targeted district API latency (LAN `10.94.181.212:5001`) | ~180,000 ms (full snapshot wait) | **1,529 ms** (`GET /api/market/records?district=Erode&limit=30`) |
| SQLite / E2E sync benchmark (`e2eMarketReliability.test.js`) | — | `overviewMs: 71.23ms`, `initSyncMs: 2,817ms` (local), `6,476` SQLite rows imported in `1,921ms`, district query `10.74ms` |

## 4. Modified Files

- [marketDb.d.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketDb.d.ts)
- [marketDb.native.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketDb.native.ts)
- [marketDb.web.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketDb.web.ts)
- [marketSyncClient.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/market/marketSyncClient.ts)
- [market.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/app/market.tsx)

## 5. Regression Test Results & Remaining Limitations

- `npx tsc --noEmit` (`mobile app/`): **0 errors**
- `node server/tests/mobileMarketDb.test.js`: **4/4 passed**
- `node server/tests/marketQueryService.test.js`: **7/7 passed**
- `node server/tests/e2eMarketReliability.test.js`: **1/1 passed**
- **Remaining Limitation:** End-to-end 1–3s cold-start timing on the physical Android device in Expo Go must be measured on-device before claiming physical-device confirmation.
