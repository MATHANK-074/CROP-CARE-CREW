# KrishiGuard — Offline Storage Frontend Implementation Report

## 1. Routes & Files
- [offlineStorageService.ts](file:///e:/CROP-CARE-CREW/mobile%20app/services/offlineStorageService.ts) — `formatStorageBytes`, `loadReadOnlyStorageOverview`, `loadReadOnlyOfflineMedia` (user-scoped, read-only, no double-counting, no raw paths).
- [offline-storage.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile/offline-storage.tsx) (`/profile/offline-storage`)
- [offline-media.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile/offline-media.tsx) (`/profile/offline-media`)
- [profile.tsx](file:///e:/CROP-CARE-CREW/mobile%20app/app/profile.tsx) — Connected Offline Storage row to `/profile/offline-storage`.

## 2. Measured vs Unavailable Statistics
- **Measured (Read-Only):** User-scoped `AsyncStorage` byte sizes (grouped into Farm & Crop outbox/records, Feed & Milk queues, Financial queues, Temporary Cache, and Other Local Data) plus Protected Local Records and Pending Operations counts from `FarmContext` & `SyncContext`.
- **Unavailable (`Not Available`):** Native SQLite `krishiguard_cache.db` file size and media file byte sizes are honestly displayed as `Not Available` when `expo-file-system` / file instrumentation is not present, rather than fabricating values or inventing module splits.

## 3. Protection & Remaining Work
- `Clear Temporary Cache` displays a confirmation dialog and indicates cleanup execution will be connected during functionality implementation (no files or records deleted).
- `Manage Offline Media` distinguishes `Removable Cache`, `Essential Offline`, `Pending Upload`, and `Referenced by Unsynced` with `Protected` badges.
- **Remaining Functionality:** Actual temporary cache cleanup, native SQLite file size measurement, and safe removable media deletion.
