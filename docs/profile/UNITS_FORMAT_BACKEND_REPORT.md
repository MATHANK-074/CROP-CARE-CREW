# KrishiGuard — Units & Format Backend Report

## 1. Summary
Implemented the authoritative backend persistence, validation, and conversion foundation for **Units & Format** inside the existing `FarmSetting` model and `/api/profile` router.

## 2. Database & Model Architecture
- **Model:** [FarmSetting.js](file:///e:/CROP-CARE-CREW/server/models/FarmSetting.js)
- **Single Source of Truth for Land Area:** Reuses existing `landMeasurement` (`'acre' | 'cent' | 'hectare' | 'sqft' | 'sqm'`, default `'acre'`) shared with Farm Preferences.
- **New Units & Format Fields:**
  - `weightUnit`: `'kg' | 'g' | 'tonne'` (default `'kg'`)
  - `liquidVolumeUnit`: `'litre' | 'ml'` (default `'litre'`)
  - `temperatureUnit`: `'celsius' | 'fahrenheit'` (default `'celsius'`)
  - `dateFormat`: `'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'` (default `'DD/MM/YYYY'`)
  - `timeFormat`: `'12h' | '24h'` (default `'12h'`)
  - `numberFormat`: `'indian' | 'international'` (default `'indian'`)
  - `decimalPrecision`: `0 | 1 | 2 | 3` (default `2`)
  - `currency`: `'INR'` (default `'INR'`)
  - `unitsFormatVersion`: `Number` (default `1`)
  - `lastUnitsFormatIdempotencyKey`: `String | null`

## 3. Services & Conversion Utilities
- [unitConversions.js](file:///e:/CROP-CARE-CREW/server/utils/unitConversions.js): Reuses [areaUnits.js](file:///e:/CROP-CARE-CREW/server/utils/areaUnits.js) (`toCanonicalAcres`, `fromCanonicalAcres`, `convertLandArea`) and adds deterministic `convertWeight`, `convertLiquidVolume`, and `convertTemperature`.
- [unitsFormatService.js](file:///e:/CROP-CARE-CREW/server/services/unitsFormatService.js): Implements `getUnitsFormatPreferences`, `updateUnitsFormatPreferences`, and `resetUnitsFormatPreferences` with strict enum validation (`400`), unsafe key rejection, optimistic concurrency (`409 VERSION_CONFLICT`), idempotency replay protection, and synchronized `preferencesVersion` bump when `landMeasurement` changes.

## 4. Verification
- [unitsFormatPreferences.test.js](file:///e:/CROP-CARE-CREW/server/tests/unitsFormatPreferences.test.js): 4/4 passed.
- Full 12-suite sequential regression (`node --test --test-concurrency=1`): 41/41 passed.
