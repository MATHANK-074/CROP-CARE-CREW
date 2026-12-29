# TR4 — Offline & Sync Report

## 1. Offline Capabilities Implemented & Verified
- **Offline Catalogue Browsing, Search & Filtering**: All 4 modules (`disease-recovery.tsx`, `chemical-fertilizers.tsx`, `organic-fertilizers.tsx`, `crop-protection.tsx` / `crop-protection-overview.tsx`) bundle verified catalogues locally and support offline search and category filtering.
- **Local Background Assets**: All 4 hero images are bundled locally as `.webp` assets (`disease-recovery.webp`, `chemical-fertilizer.webp`, `organic-fertilizer.webp`, `crop-protection.webp`).
- **Explicit Offline Fallback in `treatmentRecoveryService.ts`**: `fetchTreatmentAdvisory` checks `checkIsOnline()` and `token`; when offline or unauthenticated, it returns `{ ok: false, offlineFallback: true, message: 'Offline mode: showing locally bundled verified agricultural directory.' }` without disguising cached data as newly computed personalized advisories.
- **Local Saved Advisories (`toolsStorageService.ts`)**: `saveAdvisoryItem` stores `SavedAdvisory` records in `AsyncStorage` scoped by `@krishiguard/tools_saved_advisories:${userId}` with `id` deduplication, `savedAt` timestamp, optional `farmId`, `cropId`, and `knowledgeVersion`.

## 2. Offline Limitations
- Live personalized STCR/soil-linked advisories (`POST /api/tools/treatment-recovery/advisory`) and confirmed MongoDB task creation (`POST /api/tools/treatment-recovery/follow-up-task`) require backend connectivity.
- Full on-device STCR/advisory calculation and background sync queue replay for saved treatment advisories remain pending.
