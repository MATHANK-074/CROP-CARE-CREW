# FP5.1 — EAS Update & Build Configuration

## Updated Files

1. `mobile app/package.json`
   - Installed SDK 58 compatible `expo-updates` (`~58.0.25`) and `expo-application` (`~58.1.2`) via `npx expo install`.
2. `mobile app/app.json`
   - Added `runtimeVersion: { policy: "fingerprint" }`.
   - Added `updates: { url: "https://u.expo.dev/b3514a4f-fd2c-496c-baf3-e3f4a8cec0d9", fallbackToCacheTimeout: 0 }`.
   - Added `android.versionCode: 1` while preserving `com.krishiguard.mobile` and EAS `projectId`.
3. `mobile app/eas.json`
   - `preview`: `distribution: "internal"`, `channel: "preview"`, `android: { buildType: "apk" }`.
   - `production`: `autoIncrement: true`, `channel: "production"`, `android: { buildType: "apk" }`.

## Constraints Observed

- No AAB (`app-bundle`) build profile configured.
- No Google Play Store submission configured or executed.
- No public OTA update or APK build published in this phase.
