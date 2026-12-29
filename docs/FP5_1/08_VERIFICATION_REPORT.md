# FP5.1 — Verification & Test Report

## Executed Automated Tests

1. **Backend App Version Suite (`server/tests/appVersion.test.js`)** — **7/7 checks passed**
   - Valid default metadata load (`1.0.0`, `versionCode: 1`)
   - No update available (`versionCode: 1` vs `1`)
   - Optional APK update (`versionCode: 1` vs `2`, min `1`)
   - Required APK update (`versionCode: 1` vs `3`, min `2`)
   - Strict HTTPS GitHub-release URL validation (accepts valid release URL, rejects `http://`, untrusted hosts, wrong repo, `javascript:`)
   - Corrupted/invalid metadata rejection
   - Read-only `GET /api/app/version` HTTP `200`, unsupported platform `400`, corrupted metadata file `503`, `POST` `404`
2. **Auth & Security Regression Suites**
   - `server/tests/persistentAuthRefresh.test.js` — **2/2 passed**
   - `server/tests/accountSecurity.test.js` — **3/3 passed**
3. **Offline Sync & Storage Regression Suites**
   - `server/tests/syncPolicyAndQueue.test.js` — **2/2 passed**
   - `server/tests/offlineStorageAndDataUsage.test.js` — **3/3 passed**
4. **Mobile TypeScript Check (`npx tsc --noEmit`)** — **0 errors**

## Scenarios Marked `NOT_TESTED` (Requires Signed APK / Live EAS Release)

- Physical Android APK-to-APK upgrade installation (`NOT_TESTED` until first signed APK is built).
- Live `eas update` OTA bundle download and reload on a physical production/preview APK (`NOT_TESTED` until OTA update is published).
