# FP5.1 — GitHub Distribution Guide

## Release Repository

- **Repository:** `https://github.com/MATHANK-074/CROP-CARE-CREW`
- **Distribution Method:** GitHub Releases (`v<version>`) attaching signed APK (`KrishiGuard-v<version>.apk`) and SHA-256 checksum (`KrishiGuard-v<version>.apk.sha256`).

## Preparing a Release Artifact

Run the helper script after building a signed APK with EAS:

```powershell
powershell -ExecutionPolicy Bypass -File "E:\CROP-CARE-CREW\scripts\prepare-android-release.ps1" `
  -ApkPath "path\to\downloaded-eas-build.apk" `
  -Version "1.0.0" `
  -VersionCode 1
```

## Publishing Steps (When Ready for Release)

1. Upload `KrishiGuard-v1.0.0.apk` and `KrishiGuard-v1.0.0.apk.sha256` to GitHub Release tag `v1.0.0`.
2. Update `server/config/appVersionMetadata.json` with the new `latestVersion`, `latestVersionCode`, `minimumSupportedVersionCode`, `sha256`, `downloadUrl`, and bilingual `releaseNotes`.
3. Never use Google Play Store or AAB packages for this distribution flow.
