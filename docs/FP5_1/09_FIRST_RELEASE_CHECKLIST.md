# FP5.1 — First Release Checklist

- [x] `mobile app/app.json` configured with `version: "1.0.0"`, `android.versionCode: 1`, `runtimeVersion.policy: "fingerprint"`, `updates.url`, preserving `com.krishiguard.mobile` and EAS `projectId`.
- [x] `mobile app/eas.json` configured with `preview` and `production` APK build profiles and matching OTA channels.
- [x] `expo-updates` and `expo-application` installed via `npx expo install` (SDK 58 compatible).
- [x] Read-only `GET /api/app/version` endpoint implemented and tested.
- [x] Mobile `appUpdateService`, `UpdateAvailableModal`, `AppUpdateCoordinator`, and Profile **App Updates** section implemented and typechecked.
- [x] Release artifact helper script `scripts/prepare-android-release.ps1` created.
- [ ] Build first signed `production` APK via EAS (`eas build --platform android --profile production`).
- [ ] Run `prepare-android-release.ps1` to generate `KrishiGuard-v1.0.0.apk` and `.sha256`.
- [ ] Publish GitHub Release `v1.0.0` and update `sha256` in `server/config/appVersionMetadata.json`.
- [ ] Verify physical Android APK install, persistent login, offline sync, and OTA update flow.
