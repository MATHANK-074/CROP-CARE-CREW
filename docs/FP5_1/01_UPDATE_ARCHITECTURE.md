# FP5.1 — Update Architecture

## Overview

KrishiGuard uses a dual-channel independent Android distribution and update architecture without Google Play Store or Play Store AAB packages:

1. **Compatible JavaScript / Asset OTA Updates (Expo EAS Update)**
   - Channel-mapped updates (`preview`, `production`) using `runtimeVersion.policy = "fingerprint"`.
   - Checked and fetched via `expo-updates` in `mobile app/services/appUpdateService.ts`.
   - Never restarts the app automatically mid-operation; prompts the farmer cleanly via `UpdateAvailableModal`.
   - Safely skips OTA checks in Expo Go (`storeClient`), `__DEV__`, and Web runtimes.

2. **Native / Binary APK Updates (GitHub Releases)**
   - Signed Android APK artifacts hosted on `https://github.com/MATHANK-074/CROP-CARE-CREW/releases/`.
   - Authoritative read-only version metadata served by Express at `GET /api/app/version`.
   - Numeric `versionCode` comparison (`clientVersionCode` vs `latestVersionCode` and `minimumSupportedVersionCode`) determines `none`, `optional`, or `required` update state.
   - Strict HTTPS GitHub Release URL allowlisting prevents untrusted redirects.

## Persistence & Offline Safety

- Startup update checks run only after `AuthContext` completes SecureStore hydration (`!isHydrating`).
- Offline devices receive a non-blocking `offline` status; pending SQLite/AsyncStorage sync queues, farm records, and auth sessions remain untouched.
