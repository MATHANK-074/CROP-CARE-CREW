# FP5.1.1 — App Update Infrastructure Hardening Report

## 1. Release Publication State Hardening

- Added explicit `releaseState` (`draft` | `published` | `withdrawn`) to [appVersionMetadata.json](file:///E:/CROP-CARE-CREW/server/config/appVersionMetadata.json), [appVersionService.js](file:///E:/CROP-CARE-CREW/server/services/appVersionService.js), and [appUpdateService.ts](file:///E:/CROP-CARE-CREW/mobile%20app/services/appUpdateService.ts).
- Set `server/config/appVersionMetadata.json` to `"releaseState": "draft"` because no signed APK has been built or published yet.
- Unpublished (`draft` or `withdrawn`) releases always return `isPublished: false`, `updateAvailable: false`, `updateType: "none"`, `downloadUrl: null`, and `sha256: null`—never advertising fake download availability even if `clientVersionCode < latestVersionCode`.
- `published` releases require a valid 64-character hex `sha256` checksum and a matching `v<latestVersion>` release tag in `downloadUrl`.

## 2. Version Consistency

- `mobile app/app.json` defines `version: "1.0.0"`, `android.versionCode: 1`, `runtimeVersion: { "policy": "fingerprint" }`, and preserves `com.krishiguard.mobile` and EAS `projectId`.
- `mobile app/eas.json` configures `appVersionSource: "remote"` with `production.autoIncrement: true` and `android.buildType: "apk"`. Because `autoIncrement` increments the remote `versionCode` on EAS build, the actual signed build `versionCode` (read at runtime via `Application.nativeBuildVersion`) is the authoritative value and must be recorded into `server/config/appVersionMetadata.json` when publishing.
- Backend `doesReleaseUrlMatchVersion()` enforces tag consistency between `latestVersion` and `/releases/download/v<tag>/`.

## 3. APK Integrity & Signing

- Because APK downloads are delegated to the device's external browser via `Linking.openURL(url)`, KrishiGuard does **not** claim automatic in-app SHA-256 verification.
- The backend metadata explicitly reports `checksumVerification: "external_browser_manual_github_sha256"`, while Android's native package installer enforces APK signing certificate verification and user installation confirmation.

## 4. OTA Compatibility & Fallback

- `runtimeVersion.policy = "fingerprint"` isolates incompatible native binaries.
- `preview` and `production` channels are isolated in `eas.json`.
- `fallbackToCacheTimeout: 0` guarantees immediate boot from the embedded/cached bundle without blocking on network.
- `checkAndFetchOtaUpdate()` and `applyReadyOtaUpdate()` catch errors cleanly without crashing or restarting mid-operation.

## 5. Update Failure Handling & Non-Blocking Recovery

- Verified handling for: offline device (`status: "offline"`), backend timeout/outage (`status: "unavailable"`), `draft`/`withdrawn` or missing release (`updateAvailable: false`), invalid download URL (rejected by `isTrustedGitHubReleaseUrl`), corrupted metadata (`HTTP 503` on backend; rejected by `validateBackendReleaseMetadata`), failed APK/OTA launch (`errorMessage` + `Retry`), and repeated checks (single-flight `activeCheckPromise` + 6h throttle).
- Updated [UpdateAvailableModal.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/components/UpdateAvailableModal.tsx) and [AppUpdateCoordinator.tsx](file:///E:/CROP-CARE-CREW/mobile%20app/components/AppUpdateCoordinator.tsx) so `isApplying` is always cleared in `finally`, and even `apk_required` dialogs become dismissible if an error occurs (`errorMessage` present) or no download URL exists—preventing unrecoverable update dialogs or permanent loading spinners.

## 6. Data Preservation

- Verified by inspection that `appUpdateService.ts`, `UpdateAvailableModal.tsx`, and `AppUpdateCoordinator.tsx` do not write to or clear `SecureStore`, `expo-sqlite`, `AsyncStorage`, farm/crop/livestock records, pending sync queues, or language preferences.

## 7. Legacy Frontend Verification (`localhost:5001`)

- `GET http://localhost:5001/` → `200` (`Krish Care 360 Simple API Running`)
- `GET http://localhost:5001/login` → `404` JSON (`{"success":false,"message":"Route not found","path":"/login"}`) with `Clear-Site-Data: "cache", "storage"`
- `GET http://localhost:5001/api/app/version` → `200` JSON (`releaseState: "draft"`, `isPublished: false`)

## 8. Regression Test Results

- `node server/tests/appVersion.test.js`: **7/7 checks passed**
- `node server/tests/persistentAuthRefresh.test.js`: **passed**
- `node server/tests/accountSecurity.test.js`: **passed**
- `node server/tests/forgotPasswordSecurity.test.js`: **passed**
- `node server/tests/syncPolicyAndQueue.test.js`: **passed**
- `node server/tests/offlineStorageAndDataUsage.test.js`: **passed**
- Complete `server/tests/*.test.js` suite (77 files): **74 passed, 3 failed**
  - Failed (pre-existing / external service dependent): `cropRecovery.test.js`, `fp2FastapiE2E.test.js` (requires FastAPI on port `8000`, which is not running), `nutrientDeficiency.test.js`.
- `npx tsc --noEmit` (`mobile app/`): **0 errors**
- Live OTA bundle delivery and physical APK-to-APK upgrade remain `NOT_TESTED` until a signed APK is built and published.
