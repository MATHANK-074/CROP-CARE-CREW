# Phase 9.1 — Offline-First Market Intelligence Foundation Audit

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.1 — Existing Infrastructure & API Contract Audit  
**Status:** Complete (Audit Only — Awaiting Approval for Phase 9.2)

---

## 1. Executive Summary

KrishiGuard already has partial backend market routes (`server/routes/market.js`, `server/routes/prices.js`), a government API service (`server/services/govPriceService.js`), a `CropPrice` Mongoose model (`server/models/CropPrice.js`), and a mature mobile offline-first SQLite + network/lifecycle sync foundation (`mobile app/services/sync/` and `mobile app/services/weather/weatherCache.native.ts`).

However, the existing market backend has **critical data-quality and architectural gaps**:
- It converts prices by dividing by `100` and labeling `per kg` without verifying the source unit.
- It stores `new Date()` instead of `arrival_date`, drops `variety`, `grade`, `min_price`, and `max_price`, and uses a unique index `{ crop_name, city, date }` that blocks storing multiple markets/varieties in the same district on the same day.
- `server/.env` / `GOV_API_KEY` is currently missing in this environment, so live Data.gov.in verification could not be executed during Phase 9.1.
- Mobile `app/market.tsx` is currently a placeholder screen with no market service or SQLite market tables.

---

## 2. Task 1 — Existing Infrastructure Audit

| Component | File Path | Classification | Findings |
| :--- | :--- | :--- | :--- |
| Server Entry & Route Mounting | `server/server.js` | **Implemented and reusable** | Mounts `/api/market` and `/api/prices`; imports `node-schedule` (currently unused because task cron is disabled). |
| Market Proxy Route | `server/routes/market.js` | **Requires correction** | Calls Data.gov.in `9ef84268-d588-465a-a308-a864a43d0070` with `limit=1` per commodity; divides `modal_price / 100` and hardcodes `per kg`; saves `date: new Date()` instead of `arrival_date`; no state filter or pagination. |
| Prices API Route | `server/routes/prices.js` | **Partially implemented** | Exposes `GET /crops/:cropName`, `POST /fetch`, `GET /latest`, `GET /cities`. `POST /fetch` is unauthenticated/public and triggers `govPriceService`. |
| Government Price Service | `server/services/govPriceService.js` | **Requires correction** | Hardcodes `limit=100`, lacks `offset` pagination, lacks `filters[state]=Tamil Nadu`, omits `variety`/`grade`/`min_price`/`max_price`, and falls back to hardcoded Punjab/Haryana mock records when `GOV_API_KEY` is missing. |
| Market Price Schema | `server/models/CropPrice.js` | **Requires correction** | Stores only `crop_name`, `city`, `state`, `price`, `market`, `date`. Unique index `{ crop_name: 1, city: 1, date: 1 }` prevents multiple markets, varieties, or grades per district/day. |
| Environment Config | `server/.env` / `GOV_API_KEY` | **Missing / Blocker** | No `.env` file found in `server/`; server logs confirm `⚠️ No GOV_API_KEY found in environment`. |
| Scheduled Market Sync | `server/server.js` | **Missing** | No active `node-schedule` job exists for periodic AGMARKNET ingestion. |
| Crop & Commodity Mapping | `mobile app/data/cropCatalogue.ts` | **Implemented and reusable** | Defines `CROP_CATALOGUE` (`cropId`, `englishName`, `tamilName`, `aliases`). Needs an AGMARKNET commodity-name mapping table (e.g., `Paddy(Dhan)(Common)` ↔ `Rice`, `Onion`, `Tomato`, `Turmeric`, `Potato`, `Carrot`, `Garlic`). |
| District & Farm Location Mapping | `mobile app/services/location/locationDataService.ts` | **Implemented and reusable** | Provides offline TN LGD 38 districts and `LGD_TO_FARM_ENUM_MAP` (handles spelling variants like `Kancheepuram`/`Kanchipuram`, `Viluppuram`/`Villupuram`, `The Nilgiris`/`Nilgiris`, `Tirupathur`/`Tirupattur`). |
| Mobile SQLite Database | `mobile app/services/sync/farmSyncDb.native.ts` | **Implemented and reusable** | Uses `expo-sqlite` (`krishiguard_cache.db`) with `withTransactionSync` and user-scoped tables. Web fallback exists in `farmSyncDb.web.ts`. |
| Network & Lifecycle Sync | `mobile app/services/sync/syncService.ts`, `mobile app/context/FarmContext.tsx` | **Implemented and reusable** | Provides `checkIsOnline`, `subscribeNetworkChanges`, `AppState` foreground resume listener, and `computeSyncStatus`. |
| Retry & Backoff | `mobile app/services/sync/farmOutboxService.ts` | **Implemented and reusable** | Bounded exponential backoff (`MAX_RETRIES = 6`, `BASE_BACKOFF_MS = 5000`, `MAX_BACKOFF_MS = 300000`). |
| Freshness & Cache Pattern | `mobile app/services/weather/weatherCache.native.ts` | **Implemented and reusable** | Tracks `fetchedAt`, `isOfflineCache`, and `isStale` in SQLite (`farm_weather_cache`) with AsyncStorage fallback. |
| Mobile Market Service & SQLite | `mobile app/services/market/` | **Missing** | No mobile market API client, incremental sync cursor, or SQLite `market_prices` / `market_sync_state` tables exist. |
| Mobile Market Screen | `mobile app/app/market.tsx` | **Missing (Placeholder)** | Currently renders only `KrishiGuardBrand` and `t.nav.moduleReadyNote`. |

