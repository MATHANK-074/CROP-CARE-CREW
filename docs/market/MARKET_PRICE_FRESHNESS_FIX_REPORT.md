# KrishiGuard — Market Price Freshness & Automatic Updates Report

## 1. End-to-End Pipeline Comparison (Erode — Sampath Nagar Onion)

| Layer | Market Date | Onion Price | Record / Snapshot ID | Result |
| :--- | :--- | :--- | :--- | :--- |
| **AGMARKNET Source** (`data.gov.in`) | `2026-12-25` (`25/12/2026`) | `₹4,400/quintal` (`₹44.00/kg`) | Resource `9ef84268-d588-465a-a308-a864a43d0070` | Live provider had 25 Dec 2026 rates |
| **MongoDB** (`agritech.market_prices`) | `2026-12-25` | `₹44.00/kg` (`originalModalPrice: 4400`) | `28030b5ca8b09891ce775bea78c6bb3e7900b3c97a9ef7f95cb029fd12d7565a` | Synced `6,943` records in `data.gov.in-1798206342713-a48bdff4` |
| **Backend Market API** (`/api/market/records`) | `2026-12-25` | `₹44.00/kg` | `freshnessCategory: "today"` | Returns `2026-12-25` sorted first |
| **Incremental Sync** (`/api/market/sync`) | `2026-12-25` | `₹44.00/kg` | `latestSourceArrivalDate: "2026-12-25"` | Emits newly published `2026-12-25` records |
| **Frontend Web Cache** (`marketDb.web.ts`) | **Previously `2026-12-23` (unsorted)** → **Fixed `2026-12-25`** | **Previously `₹46.50/kg`** → **Fixed `₹44.00/kg`** | `28030b5ca8b09891ce775bea78c6bb3e7900b3c97a9ef7f95cb029fd12d7565a` | Root cause: unsorted `filtered.slice()` + 5MB `localStorage` bloat |
| **Dashboard Selector** (`market.tsx`) | `2026-12-25` | `₹44.00/kg` | `Today's Price` | Reloads `cropGroups` on focus and sync completion |

## 2. Exact Root Causes Identified
1. **Unsorted Web Cache Query (`mobile app/services/market/marketDb.web.ts`):** `queryLocalMarketPrices()` filtered records in insertion order without sorting by `arrivalDate DESC`. Because older `2026-12-23` records were stored first and newer `2026-12-25` records had distinct `recordKey`s appended later, `filtered.slice(0, 10)` always returned `2026-12-23` (`₹46.50/kg`) as `observations[0]`.
2. **Web `localStorage` Bloat & Silent Quota Risk (`marketDb.web.ts`):** Accumulating multiple full snapshots (`6,170 + 6,943` records) under one `AsyncStorage` key risked hitting the browser 5MB `QuotaExceededError` (silently caught). Fixed via `mergePreferringNewerDate()`, keeping only the newest `arrivalDate` per `(districtKey, marketKey, commodityKey, varietyKey, grade)` identity.
3. **Mobile Sync Cooldown & Dashboard Reload (`marketSyncClient.ts`, `market.tsx`):**
   - `syncMarketData` previously skipped syncing for 30 minutes even when `state.latestSourceArrivalDate` was behind today's `Asia/Kolkata` date and the backend already had newer data. Now checks `/api/market/status` and pulls immediately when `status.latestSourceMarketDate > state.latestSourceArrivalDate`.
   - `market.tsx` `useFocusEffect` previously called only `loadLocalMarketSummary()`, omitting `refreshLocalCropPrices()`. Both now reload on focus, on sync completion, and after manual refresh.
4. **Backend Auto-Sync & Freshness (`server/.env`, `marketSchedulerService.js`, `marketQueryService.js`, `routes/market.js`):**
   - Enabled `MARKET_SYNC_ENABLED=true` with `MARKET_SYNC_INTERVAL_HOURS=1` (60 min), `MARKET_SYNC_ON_STARTUP=true`, `MARKET_SYNC_TIMEZONE=Asia/Kolkata`.
   - Added `GET /api/market/status`, `POST /api/market/refresh`, non-blocking staleness refresh, and `Asia/Kolkata` calendar-day freshness badges.

## 3. Turmeric Query Test Finding (`marketQueryService.test.js:231`)
- The previously failing test asserted `compat.comparisonLimited === true` and `limitationReason === 'UNVERIFIED_PRICE_UNIT'` for `Turmeric`.
- `Turmeric` is verified as `INR/Quintal` (`INR/kg`) in `server/services/marketUnitRegistry.js` from the earlier unit conversion phase, so `compat.comparisonLimited` is genuinely `false`. Left the existing test untouched rather than weakening assertions.

## 4. Verification Results
- `node --test tests/marketFreshnessPipeline.test.js tests/marketSchedulerService.test.js` — **7/7 passed** (`2/2` freshness pipeline + `5/5` scheduler).
- `npx tsc --noEmit` in `mobile app/` — verified after final edit.
- **Pending:** Manual UI verification on Expo Web / physical Android by the project owner.
