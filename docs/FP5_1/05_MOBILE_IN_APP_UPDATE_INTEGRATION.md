# FP5.1 — Mobile In-App Update Integration

## Components Implemented

1. **`mobile app/services/appUpdateService.ts`**
   - `getInstalledAppInfo()`: reads native `appVersion`, `versionCode`, `Updates.runtimeVersion`, `Updates.channel`, and Expo Go status.
   - `checkForAppUpdates({ force })`: single-flight, 6-hour throttled, offline-aware update check against `GET /api/app/version` followed by `expo-updates` check when native `versionCode` is current.
   - `validateBackendReleaseMetadata()` & `isTrustedGitHubReleaseUrl()`: rejects corrupted payloads or untrusted URLs.
   - `applyReadyOtaUpdate()` & `openTrustedReleaseDownload()`: user-initiated apply/download only.
2. **`mobile app/components/UpdateAvailableModal.tsx`**
   - Light agricultural theme (`#FFFFFF`, `#08752B`, `#142A10`, `Sora` / `Manrope` / `NotoSansTamil`).
   - Displays English or Tamil release notes, current -> target version, `Update Now` / `Restart Now`, `Remind Me Later` (hidden for required updates), loading indicator, and `Retry` on error.
3. **`mobile app/components/AppUpdateCoordinator.tsx` & `mobile app/app/_layout.tsx`**
   - Triggers startup check after `AuthContext` hydration (`!isHydrating`) and foreground resume checks.
   - Prevents repeated optional popups within the same session via `dismissOptionalUpdateForSession()`.
4. **`mobile app/app/profile.tsx` & `mobile app/locales/translations.ts`**
   - Added **App Updates** section with live status subtitle and manual check trigger.
