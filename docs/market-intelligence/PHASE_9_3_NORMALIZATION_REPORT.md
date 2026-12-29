# Phase 9.3 — Market Data Normalization and Deduplication Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.3 — Normalization & Deterministic Deduplication  
**Status:** Complete (Ready for Phase 9.4 Approval)

---

## 1. Modified & Created Files

| File | Action | Summary |
| :--- | :--- | :--- |
| `server/services/marketNormalizationService.js` | Created | Implemented Unicode NFC + whitespace normalization, Tamil Nadu LGD district reconciliation, exact `CROP_CATALOGUE` commodity mapping (no fuzzy merging), strict `DD/MM/YYYY` calendar validation, positive numeric price & `min <= modal <= max` validation, deterministic SHA-256 `recordKey` identity, exact duplicate removal, and conflicting duplicate isolation. |
| `server/tests/marketNormalizationService.test.js` | Created | Targeted `node:test` suite covering all 20 required normalization, validation, identity, duplicate, and conflict scenarios. |

---

## 2. Normalized Data Contract (Future-Source Compatible)

Each valid normalized record produced by `normalizeAgmarknetRecord()` includes:
- **Identity & Provenance:** `recordKey`, `sourceId`, `sourceName`, `resourceId`, `sourceVerificationStatus`, `fetchedAt`
- **Extensibility Metadata (Crop, Dairy, Poultry & Livestock):** `productCategory` (`'crop'`), `marketPriceType` (`'wholesale_mandi'`), `priceUnit` (`'unverified'`), `unitVerified` (`false`), `effectiveDateKey`, `region` (`{ state, district, market }`)
- **Normalized Location & Commodity:** `state`, `stateKey`, `district`, `districtKey`, `market`, `marketKey`, `commodity`, `commodityKey`, `cropId`, `commodityMappingStatus` (`'mapped' | 'unmapped'`), `variety`, `varietyKey`, `grade`
- **Dates & Prices:** `arrivalDateKey` (`YYYY-MM-DD`), `arrivalDate` (UTC `Date`), `arrivalDateRaw`, `minPrice`, `maxPrice`, `modalPrice`
- **Preserved Raw Source:** `raw` containing all 10 original AGMARKNET fields untouched.

---

## 3. Record Identity & Validation Strategy

- **Deterministic `recordKey`:** SHA-256 hash of `JSON.stringify([sourceId, stateKey, districtKey, marketKey, commodityKey, varietyKey, gradeKey, arrivalDateKey])`. Excludes `fetchedAt` and all price values. Distinct markets, varieties, grades, and arrival dates always yield distinct `recordKey`s.
- **Validation Rules:**
  - Required non-empty `state`, `district`, `market`, `commodity`, `arrival_date`, `modal_price`, and valid `sourceId`/`resourceId`.
  - State must normalize to `tamil nadu` (`OUT_OF_SCOPE_STATE`).
  - Strict `DD/MM/YYYY` calendar validation (`31/02/2026`, `15/13/2026`, and ISO strings rejected with `INVALID_ARRIVAL_DATE`).
  - Positive finite numbers required for `modal_price` (and `min_price`/`max_price` when present), enforcing `minPrice <= modalPrice <= maxPrice` (`PRICE_RANGE_INCONSISTENT`).
  - No `/100` conversion (`priceUnit: 'unverified'`, `unitVerified: false`).
  - No fuzzy commodity merging (`Onion` vs `Onion Green`, `Small onion` vs `Bellary onion`, `Banana` vs `Banana Green` remain separate; unmapped commodities are reported in `unmappedCommodities`).

---

## 4. Duplicate & Conflict Handling Policy

`processMarketBatch()` groups valid records by `recordKey`:
- **Exact Duplicates:** Identical `recordKey` and identical `(minPrice, maxPrice, modalPrice)` → keep 1 record, increment `stats.exactDuplicatesRemoved`.
- **Conflicting Duplicates:** Identical `recordKey` with differing price values → isolated in `conflicts[]` with all source `variants` preserved (`minPrice`, `maxPrice`, `modalPrice`, `raw`). Never averaged, never resolved by min/max or pagination order.
- **Recommended Phase 9.4 Conflict Policy:** Persist clean unique records into `market_prices` (`recordKey` unique index) and log/quarantine conflicting `recordKey` batches in a `market_price_conflicts` audit collection (or `conflictVariants` subdocument) for deterministic review rather than overwriting silently.

---

## 5. Dataset Fixture Verification Status

Executed against `E:/CROP-CARE-CREW/server/tests/fixtures/market/tamilnadu_market_prices.json` (`2,614,408` bytes, UTF-8 BOM stripped, original fixture unmodified):

- **Raw records:** `7,197`
- **Valid records:** `7,197` (`0` rejected)
- **Exact duplicates removed:** `721`
- **Normalized identity unique records:** `6,476` (`0` additional normalized-identity merges beyond the 721 exact duplicates)
- **Conflicting records:** `0`
- **Distinct districts:** `37` | **Distinct markets:** `200` | **Distinct commodities:** `84` (`9` mapped to `CROP_CATALOGUE`, `75` unmapped)
- **Arrival date:** `2026-12-23` (`23/12/2026`)
- **Baseline comparison:** Matches the previously observed baseline (`7,197` raw, `721` exact duplicates, `6,476` unique, `37` districts, `200` markets, `84` commodities) with zero unexpected discrepancies.

---

## 6. Targeted Test Results

Executed `node --test E:\CROP-CARE-CREW\server\tests\govPriceService.test.js E:\CROP-CARE-CREW\server\tests\marketNormalizationService.test.js`:
- **22/22 test groups passed (0 failed, 0 skipped)** across Phase 9.2 (10 test groups / 14 cases) and Phase 9.3 (12 test groups / 20 cases).

---

## 7. Remaining Blockers & Phase 9.4 Schema Recommendations

- **Remaining Blocker:** `priceUnit` remains `'unverified'` pending official Data.gov.in unit metadata confirmation.
- **Recommended Phase 9.4 MongoDB Schema (`MarketPrice`):**
  - Unique index: `{ recordKey: 1 }` (`unique: true`)
  - Query indexes: `{ stateKey: 1, districtKey: 1, commodityKey: 1, arrivalDateKey: -1 }` and `{ cropId: 1, districtKey: 1, arrivalDateKey: -1 }`
  - Incremental mobile sync index: `{ updatedAt: 1, _id: 1 }`