---

## 3. Task 2 — Government API Contract Verification

- **Target Resource ID:** `9ef84268-d588-465a-a308-a864a43d0070`
- **Endpoint:** `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070`
- **Expected Fields:** `state`, `district`, `market`, `commodity`, `variety`, `grade`, `arrival_date`, `min_price`, `max_price`, `modal_price`

### Verification Status & Blockers
- **Live Request Blocker:** `GOV_API_KEY` is not configured in `server/.env` (no `.env` file present in `E:/CROP-CARE-CREW/server/`), and the current execution environment has no outbound network access. Live requests against `api.data.gov.in` were **not** executed, and no API responses were fabricated.
- **Confirmed from Approved Project Dataset:** The manually downloaded Tamil Nadu dataset contains **7,197 records** (**6,476 unique**, **721 exact duplicates**), confirming that upstream responses contain duplicates requiring deterministic backend deduplication.

### Unresolved Contract Questions (Must Verify Live in Phase 9.2)
1. **State & District Filtering:** Exact behavior of `filters[state]=Tamil Nadu` and `filters[district]=...` (case sensitivity, URL encoding, and spelling alignment with Tamil Nadu LGD district names).
2. **Pagination & Completeness:** Maximum supported `limit` per page, `offset` behavior, and presence/accuracy of `total` / `count` fields.
3. **Quotas & Rate Limits:** Requests-per-minute and daily quota limits for the project's `GOV_API_KEY`.
4. **Official Price Units:** Whether the API metadata/fields confirm `Rs./Quintal` across all commodities or include per-kg/per-piece exceptions. **Do not convert to INR/kg until verified.**
5. **Date Format & Cadence:** Exact `arrival_date` string format (e.g., `DD/MM/YYYY` vs `YYYY-MM-DD`), update time of day, and weekend/holiday behavior.
6. **Historical Availability:** Whether the resource serves only latest-day arrivals or multi-day history.
7. **Conflicting Records:** Whether the same `(state, district, market, commodity, variety, grade, arrival_date)` can appear with differing prices.
8. **Licensing & Storage Terms:** Government Open Data License (GODL-India) attribution and caching/storage compliance.

---

## 4. Task 3 — Offline Infrastructure Audit

| Capability | Status | Existing Evidence |
| :--- | :--- | :--- |
| Persistent SQLite storage | **Supported** | `krishiguard_cache.db` via `expo-sqlite` (`farmSyncDb.native.ts`, `weatherCache.native.ts`); AsyncStorage fallback on web. |
| Network reconnect detection | **Supported** | `subscribeNetworkChanges` via `expo-network` (`syncService.ts`), wired in `FarmContext.tsx`. |
| App launch & resume sync | **Supported** | `AppState` foreground listener and initial load effect in `FarmContext.tsx`. |
| Transactional DB updates | **Supported** | `db.withTransactionSync(...)` in `farmSyncDb.native.ts`. |
| Retry & exponential backoff | **Supported** | `farmOutboxService.ts` (`5s` base to `300s` max, `6` retries). |
| Freshness & cache timestamps | **Supported (Weather only)** | `fetchedAt`, `isOfflineCache`, `isStale` in `weatherCache.native.ts`. |
| Incremental sync cursors | **Missing** | No `updatedSince` / cursor table exists yet for market records. |
| Interrupted sync recovery | **Missing** | Needs page-cursor / transaction checkpointing in `market_sync_state`. |

*Note:* Android background execution (`registerBackgroundWeatherSync`) is explicitly treated as best-effort/unreliable; foreground launch, resume, reconnect, and manual refresh remain the primary sync triggers.

---

## 5. Task 4 — Proposed Minimal Data Architecture

