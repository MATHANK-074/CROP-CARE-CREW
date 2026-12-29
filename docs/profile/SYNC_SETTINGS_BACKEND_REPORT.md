# KrishiGuard — Sync Settings Backend Report

## 1. MongoDB Preference Architecture
- **Model:** [FarmSetting.js](file:///e:/CROP-CARE-CREW/server/models/FarmSetting.js) (per-user `unique` document).
- **Fields Added:**
  - `automaticSyncEnabled` (`Boolean`, default `true`)
  - `syncOnReconnect` (`Boolean`, default `true`)
  - `backgroundSyncEnabled` (`Boolean`, default `true`)
  - `preferredSyncIntervalMinutes` (`Number`, enum `[15, 30, 60]`, default `15`)
  - `syncSettingsVersion` (`Number`, default `1`)
  - `lastSyncSettingsIdempotencyKey` (`String | null`, default `null`)
- **Wi-Fi-Only Removal:** `wifiOnlyMediaUploads` is excluded from the schema, service defaults, and API responses. If sent by a legacy client payload, [syncSettingsService.js](file:///e:/CROP-CARE-CREW/server/services/syncSettingsService.js) safely ignores it without storing or returning it.

## 2. Service & Validation
- [syncSettingsService.js](file:///e:/CROP-CARE-CREW/server/services/syncSettingsService.js):
  - `getSyncSettings({ userId })`
  - `updateSyncSettings({ userId, payload })` with strict boolean/interval validation (`400`), unsafe key rejection (`400`), optimistic concurrency (`syncSettingsVersion` -> `409 VERSION_CONFLICT`), and `idempotencyKey` replay protection.
  - `resetSyncSettings({ userId })`

## 3. Verification
- [syncPreferences.test.js](file:///e:/CROP-CARE-CREW/server/tests/syncPreferences.test.js): 3/3 passed.
- [syncPolicyAndQueue.test.js](file:///e:/CROP-CARE-CREW/server/tests/syncPolicyAndQueue.test.js): 2/2 passed.
- Full 14-suite sequential regression (`node --test --test-concurrency=1`): 46/46 passed.
