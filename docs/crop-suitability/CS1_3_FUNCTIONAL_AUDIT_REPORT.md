# CS1.3 — Crop Suitability Prediction: Functional Audit Report

**Audit Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  
**Scope:** Read-only functional, architectural, data-integration, and agricultural knowledge audit of the Crop Suitability Prediction module (no UI redesign or algorithm changes performed).

---

## 1. Executive Summary & Production Readiness

**Overall Production Readiness:** **NOT PRODUCTION READY (MVP / Prototype Only)**  
While the 5-screen frontend UI, local assessment history, and Express route wiring compile cleanly (`npx tsc --noEmit` = `EXIT_CODE=0`) and the deterministic backend engine responds reliably, the module has **critical data-pipeline disconnects**, **unvalidated heuristic scoring**, **missing horticulture crop rules**, and **incomplete cultivation prefill integration**.

| Capability Area | Classification | Summary |
|---|---|---|
| Frontend UI & Navigation (5 screens) | **WORKING** | Compiles cleanly; displays farm, soil, weather, and result states honestly. |
| Backend Endpoint & Deterministic Engine | **PARTIALLY WORKING** | `POST /api/farms/:farmId/crop-recommendation` runs deterministically over 12 crops, but ignores edited Screen 2 inputs. |
| Soil Health -> Suitability Integration | **BROKEN** | Soil Health writes to `SoilTestRecord`; Suitability queries legacy `SoilReport`, so recorded Soil Health pH/NPK values are invisible to the backend engine. |
| FarmPlot Soil & Location Fields | **BROKEN** | `FarmPlot` schema lacks `soilType` and `drainageCondition` fields (`tnCropRecommendationEngine.js` always sees `'unknown'`), and ignores `administrativeLocation.districtName` if `farm.district` is null. |
| Agricultural Knowledge & Scoring | **NOT VALIDATED** | Heuristic weights (`+3`, `+2`, `+2`) are unvalidated; missing `soil_ph` or unsupported `High Altitude & Hilly` (Nilgiris) still yields `SUITABLE`. |
| Horticulture Crop Coverage | **NOT IMPLEMENTED** | Only Turmeric is present in `tnBatch1Crops.json`; Tomato, Onion, Potato, Garlic, Carrot, Chilli, Brinjal, Okra, Cassava are absent. |
| Cultivation Creation Integration | **PARTIALLY WORKING** | `/my-farm/add-crop` preserves `farmId`, requires confirmation, and validates land utilization, but ignores `cropId` and proposed area params. |
| Nutrient, Rotation & Farming Method Scoring | **NOT IMPLEMENTED** | N, P, K, OC, EC, previous crop, and farming method are collected in UI only and ignored by the backend engine. |

---

## 2. Existing Architecture & Prediction Algorithm

### 2.1 Component Map
- **Frontend Service:** [cropSuitabilityService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/cropSuitabilityService.ts) (`loadFarmSuitabilityContext`, `runCropSuitabilityAssessment`, `getSavedSuitabilityAssessments`)
- **Frontend Screens:**
  - [crop-suitability.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/crop-suitability.tsx) (Dashboard)
  - [crop-suitability-assessment.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/crop-suitability-assessment.tsx) (8-card Assessment)
  - [crop-suitability-result.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/crop-suitability-result.tsx) (Recommendations)
  - [crop-suitability-details.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/crop-suitability-details.tsx) (Details)
  - [crop-suitability-compare.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/tools/crop-suitability-compare.tsx) (Comparison)
