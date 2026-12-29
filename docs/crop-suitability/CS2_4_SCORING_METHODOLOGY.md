# CS2.4 — Scoring Methodology (`cs2_4_provisional_v1.0.0`)

## 1. Provisional Factor Weights (Total = 100%)
- **Soil Compatibility:** `25%` (`soil_ph` + `soil_preference`)
- **Climate Compatibility:** `25%` (`temperature_c` vs farm/weather temperature; preferred ranges never act as hard rejection boundaries)
- **Water Compatibility:** `20%` (`waterAvailability` / `irrigated` vs crop `rainfed` windows & water need)
- **Season Compatibility:** `15%` (`sowingMonth` vs district-scoped `sowing_windows`)
- **Regional Suitability:** `10%` (`district` & `zone` vs `documented_district_examples` & `zones`)
- **Nutrient Compatibility:** `5%` (`soil_available_npk` — currently `MISSING_KB_EVIDENCE` across all 12 crops so it is excluded from evaluated weights)

## 2. Separation of Suitability Score and Data Coverage
- `dataCoveragePct = round((sum of evaluated factor weights / 100) * 100)`
- `suitabilityScore = round((sum(factor.score * factor.weight) / sum of evaluated factor weights) * 100)` (or `null` if no factors evaluated)
- Missing factors (`MISSING_FARM_DATA`, `MISSING_KB_EVIDENCE`, `WEATHER_UNAVAILABLE`) are excluded from `evaluatedWeight`, never scored as `0` or `1`, and never inflate suitability.

## 3. Grouping Thresholds & Constraint Overrides
1. **Critical Verified Constraint Present** (`WATERLOGGING_CONSTRAINT`, `INADEQUATE_IRRIGATION`, `SOIL_PH_INCOMPATIBLE`) -> **`NOT_RECOMMENDED_CONSTRAINTS`** (`NOT_SUITABLE`), overriding any numerical score.
2. **Missing Required Farm Context / Low Coverage** (`suitabilityScore === null`, `dataCoveragePct < 25`, missing `zone`/`sowingMonth`/`soilType`/`soilPh`, or missing `drainage` on drainage-sensitive crop) -> **`INSUFFICIENT_INFORMATION`** (`INSUFFICIENT_DATA`).
3. **`suitabilityScore >= 75` and `dataCoveragePct >= 50` and no moderate risks** -> **`HIGHLY_SUITABLE`** (`SUITABLE`).
4. **`suitabilityScore >= 50` and `dataCoveragePct >= 35`** -> **`SUITABLE_WITH_CONDITIONS`** (`CONDITIONALLY_SUITABLE`).
5. **Otherwise** -> **`LESS_SUITABLE`** (`CONDITIONALLY_SUITABLE`).

Deterministic tie-breaking: Group Priority -> `suitabilityScore` (desc) -> `dataCoveragePct` (desc) -> KB order.
