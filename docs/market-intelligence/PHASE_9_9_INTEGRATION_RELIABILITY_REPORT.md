# Phase 9.9 — Market Intelligence Integration and Reliability Verification Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.9 — End-to-End Integration, Reliability Audit & Readiness Assessment  
**Status:** Complete  
**Readiness Classification:** **READY WITH DOCUMENTED LIMITATIONS**

---

## 1. Independent Audit & Defects Fixed in Phase 9.9

During independent review of the Phase 9.7–9.8 implementation, two subtle reliability defects were identified and fixed:
1. **Initial-to-Incremental Cursor Clock-Skew Risk (`marketQueryService.js`, `marketSyncClient.ts`):**
   - *Finding:* `syncMarketData()` previously seeded the initial `/api/market/sync?sinceUpdatedAt=...` request with the mobile client's local `nowIso` clock, risking missed records if the device clock was ahead of the server.
   - *Fix:* `GET /api/market/records` now returns `serverSyncWatermark` (from `latestPublishedRun.publishedAt`), and `syncMarketData()` uses `serverSyncWatermark` to establish the initial server-clock cursor.
2. **Orphaned Staging Cleanup After Process Termination (`marketDb.native.ts`):**
   - *Finding:* `commitStagedMarketSnapshot`, `commitIncrementalMarketChanges`, and `rollbackStagedMarketSnapshot` previously deleted `WHERE snapshotRunId = ?`, which could leave orphaned rows from an earlier crashed process in `market_prices_staged`.
   - *Fix:* Single-flight commit and rollback now clear `DELETE FROM market_prices_staged;` completely, preventing unbounded staging table growth.

---

## 2. End-to-End Pipeline & Regression Verification

- **Complete 7,197-Record Tamil Nadu Fixture Flow:**
  - `7,197` raw → `721` exact duplicates removed → `6,476` unique records across `37` districts, `200` markets, `84` commodities (`2026-12-23`) → MongoDB `MarketPrice` publication → Express `GET /api/market/records` & `GET /api/market/sync` → Mobile `syncMarketData()` → SQLite `market_prices` (`node:sqlite`) → Offline `queryLocalMarketPrices()`.
- **All Phase 9.2–9.9 Test Suites (`node --test`):** **47/47 test groups passed (0 failed, 0 skipped)** across:
  - `govPriceService.test.js` (10 groups)
  - `marketNormalizationService.test.js` (12 groups)
  - `marketIngestionService.test.js` (6 groups)
  - `marketSchedulerService.test.js` (5 groups)
  - `marketQueryService.test.js` (6 groups)
  - `mobileMarketDb.test.js` (4 groups)
  - `incrementalSync.test.js` (2 groups)
  - `e2eMarketReliability.test.js` (1 group)
- **Mobile TypeScript:** `npx tsc --noEmit` in `mobile app` passed with exit code `0`.

---

## 3. Measured Performance & Storage (Development Machine — `node:sqlite` + Local MongoDB)

| Metric | Measured Value |
| :--- | :--- |
| Backend `GET /api/market/overview` latency | `85.82 ms` |
| Initial 6,476-record HTTP snapshot payload | `5,109 KB` (~`5.0 MB`, 65 pages × 100) |
| Initial 6,476-record E2E HTTP + SQLite sync duration | `3,600 ms` |
| Incremental 5-record HTTP delta payload | `4.53 KB` |
| SQLite DB size after 6,476 records | `8,960 KB` (before/after repeat no-op sync: `8,960 KB` / `8,960 KB`) |
| SQLite indexed district query (`district='Erode'`) | `3.68 ms` |
| SQLite commodity search (`search='tomato'`) | `30.29 ms` |

*Note: Measurements are from the Windows development machine using `node:sqlite` and local MongoDB; on-device Android `expo-sqlite` timings may differ.*

---

## 4. Physical Android Verification Status: **PENDING**

- `adb` is not available and no physical Android device is connected in this environment.
- **Manual Device Testing Steps (for QA / Developer on Android Dev Build):**
  1. Connect Android device via USB and start `npx expo start --dev-client` + Express backend (`node server.js`).
  2. Fresh install online: verify `market_prices` populates (~6,476 records) and `farm_outbox` remains unaffected.
  3. Enable Airplane Mode: verify offline market query & personalized farm crop prices load without errors.
  4. Force-close & relaunch app offline: verify cached prices persist and show `offline_with_cache`.
  5. Re-enable internet: verify automatic debounced reconnect sync completes without UI freeze.
  6. Switch active farm: verify personalized prices update for the new farm's district without re-downloading the full dataset.

---

## 5. Remaining Blockers & Limitations

1. **Unverified Source Price Unit (`priceUnit: 'unverified'`):** Per-record AGMARKNET JSON does not include an authoritative unit field; `/100` `per kg` conversion and selling proceeds estimation remain disabled (`UNVERIFIED_PRICE_UNIT`) until verified.
2. **Physical Android Runtime Verification:** Pending on-device execution (`expo-sqlite`).
3. **Sleeping-Host Limitation:** In-process `node-schedule` cannot run while backend is stopped/sleeping; startup catch-up handles wakeup recovery.
4. **Production Scheduler:** `MARKET_SYNC_ENABLED` remains `false` by default until approved for production activation.

---

## 6. Readiness Assessment & Phase 9.10 Recommendations

- **Classification:** **READY WITH DOCUMENTED LIMITATIONS** — core data integrity, publication isolation, offline SQLite persistence, and incremental sync are verified (`47/47` passing, `0` TS errors).
- **Phase 9.10 UI Integration Recommendations:**
  - Connect `app/market.tsx` to `useMarketSync()`, `queryLocalMarketPrices()`, `getLocalMarketDirectory()`, `getLocalMarketCommodities()`, and `getOfflinePersonalizedCropPrices()`.
  - Prominently display `arrivalDate` (source date), `lastSyncedAt` (mobile sync time), `freshnessStatus` (`latest_available` vs `stale` vs `offline_with_cache`), and `priceUnit: 'unverified'` without converting to `INR/kg`.
  - Show explicit `source_unavailable` states for egg/broiler/milk/livestock tabs and keep the selling estimate calculator disabled while `unitVerified === false`.