- **Backend Route:** [tnCropRecommendations.js](file:///e:/CROP-CARE-CREW/server/routes/tnCropRecommendations.js) mounted at `/api` in [server.js](file:///e:/CROP-CARE-CREW/server/server.js#L127):
  - `GET /api/crops/supported`
  - `GET /api/crops/:cropId/details`
  - `POST /api/farms/:farmId/crop-recommendation` (JWT `auth` required)
- **Prediction Engine:** [tnCropRecommendationEngine.js](file:///e:/CROP-CARE-CREW/server/services/tnCropRecommendationEngine.js) (`recommendCrops`, `getZoneForDistrict`)
- **Soil Context Helper:** [soilInterpretationService.js](file:///e:/CROP-CARE-CREW/server/services/soilInterpretationService.js) (`buildSoilContext`, `interpretSoilReport`)
- **Knowledge Base:**
  - [tnBatch1Crops.json](file:///e:/CROP-CARE-CREW/server/data/tnBatch1Crops.json) (12 crops)
  - [DISTRICT_AGRO_CLIMATIC_MAPPING.json](file:///e:/CROP-CARE-CREW/docs/crop-recommendation/DISTRICT_AGRO_CLIMATIC_MAPPING.json) (38 Tamil Nadu districts across 7 zones)

### 2.2 Actual Prediction Algorithm
The engine is a **deterministic rule-filter + heuristic additive scorer** (no ML, no Gemini, no STCR/expert-system equations):
1. Resolves agro-climatic zone from `farm.district` via `DISTRICT_AGRO_CLIMATIC_MAPPING.json`.
2. Reads `farm.soilType` (defaults to `'unknown'`), `farm.drainageCondition` (defaults to `'unknown'`), `soilContext.availableMeasurements.ph.value`, `sowingMonth`, and `waterAvailability` (defaults to `'MEDIUM'`).
3. Hard exclusions (`continue` — silently omitted, never returned as `NOT_SUITABLE`):
   - `c.requiresGoodDrainage && drainage === 'poor'`
   - `c.waterNeed === 'HIGH' && waterAvailability === 'LOW'`
4. Soft check: `ph < c.phMin || ph > c.phMax` adds a `limitingFactor`; otherwise adds a `reason`.
5. Heuristic score (`score = 0`):
   - `+3` if `zone && c.zones.includes(zone)`
   - `+2` if `soilType !== 'unknown' && c.soilTypes.some(s => soilType.includes(s))`
   - `+2` if `month && c.sowingMonths.includes(month)` (otherwise adds `limitingFactor`)
6. Classification: `limiting.length === 0 && reasons.length >= 2 ? 'SUITABLE' : 'CONDITIONALLY_SUITABLE'`.
7. Sorts descending by `heuristicScore` and returns top 5 (`eligible.slice(0, 5)`).

---

## 3. Farm Data Integration & Input-to-Output Mapping

| Parameter | Frontend Retrieval (`crop-suitability-assessment.tsx`) | Sent to Backend? | Consumed by `tnCropRecommendationEngine.js`? | Status |
|---|---|---|---|---|
| Selected Farm (`farmId`) | `useFarm().activeFarm` | Yes (URL param) | Yes (`FarmPlot.findOne`) | **WORKING** |
| District / Location | `administrativeLocation.districtName \|\| district` | No | Reads `farm.district` only | **PARTIALLY WORKING** |
| Soil Type | `soilTest.soilType` / editable input | No | Reads `farm.soilType` (not in `FarmPlot` schema) | **BROKEN** |
| Drainage Condition | Editable input | No | Reads `farm.drainageCondition` (not in `FarmPlot` schema) | **BROKEN** |
| Soil pH | `listFarmSoilTests` (`SoilTestRecord`) / editable input | No | Queries `SoilReport` (legacy model, misses `SoilTestRecord`) | **BROKEN** |
| N, P, K, OC, EC | `listFarmSoilTests` & `listFarmSoilAdvisories` | No | Not consumed | **NOT IMPLEMENTED** |
| Intended Sowing Date & Month | Date input (`sowingMonth`) | Yes (`sowingMonth`) | Yes (`c.sowingMonths.includes(month)`) | **WORKING** |
| Cultivation Season | `kharif \| rabi \| summer \| perennial` | No | Not consumed | **NOT IMPLEMENTED** |
| Irrigation & Water Availability | `fetchFarmPreferences` + user toggle (`LOW`/`MEDIUM`/`HIGH`) | Yes (`waterAvailability`) | Yes (`HIGH` water crops dropped if `LOW`) | **PARTIALLY WORKING** |
| Land Area & Unit | `computeFarmLandUtilization` (`availableAcres`) | No | Not consumed | **NOT IMPLEMENTED** |
| Previous Crop | `fetchCultivations` (completed/failed cycles) | No | Not consumed | **NOT IMPLEMENTED** |
| Farming Method | `fetchFarmPreferences` (`organic`/`chemical`/`integrated`) | No | Not consumed | **NOT IMPLEMENTED** |

### Hardcoded / Static Values Found
- `tnCropRecommendationEngine.js`: Heuristic weights (`3`, `2`, `2`), top-5 truncation (`.slice(0, 5)`), and `heuristicWeightsNote` (`"Initial ranking weights are heuristic and not scientifically validated."`).
- `crop-suitability-assessment.tsx`: Default `waterAvailability = 'MEDIUM'` and `sowingDate = today` (season itself is NOT defaulted to Kharif).
- `crop-suitability.tsx`: Uses `farm-context.webp` as a decorative illustration (no hardcoded Erode/Main Farm/Red Loam/2.5 Acres text).

---

## 4. Prediction Engine Factor Validation

| Agronomic Factor | Assessment | Evidence |
|---|---|---|
| Crop-specific soil compatibility | **Implemented but not agriculturally validated** | Substring match `soilType.includes(s)` over `tnBatch1Crops.json`; `FarmPlot` lacks `soilType`. |
| Soil pH requirements | **Partially implemented** | Checks `phMin`–`phMax` only if `SoilReport` exists; missing `soil_ph` does not block `SUITABLE`. |
| Nutrient conditions (N, P, K, OC, EC) | **Not implemented** | Engine never reads N, P, K, OC, or EC. |
| Regional planting windows | **Implemented but not agriculturally validated** | Checks `sowingMonths.includes(month)` globally across TN rather than zone-specific windows. |
| Seasonal climate compatibility | **Not implemented** | Temperature, rainfall, and humidity are not evaluated. |
| Irrigation requirements | **Partially implemented** | Only excludes `waterNeed === 'HIGH'` when `waterAvailability === 'LOW'`; `MEDIUM` treats `HIGH` water crops (Turmeric, Rice, Sugarcane) identically to `HIGH`. |
| Drainage requirements | **Partially implemented** | Only excludes `requiresGoodDrainage` when `drainage === 'poor'`, but `FarmPlot` has no `drainageCondition` field. |
| Previous crop considerations | **Not implemented** | Rotation/allelopathy/pest carryover not evaluated. |

---

## 5. Functional Test Scenarios (12/12 Executed)

Executed directly against `recommendCrops` + `buildSoilContext` in `E:\CROP-CARE-CREW\server`:

| # | Scenario | Status Returned | Zone | Missing Info | Top Result(s) & Observation |
|---|---|---|---|---|---|
| 1 | Complete farm (Erode, red loam, good drainage, pH 6.5, mo 6, HIGH) | `RECOMMENDATIONS_AVAILABLE` | `Western` | `[]` | 5 crops; `turmeric`, `groundnut`, `maize` (`SUITABLE`, score 7) |
| 2 | Missing soil test (`null` report) | `RECOMMENDATIONS_AVAILABLE` | `Western` | `["soil_ph"]` | **Bug:** `turmeric`, `groundnut`, `maize` still `SUITABLE` (score 7) despite missing pH |
| 3 | Rainfed (`waterAvailability: 'LOW'`) | `RECOMMENDATIONS_AVAILABLE` | `Western` | `[]` | `turmeric`, `rice`, `sugarcane` excluded; `groundnut`, `maize`, `sorghum` (`SUITABLE`, score 7) |
| 4 | Limited irrigation (`MEDIUM`) | `RECOMMENDATIONS_AVAILABLE` | `Western` | `[]` | Same as `HIGH`: `turmeric` (`waterNeed: HIGH`) still `SUITABLE` |
| 5 | Different season (Month 1 vs Month 6) | `RECOMMENDATIONS_AVAILABLE` | `Western` | `[]` | `sugarcane` (`SUITABLE`, score 7); `turmeric` & `groundnut` drop to `CONDITIONALLY_SUITABLE` (score 5) |
| 6 | Different soil types (Madurai, black clay vs sandy, mo 9) | `RECOMMENDATIONS_AVAILABLE` | `Southern` | `[]` | Black clay -> `rice`, `maize`, `sorghum`; Sandy -> `pearl_millet`, `foxtail_millet`, `barnyard_millet` |
| 7 | Missing farm location (`district: null`) | `RECOMMENDATIONS_AVAILABLE` | `null` | `["district_zone"]` | **Bug:** `turmeric`, `groundnut`, `maize` still marked `SUITABLE` (score 4) |
| 8 | Unsupported region (`Nilgiris` / High Altitude & Hilly) | `RECOMMENDATIONS_AVAILABLE` | `High Altitude & Hilly` | `[]` | **Bug:** 0 crops in KB map to this zone, yet `turmeric`, `groundnut`, `maize` are marked `SUITABLE` (score 4) |
| 9 | Invalid land area (`area: -5`) | `RECOMMENDATIONS_AVAILABLE` | `Western` | `["soil_ph"]` | Backend ignores `area` completely; UI validates against `availableAcres` |
| 10 | Conflicting info (poor drainage + pH 9.0 + LOW water) | `NO_ELIGIBLE_CROPS` | `Western` | `[]` | 0 crops returned (11 dropped for poor drainage, `rice` dropped for LOW water) |
| 11 | Switching farms (Erode -> Thanjavur, alluvial, mo 8) | `RECOMMENDATIONS_AVAILABLE` | `Cauvery Delta` | `[]` | Top crop changes to `rice` (`SUITABLE`, score 7) |
| 12 | Backend connection failure | N/A (code inspection) | N/A | N/A | `runCropSuitabilityAssessment` throws API error; UI displays `errorBanner` without fake results |

---

## 6. Recommendation Results, Cultivation Integration & API Performance

- **Results & Mapping:** All 12 `tnBatch1Crops.json` `cropId`s exist in `mobile app/data/cropCatalogue.ts` with matching localized names and images. `crop-suitability-result.tsx` preserves backend ordering, maps `SUITABLE` and `CONDITIONALLY_SUITABLE` accurately, displays no artificial percentages, and explicitly states in **Why These Crops?** that NPK, previous crop, and farming method are not scored.
- **Cultivation Integration:**
  - Selecting **Plan Cultivation** navigates to `/my-farm/add-crop` with `{ farmId, cropId }`.
  - **Bug:** [add-crop.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/my-farm/add-crop.tsx#L88-L95) reads `params.farmId` only and ignores `params.cropId` and proposed area, forcing the farmer to manually re-select the crop. Land utilization validation and confirmation checks inside `add-crop.tsx` are intact and do not auto-create duplicate records.
- **API Performance:**
  - `crop-suitability.tsx` only reads local `AsyncStorage` (`getSavedSuitabilityAssessments`) on focus — no repeated network calls.
  - `crop-suitability-assessment.tsx` loads context once per `(session, activeFarm)` change via `Promise.all` (`listFarmSoilTests`, `listFarmSoilAdvisories`, `fetchCultivations`, `fetchFarmPreferences`). No unstable dependency loops or duplicate pest/memory requests were found in the Crop Suitability screens.

---

## 7. Agricultural Knowledge Audit

- **Supported Crops:** 12 crops in `tnBatch1Crops.json` (1 spice: Turmeric; 2 cereals: Rice, Maize; 1 cash crop: Sugarcane; 1 oilseed: Groundnut; 7 millets: Sorghum, Pearl, Finger, Little, Foxtail, Kodo, Barnyard).
- **Source Coverage:** Each of the 12 records links to an `agritech.tnau.ac.in` crop page, and `DISTRICT_AGRO_CLIMATIC_MAPPING.json` covers all 38 Tamil Nadu districts.
- **Critical Gaps:**
  - Missing all core vegetables/horticulture crops (`tomato`, `onion`, `potato`, `garlic`, `carrot`, `chilli`, `brinjal`, `okra`, `cassava`).
  - Zero crops mapped to the `High Altitude & Hilly` (Nilgiris) zone.
  - Missing quantitative water-depth / irrigation-schedule rules, temperature/rainfall bounds, EC salinity tolerance, NPK fertility thresholds, and crop-rotation rules.
  - Classifications are **NOT VALIDATED** (heuristic weights `+3/+2/+2` are uncalibrated).

---

## 8. Verification Results

- **Mobile TypeScript (`npx tsc --noEmit` in `E:\CROP-CARE-CREW\mobile app`):** `EXIT_CODE=0` (0 errors).
- **12 Engine Functional Scenarios (`tnCropRecommendationEngine.js`):** Executed 12/12; exposed Bugs #2, #7, #8 above.
- **Existing Backend Regression Suites (`E:\CROP-CARE-CREW\server`):**
  - `tests/soilHealth.test.js`: **PASSED** (`SOIL_HEALTH_EXIT=0`)
  - `tests/soilExpertEngine.test.js`: **7/7 PASSED** (`SOIL_EXPERT_EXIT=0`)
  - `tests/farmPreferences.test.js`: **4/4 PASSED** (`FARM_PREF_EXIT=0`)

---

## 9. Critical Bugs & Recommended Fixes (For CS2 Approval)

1. **Unify Soil Data Source:** Update `tnCropRecommendations.js` to read `SoilTestRecord` (used by Soil Health) with fallback to `SoilReport`, and accept validated Screen 2 assessment overrides (`soilType`, `soilPh`, `drainageCondition`, `district`).
2. **Fix `FarmPlot` Location & Soil Fallback:** Read `farm.administrativeLocation?.districtName || farm.district` in `tnCropRecommendations.js`, and store/pass `soilType` and `drainageCondition` explicitly.
3. **Fix Unsupported Region & Missing Data Classification:** In `tnCropRecommendationEngine.js`, never classify a crop as `SUITABLE` when `zone === null`, `!c.zones.includes(zone)`, or `soil_ph` is missing; classify as `CONDITIONALLY_SUITABLE` or `INSUFFICIENT_DATA` / `NOT_SUITABLE`.
4. **Fix Cultivation Prefill (`add-crop.tsx`):** Read `params.cropId` (and optional `params.area` / `params.areaUnit`) in `add-crop.tsx` to preselect the recommended crop while keeping farmer confirmation and land-allocation checks mandatory.
5. **Expand Verified Knowledge Base (CS2):** Add TNAU-backed rules for Tomato, Onion, Potato, Garlic, Carrot, and High Altitude & Hilly crops, and replace unvalidated heuristic weights with transparent multi-factor suitability rules.
