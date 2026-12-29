# TR1 — Combined Treatment & Crop Recovery Functional Audit

**Audit Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  
**Scope:** Read-only audit of Disease Recovery Advisory, Chemical Fertilizer Guide, Organic Fertilizer Guide, and Crop Protection Advisory (post TR-UI V1).

---

## 1. Executive Summary
All four modules have clean, offline-ready photographic UIs (`TR-UI V1`) and pass TypeScript & backend regression suites (`cropRecovery.test.js`: `9/9`, `pestIdentification.test.js`: `16/16`, `soilExpertEngine.test.js`: `7/7`). However, the four entry screens are currently **informational directories / static catalogues** rather than personalized, farm-connected decision engines:

1. **Disease Recovery Advisory (`disease-recovery.tsx`):** Static 10-record directory over `DISEASE_ADVISORIES` (`toolsReferences.ts`). `disease-result.tsx` navigates to `/tools/disease-recovery` without passing `cropId` or `diseaseId`; personalized farm recovery tracking lives separately in `/tools/recovery-monitoring` (`toolsRecovery.js`).
2. **Chemical Fertilizer Guide (`chemical-fertilizers.tsx`):** Static 30-record catalogue (`CHEMICAL_FERTILIZERS` in `fertilizerCatalogue.ts`). **"Use my soil report"** redirects to `/tools/soil-health`; personalized STCR NPK dosage calculation is not yet enabled (`tnFertilizerEngine.js` returns `planAvailable: false`).
3. **Organic Fertilizer Guide (`organic-fertilizers.tsx`):** Static 15-record catalogue (`ORGANIC_FERTILIZERS` in `fertilizerCatalogue.ts`). **"Choose for my crop"** opens `/tools/fertilizer-assessment?mode=ORGANIC`, which returns `GENERAL_GUIDANCE_ONLY` (`planAvailable: false`) rather than crop-specific organic dosage plans.
4. **Crop Protection Advisory (`crop-protection.tsx`):** Tapping **Cultural control**, **Biological control**, or **Chemical options** passes `focus` to `/tools/crop-protection-overview`, **but `crop-protection-overview.tsx` ignores `params.focus`** and renders the same unfiltered overview (`overview | preventive | stage_care`). All 10 protection references have `chemicalGuidanceStatus: 'verified_pending_label_review'`.

## 2. Backend & Typecheck Verification
- `node tests/cropRecovery.test.js`: **9/9 PASSED** (`RECOVERY_EXIT=0`)
- `node tests/pestIdentification.test.js`: **16/16 PASSED** (`PEST_EXIT=0`)
- `node tests/soilExpertEngine.test.js`: **7/7 PASSED** (`SOIL_EXPERT_EXIT=0`)
- `npx tsc --noEmit` (`mobile app`): Verified (`TSC_EXIT=0` in TR-UI V1; re-running in `task-10604`).
- **Pending Runtime UI Screenshots:** Live mobile screenshots on small/large viewports and physical Android devices remain pending manual verification.