1. **Government API Collector (`server/services/govPriceService.js`):**
   - Server-only `process.env.GOV_API_KEY` (never sent to mobile/web); remove mock Punjab/Haryana fallback from production paths.
   - Paginate `filters[state]=Tamil Nadu` using `limit` + `offset` with bounded retries and request timeouts.
2. **Normalization & Validation:**
   - Parse `arrival_date` strictly into canonical `YYYY-MM-DD` (`arrivalDateKey`) + `Date`; validate numeric `min_price`, `max_price`, `modal_price` (`>= 0`, `min <= modal <= max` where non-zero).
   - Preserve original raw strings (`commodity`, `variety`, `grade`, `market`, `district`, `state`) and store explicit `priceUnit` (default `'unverified'` / source unit metadata until Phase 9.2 verification). Never mix wholesale/retail/farm-gate prices or convert to `INR/kg` unverified.
3. **Deterministic Deduplication:**
   - Compute a stable SHA-256 `recordKey` from normalized `(state, district, market, commodity, variety, grade, arrivalDateKey)` so exact duplicates (such as the 721 in the TN dataset) are idempotently upserted without duplicate rows.
4. **MongoDB Historical Storage (`server/models/MarketPrice.js` or upgraded `CropPrice.js`):**
   - Store `recordKey` (unique index), `source: 'data.gov.in'`, `resourceId`, `state`, `district`, `districtNormalized`, `market`, `commodity`, `commodityNormalized`, `variety`, `grade`, `arrivalDateKey`, `arrivalDate`, `minPrice`, `maxPrice`, `modalPrice`, `priceUnit`, `marketType: 'wholesale_mandi'`, `fetchedAt`, and `updatedAt` (`{ timestamps: true }`).
   - Compound indexes on `(state, districtNormalized, commodityNormalized, arrivalDateKey)` and `(updatedAt, _id)` for incremental sync.
5. **Scheduled Backend Sync:**
   - Use `node-schedule` in `server/server.js` (e.g., periodic daily/twice-daily TN sync) with an in-process lock and sync-run audit log; protect `POST /api/market/sync` with authentication/admin guard.
6. **District, Commodity & Personalized Filtering:**
   - Map farm `district` (using `LGD_TO_FARM_ENUM_MAP` / normalized spellings) and active `CultivationCycle.cropName` + `CROP_CATALOGUE` aliases to query relevant Tamil Nadu mandis first, with state-wide fallback when a district has no arrivals.
7. **Incremental Mobile Sync & SQLite:**
   - Endpoint `GET /api/market/sync?state=Tamil%20Nadu&district=...&updatedSince=<ISO>&cursor=<id>&limit=200`.
   - New SQLite tables in `krishiguard_cache.db`: `market_prices` (keyed by `recordKey`, indexed by `district`, `commodity`, `arrivalDateKey`) and `market_sync_state` (`scopeKey`, `lastServerUpdatedAt`, `lastSyncedAt`, `lastFetchStatus`).
   - Distinguish three timestamps in UI/API: `arrivalDate` (market record date), `fetchedAt` (backend fetch time), and `lastSyncedAt` (mobile sync time). Never label stale cached prices as live.

---

## 6. Task 5 — Phased Implementation Roadmap

- **9.1** — Existing infrastructure audit *(Complete)*
- **9.2** — Secure government API integration (configure `GOV_API_KEY`, run live contract verification, remove mock fallback)
- **9.3** — Normalization and deduplication (`recordKey` hashing, date/price validation, commodity & district normalization)
- **9.4** — MongoDB historical storage (schema, unique `recordKey` index, query & incremental sync indexes)
- **9.5** — Scheduled backend synchronization (`node-schedule` job, lock, sync metadata)
- **9.6** — Market intelligence endpoints (filtered queries, personalized farm/crop prices, incremental `/sync` endpoint)
- **9.7** — Mobile SQLite integration (`market_prices` & `market_sync_state` in `krishiguard_cache.db` + web fallback)
- **9.8** — Incremental online/offline synchronization (cursor sync, reconnect/launch/resume triggers, transactional writes)
- **9.9** — Integration and reliability testing (dedup of 7,197 TN records, offline restart persistence, interrupted sync recovery)
- **9.10** — Market UI design (`app/market.tsx` with freshness badges, district/crop personalization, Tamil & English support)

---

## 7. Files Requiring Modification in Phase 9.2

- `server/.env` (developer/environment configuration — add `GOV_API_KEY`, never commit)
- `server/services/govPriceService.js` (secure key validation, remove hardcoded mock fallback, live contract verification helper)
- `server/routes/prices.js` & `server/routes/market.js` (stop unverified `/ 100` `per kg` conversion and protect manual fetch triggers)
