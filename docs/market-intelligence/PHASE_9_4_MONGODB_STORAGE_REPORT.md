# Phase 9.4 — MongoDB Historical Market Storage Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.4 — MongoDB Historical Storage & Idempotent Ingestion  
**Status:** Complete (Ready for Phase 9.5 Approval)

---

## 1. Modified & Created Files

| File | Action | Summary |
| :--- | :--- | :--- |
| `server/models/MarketPrice.js` | Created | Historical market price schema (`market_prices`) with SHA-256 `recordKey` unique index, `raw` preservation, `priceUnit: 'unverified'`, `revisionHistory`, `hasConflict`, and `(updatedAt, _id)` incremental sync index. |
| `server/models/MarketPriceConflict.js` | Created | Quarantines conflicting price observations (`market_price_conflicts`) with full source variants and `unresolved`/`resolved` status. |
| `server/models/MarketCollectionRun.js` | Created | Tracks every ingestion run (`market_collection_runs`) with full counters, `complete`/`partial`/`failed`/`interrupted` status, and `isPublishedSnapshot` atomic promotion flag. |
| `server/services/marketIngestionService.js` | Created | Bounded bulk (`500`/chunk) idempotent ingestion pipeline, conflict preservation, verified revision tracking, recoverable snapshot publication, and `(updatedAt, _id)` incremental cursor query (`getIncrementalMarketChanges`). |
| `server/tests/marketIngestionService.test.js` | Created | 17-case test suite + full 7,197-record Tamil Nadu fixture ingestion test against isolated MongoDB test DB (`krishiguard_market_phase94_test`). |

---

## 2. Database Schemas, Indexes & Non-Destructive Migration Strategy

- **Legacy Compatibility:** `server/models/CropPrice.js` and its `{ crop_name, city, date }` index remain completely untouched so existing `/api/market` and `/api/prices` consumers continue operating without destructive migration.
- **New `market_prices` Indexes:**
  - `{ recordKey: 1 }` (`unique: true`)
  - `{ stateKey: 1, districtKey: 1, arrivalDateKey: -1 }`
  - `{ districtKey: 1, commodityKey: 1, arrivalDateKey: -1 }`
  - `{ commodityKey: 1, arrivalDateKey: -1 }`
  - `{ marketKey: 1, arrivalDateKey: -1 }`
  - `{ updatedAt: 1, _id: 1 }` (deterministic incremental mobile sync cursor)
- **Future Source Support:** `productCategory` (`crop`, `egg`, `poultry_broiler`, `poultry_country`, `dairy_milk`, `livestock`), `marketPriceType` (`wholesale_mandi`, `farm_gate`, `retail`, `procurement`), `priceUnit`, `unitVerified`, `effectiveDateKey`, and `sourceVerificationStatus` are built into `MarketPrice`.

---

## 3. Actual Dataset Verification (`tamilnadu_market_prices.json`)

Executed against `server/tests/fixtures/market/tamilnadu_market_prices.json` (UTF-8 BOM stripped):
- **Raw records:** 7,197
- **Valid records:** 7,197 (`0` rejected)
- **Exact duplicates removed:** 721
- **Unique normalized records:** 6,476
- **Conflicting records:** 0
- **Distinct districts:** 37 | **Distinct markets:** 200 | **Distinct commodities:** 84 (9 mapped to `CROP_CATALOGUE`, 75 unmapped)
- **Arrival date:** `2026-12-23` (`23/12/2026`)
- **Isolated MongoDB Run #1:** `6,476` inserted, `0` conflicts, `isPublishedSnapshot: true`
- **Isolated MongoDB Run #2 (Idempotency):** `0` inserted, `6,476` unchanged, total documents remained `6,476`

---

## 4. Conflict, Revision & Snapshot Publication Policy

- **Unchanged re-observations:** Update `lastSeenAt` with `{ timestamps: false }` so `updatedAt` and `lastUpdatedAt` are not bumped unnecessarily for incremental mobile sync.
- **Conflicting observations (default `allowVerifiedCorrection: false`):** Preserve existing `MarketPrice`, flag `hasConflict: true` (`timestamps: false`), and store all variants in `market_price_conflicts`. Never average or pick min/max.
- **Verified corrections (`allowVerifiedCorrection: true`):** Append prior price to `revisionHistory`, increment `revision`, and update `lastUpdatedAt` / `updatedAt`.
- **Snapshot Publication (No Replica-Set Assumption):** `isPublishedSnapshot` is promoted to `true` only after `isCompleteCollection === true` and all bulk writes succeed; partial, failed, or interrupted runs leave `isPublishedSnapshot: false` so the previous published snapshot remains intact.

---

## 5. Test Results & Live MongoDB Verification

Executed `node --test govPriceService.test.js marketNormalizationService.test.js marketIngestionService.test.js`:
- **28/28 test groups passed (0 failed, 0 skipped)** across Phase 9.2 (10), Phase 9.3 (12), and Phase 9.4 (6 test groups covering all 17 cases + 7,197-record fixture).
- **Live MongoDB Tests:** Ran against isolated `mongodb://127.0.0.1:27017/krishiguard_market_phase94_test` (dropped before and after tests; production/farmer collections untouched).
- **Mocked Test:** Test #12 (`bulkWrite` failure) used mocked Mongoose models to deterministically simulate a mid-ingestion write interruption (`status: 'interrupted'`, `isPublishedSnapshot: false`).

---

## 6. Unresolved Blockers & Phase 9.5 Recommendations

- **Unresolved Blockers:** `priceUnit` remains `'unverified'` and data.gov.in GODL-India retention/attribution terms remain to be documented.
- **Phase 9.5 Recommendations:** Add a `node-schedule` job in `server/server.js` (e.g., twice daily) with an in-process/DB lock calling `govPriceService.fetchAgmarknetRecords({ state: 'Tamil Nadu' })` → `ingestNormalizedMarketData(...)` and persisting run telemetry in `MarketCollectionRun`.
