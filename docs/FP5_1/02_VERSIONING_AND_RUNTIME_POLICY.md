# FP5.1 — Versioning & Runtime Compatibility Policy

## Baseline Version Identifiers

- **App Name:** KrishiGuard (`krishiguard-mobile`)
- **Android Package:** `com.krishiguard.mobile`
- **EAS Project ID:** `b3514a4f-fd2c-496c-baf3-e3f4a8cec0d9`
- **Initial Release Version:** `1.0.0`
- **Initial Android `versionCode`:** `1`

## Runtime Version Policy

- `app.json` sets `"runtimeVersion": { "policy": "fingerprint" }`.
- OTA updates produced by `eas update` are only compatible with binaries sharing the exact native fingerprint.
- Any native dependency addition, Expo SDK upgrade, or `app.json` native permission/plugin change changes the fingerprint, requiring a new signed APK release with incremented `versionCode`.

## Version Comparison Rules

- `clientVersionCode < minimumSupportedVersionCode` -> `apk_required` (blocking prompt; cannot dismiss).
- `minimumSupportedVersionCode <= clientVersionCode < latestVersionCode` -> `apk_optional` (dismissible once per session) or `apk_required` if flagged `required` in metadata.
- `clientVersionCode >= latestVersionCode` -> eligible for compatible OTA check (`ota_ready` or `up_to_date`).
