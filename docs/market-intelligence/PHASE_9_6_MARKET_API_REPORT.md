# Phase 9.6 — Market Intelligence API Endpoints Report

**Project:** KrishiGuard / CROP-CARE-CREW  
**Phase:** 9.6 — Market Intelligence APIs & Personalization  
**Status:** Complete (Ready for Phase 9.7 Approval)

---

## 1. Modified & Created Files

| File | Action | Summary |
| :--- | :--- | :--- |
| `server/services/marketNormalizationService.js` | Updated | Added verified AGMARKNET commodity aliases (`Paddy(Common)` → `rice`, `Jowar(Sorghum)` → `sorghum`, `Ragi(Finger Millet)` → `finger_millet`, `Green Chilli` & `Chili Red` → `chilli`) with Tamil labels, and added `Thiruchirappalli` → `Tiruchirappalli` TN LGD reconciliation. |
| `server/services/marketIngestionService.js` | Updated | Added `if (allowVerifiedCorrection && isCompleteCollection)` guard so incomplete/partial runs cannot mutate already-published `MarketPrice` records. |
| `server/services/marketQueryService.js` | Created | Centralized indexed query engine (`queryMarketPrices`), lightweight `getMarketOverview`, `getDistrictAndMarketDirectory`, `getCommodityCatalogSummary`, `getPersonalizedFarmerMarketPrices`, deterministic `compareMarkets`, `getHistoricalPrices`, and `calculateSellingEstimate`. |
| `server/routes/market.js` | Updated | Exposed `/api/market/overview`, `/directory`, `/commodities`, `/records`, `/my-crops` (`auth`), `/compare`, `/history`, `/selling-estimate` (`auth`), and legacy-compatible `/prices` reading from published MongoDB records. |
| `server/tests/marketQueryService.test.js` | Created | 20-case test suite + Express HTTP route verification against isolated MongoDB (`krishiguard_market_phase96_test`). |

---

## 2. API Endpoint Contracts

| Endpoint | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/market/overview` | Public | Lightweight summary: districts, market/commodity counts, latest source arrival date, last sync timestamp, freshness status, unmapped count. |
| `GET /api/market/directory` | Public | District-wise market discovery (`coordinatesAvailable: false`, `distanceAvailable: false`). |
| `GET /api/market/commodities` | Public | Distinct commodities with English/Tamil labels, `cropId` mapping status, and unmapped list. |
| `GET /api/market/records` | Public | Filtered, paginated (`1–100`), sorted published `MarketPrice` records with full freshness & source metadata. |
| `GET /api/market/my-crops?farmId=...` | `auth` | Validates `FarmPlot` ownership, matches farm district + active/harvesting `CultivationCycle` crops against published observations. |
| `GET /api/market/compare` | Public | Deterministic comparison requiring matching commodity, variety, grade, `priceUnit`, `marketPriceType`, and `arrivalDate` (or `discloseDateDifference=true`). |
| `GET /api/market/history` | Public | Historical observations by market/commodity/variety/date range; never interpolates missing dates or invents trends. |
| `POST /api/market/selling-estimate` | `auth` | Deterministic proceeds calculator (`gross = qty × price`, `net = gross - transport - other`); disabled when `unitVerified === false`. |
| `GET /api/market/prices` | Public | Legacy-compatible endpoint reading published `MarketPrice` (with `CropPrice` fallback), never calling Data.gov.in per request. |

---

## 3. Example Verified Responses

**`GET /api/market/records?commodity=Turmeric&limit=2`**
```json
{
  "success": true,
  "records": [
    {
      "sourceId": "data.gov.in",
      "sourceAttribution": "Data.gov.in AGMARKNET",
      "productCategory": "crop",
      "marketPriceType": "wholesale_mandi",
      "state": "Tamil Nadu",
      "district": "Erode",
      "market": "M1",
      "commodity": "Turmeric",
      "commodityTa": "மஞ்சள்",
      "cropId": "turmeric",
      "variety": "Finger",
      "grade": "FAQ",
      "minPrice": 11000,
      "maxPrice": 13000,
      "modalPrice": 12000,
      "priceUnit": "unverified",
      "unitVerified": false,
      "arrivalDate": "2026-12-23",
      "freshnessStatus": "latest_available"
    }
  ],
  "total": 2,
  "page": 1,
  "limit": 2
}
```

---

## 4. Verification Results

- **Snapshot Isolation & Partial Update Protection:** Verified partial runs (`isCompleteCollection: false`) neither publish new records (`publishedAt: null`) nor mutate existing published records.
- **Authentication & Ownership:** Verified `getPersonalizedFarmerMarketPrices` rejects non-owners (`FARM_NOT_FOUND_OR_FORBIDDEN`), excludes `completed` cultivations, and supports multiple farms.
- **HTTP & Unit Tests:** Ran `node --test govPriceService.test.js marketNormalizationService.test.js marketIngestionService.test.js marketSchedulerService.test.js marketQueryService.test.js` — **40/40 test groups passed (0 failed, 0 skipped)**, including live Express HTTP `GET /api/market/records` verification.

---

## 5. Unresolved Blockers & Phase 9.7 Recommendations

- **Unresolved Blockers:** `priceUnit` remains `'unverified'`, so `compareMarkets` flags `comparisonLimited: true` and `calculateSellingEstimate` remains disabled (`UNVERIFIED_PRICE_UNIT`) until unit verification.
- **Phase 9.7 Recommendations:** Add `market_prices` and `market_sync_state` tables to `krishiguard_cache.db` in `mobile app/services/market/` (with `AsyncStorage` web fallback) and expose incremental `/api/market/sync` support for Phase 9.8.
