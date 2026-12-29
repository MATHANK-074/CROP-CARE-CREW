# FI2 — Feed Catalogue & Add Stock Implementation Report

**Date:** 2026-12-24  
**Scope:** Farm-scoped Feed Inventory (`FeedStock`), Append-Only Ledger (`FeedStockMovement`), Add Stock Workflow, Threshold Configuration, and FI1 Dashboard Integration.

---

## 1. Files Created & Modified

### Backend (`server/`)
- [FeedStock.js](file:///e:/CROP-CARE-CREW/server/models/FeedStock.js) — Extended with `farmId`, `ingredientId`, `stockStatus`, `version`, nullable `lowStockThreshold`, and partial unique index `{ user: 1, farmId: 1, ingredientId: 1 }` for farm-scoped records.
- [FeedStockMovement.js](file:///e:/CROP-CARE-CREW/server/models/FeedStockMovement.js) — New append-only stock movement ledger model with `idempotencyKey` + `requestHash` conflict detection.
- [feedCatalogueService.js](file:///e:/CROP-CARE-CREW/server/services/livestock/feedCatalogueService.js) — Updated `buildAvailableFeedMap` to match `inv.ingredientId` while preserving legacy `feedName` matching.
- [feedInventoryService.js](file:///e:/CROP-CARE-CREW/server/services/livestock/feedInventoryService.js) — Shared farm-scoped inventory service (`getFarmInventory`, `getIngredientInventory`, `addFeedStock`, `updateLowStockThreshold`, `getStockTransactions`, `calculateStockStatus`, unit dimension conversions).
- [livestock.js](file:///e:/CROP-CARE-CREW/server/routes/livestock.js) — Added FI2 endpoints and scoped `GET /api/livestock/feed-catalogue?farmId=...`.
- [feedInventoryFi2.test.js](file:///e:/CROP-CARE-CREW/server/tests/feedInventoryFi2.test.js) — Isolated backend test suite.

### Mobile (`mobile app/`)
- [feedInventoryService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/feedInventoryService.ts) — Client APIs, AsyncStorage farm-scoped caching, draft persistence, and offline pending stock-addition queue.
- [add-stock.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/add-stock.tsx) — 2-step Add Stock workflow (`Select Feed` → `Add Stock Details` + `Stock Preview` → `Save Confirmation`), English & Tamil localized.
- [feed-inventory.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/livestock/feed-inventory.tsx) — Connected FI1 Dashboard, Stock Details, Transactions tab, and Threshold Settings to live FI2 APIs; preserved `Record Usage` pending notice for FI3.

---

## 2. Existing Functionality Reused & Legacy Data Handling
- Reused the F1 30-ingredient Tamil Nadu feed catalogue (`tamil_nadu_cattle_feed_v1.json`), `FeedStock` model, `FarmPlot` ownership checks, `INVENTORY_ASSETS`, and `KrishiBottomNav`.
- **Legacy Preservation:** Existing `FeedStock` records with `farmId: null` are preserved untouched and never auto-assigned to any farm (`legacyUnassignedCount` reported by `GET /api/livestock/feed-inventory`).

---

## 3. API Contracts & Stock Consistency Strategy
- `GET /api/livestock/feed-inventory?farmId=...`
- `GET /api/livestock/feed-inventory/transactions?farmId=...&ingredientId=...&page=...&limit=...`
- `GET /api/livestock/feed-inventory/:ingredientId?farmId=...`
- `POST /api/livestock/feed-inventory/stock-additions`
- `PATCH /api/livestock/feed-inventory/:ingredientId/threshold`
- **Consistency:** Uses optimistic concurrency (`version` field + conditional `findOneAndUpdate` retry loop) plus `idempotencyKey` + `requestHash` on `FeedStockMovement`, with deterministic rollback of `FeedStock` if ledger insertion fails — avoiding standalone MongoDB replica-set transaction errors.

---

## 4. Verification Results & Limitations
- **Backend Tests (`node --test tests\feedInventoryFi2.test.js`):** Passed (`2/2` suites covering 30-item catalogue, legacy preservation, unit conversions `kg`/`g`/`liters`/`ml`, incompatible unit rejection, opening-stock guard, idempotency & conflict rejection, concurrent additions, cross-farm & cross-user isolation, threshold set/remove, and feed-recommendation compatibility).
- **Mobile TypeScript (`npx tsc --noEmit`):** Verified (exit code `0`).
- **Offline Limitations:** Offline additions queue locally in AsyncStorage per `(userId, farmId)` and flush on reconnect; unconfirmed local additions are not presented as authoritative server balances (full offline hardening remains FI8).
- **UI Screenshots / Physical Android:** Automated Chrome DevTools screenshots remain blocked (`Could not find DevToolsActivePort`), and physical Android verification was not performed. Live preview is served at `http://localhost:8082/livestock/feed-inventory`.
- **FI3 Readiness:** `FeedStock`, `FeedStockMovement` (`feed_usage` enum), and FI1 `Record Usage` entry points are ready for FI3 confirmed feed usage & stock deduction.
