# KrishiGuard — Farm Preferences Backend & Integration Report

## 1. Existing Architecture Findings

- `server/models/User.js` already stored `defaultFarmId` and `onboarding.activeFarmId`.
- `server/models/FarmSetting.js` was the existing user-scoped (`user`, unique) settings model.
- `server/utils/areaUnits.js` provided canonical acres conversion (`acres`, `cents`, `hectares`).
- `mobile app/context/FarmContext.tsx` managed `farms`, `activeFarm`, `defaultFarmId`, and `selectFarm`.

## 2. Database Architecture & Indexes

- **Extended `server/models/FarmSetting.js`** (user-level + global measurement preferences):
  - `defaultFarmId`, `lastActiveFarmId`, `rememberLastActiveFarm` (boolean, default `true`), `landMeasurement` (`'acre' | 'cent' | 'hectare' | 'sqft' | 'sqm'`, default `'acre'`), `preferencesVersion`, `lastPreferencesIdempotencyKey`.
  - Existing unique index on `{ user: 1 }` preserved.
- **Created `server/models/FarmPreference.js`** (farm-specific preferences):
  - `userId`, `farmId`, `preferredCropId`, `defaultFieldId`, `farmingMethod`, `irrigationMethod`, `version`, `lastIdempotencyKey`, `timestamps: true`.
  - Unique compound index `{ userId: 1, farmId: 1 }`.
- **Synced `User.defaultFarmId`** on updates/resets so existing farm management endpoints remain consistent.

## 3. Service Layer & Module Integrations

- **`server/services/farmPreferencesService.js`:** Enforces user/farm ownership, active-plot validation (`PhysicalPlot`), crop catalogue ID validation (`VALID_CROP_IDS`), enum validation, optimistic concurrency (`userVersion`/`farmVersion` -> `409 PREFERENCES_VERSION_CONFLICT`), idempotency replay, and 5-step initial farm resolution (`lastActiveFarm` when `rememberLastActiveFarm` enabled -> `defaultFarm` -> single accessible farm -> farm selection required -> no farms).
- **`server/utils/areaUnits.js` & `mobile app/services/farmPreferencesService.ts`:** Added `fromCanonicalAcres`, `convertLandArea`, and `formatCanonicalAcres` supporting `acre`, `cent`, `hectare`, `sqft`, `sqm` without mutating stored physical field areas.
- **Mobile Integrations:**
  - `mobile app/context/FarmContext.tsx`: Calls `resolveInitialFarm` on login/hydration, `flushPendingFarmPreferences` on reconnect/refresh, and `updateLastActiveFarm` on explicit `selectFarm`.
  - `mobile app/app/my-farm/add-crop.tsx`: One-time prefill of `preferredCropId`, `farmingMethod`, and `areaUnit` for new crop cycles.
  - `mobile app/app/my-farm/record-irrigation.tsx`: One-time prefill of `method` for new irrigation logs (`!isEditMode`).
  - `mobile app/app/profile/farm-preferences.tsx`: Connected to live APIs, `(userId, farmId)` `AsyncStorage` caching, offline pending queue, conditional Save/Reset visibility (`isDirty`), 3-second toast, and 3-action unsaved changes dialog.
