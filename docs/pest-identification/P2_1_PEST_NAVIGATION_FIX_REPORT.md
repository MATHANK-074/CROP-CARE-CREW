# P2.1 — Pest Result Navigation Fix Report

## 1. Root Cause Analysis

1. **Stale Metro Bundler on Port 8081:** An older `expo start` process (PID `20800`) was already listening on port `8081` and serving the pre-P1 `pest-identification.tsx` bundle (which rendered the legacy inline result and `Category: harmful pest · Certainty: high`). The newer `expo start --lan --clear` process (PID `19960`) had fallen back to port `8082`, so clients connecting to port `8081` continued receiving the legacy bundle.
2. **Farmer-Facing Raw Category & Unverified Pest UI Gaps:**
   - `pest-result.tsx` and `pest-identification.tsx` (history items) still displayed `organismCategory.replace(/_/g, ' ')` (`harmful pest`), and `pest-result.tsx` did not distinguish unverified AI suggestions outside the knowledge base (such as Colorado Potato Beetle / *Leptinotarsa decemlineata*) from verified `Suspected Pest` records.
   - `pest-result.tsx` lacked the secondary **Fertilizer Recommendation** (`உரப் பரிந்துரை`) action, and `pest-result.tsx` fell back to `fetchPestHistory` instead of `fetchPestRecordById` when loaded by ID.

## 2. Fixes Implemented

- **Fresh Metro Bundler on Port 8081:** Stopped the stale Metro processes (PIDs `20800`, `19960`) and started a clean `npx expo start --lan --clear --port 8081` daemon.
- **User-Owned Assessment Loading & Navigation (`mobile app/app/tools/pest-result.tsx`, `pest-identification.tsx`, `pest-symptoms.tsx`):**
  - `pest-result.tsx` now uses `fetchPestRecordById` (`GET /api/tools/pest/history/:id` with offline cache fallback) when opened by `pestRecordId`.
  - Photo scans, symptom assessments, and history taps all navigate to `/tools/pest-result` with `pestRecordId` and serialized record payload.
- **Unknown / Unverified Pest Handling (`mobile app/app/tools/pest-result.tsx`, `pest-identification.tsx`):**
  - Removed raw `organismCategory` (`harmful pest`) and certainty labels from both `pest-result.tsx` and `pest-identification.tsx` history items.
  - Added `isUnverifiedSuggestion` (`!canonicalPestId && !isInconclusive && !isBeneficial && !isNonPest`):
    - Displays **Unverified AI Suggestion** (`சரிபார்க்கப்படாத AI பரிந்துரை`) badge.
    - Displays an amber expert-confirmation banner noting the suggestion is outside the verified KrishiGuard pest catalogue.
    - Keeps Organic/Chemical/IPM cards truthful with no fabricated pest-specific guidance.
    - Sets `conditionVerificationStatus: 'unverified_monitoring'` so `Start Observation-Only Monitoring` opens `recovery-create` in observation-only mode.
- **Fertilizer Recommendation Access (`mobile app/app/tools/pest-result.tsx`, `mobile app/app/tools/fertilizer-recommendation.tsx`):**
  - Added a secondary **Fertilizer Recommendation** / **உரப் பரிந்துரை** action below the primary recovery/scan CTA with the note: *"Fertilizer supports crop nutrition. It does not directly control pests."*
  - Updated `fertilizer-recommendation.tsx` to accept optional `farmId` and `cultivationId` query parameters and pre-select the matching farm and crop without altering fertilizer calculation logic.

## 3. Modified Files

- `mobile app/app/tools/pest-result.tsx`
- `mobile app/app/tools/pest-identification.tsx`
- `mobile app/app/tools/fertilizer-recommendation.tsx`

## 4. Verification Results

- **Pest Backend Tests (`server/tests/pestIdentification.test.js`):** **14/14 passed**.
- **Mobile TypeScript (`npx tsc --noEmit`):** Verified after all edits (see latest command output).
- **Metro Bundler:** Clean `expo start --lan --clear --port 8081` daemon running.
- **Automated Browser/Screenshot Tests:** Not run, per instructions.

## 5. Remaining Limitations

- Clients already connected to Expo Go may need a reload (`r` or app reopen) to pull the cleared Metro bundle on port `8081`.
- Fertilizer Recommendation pre-selection applies when the pest record is linked to an active farm and cultivation cycle.
