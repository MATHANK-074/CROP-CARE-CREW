# TR1 — Prioritized Implementation Plan (For TR2 Approval)

## P1 — Broken Integrations & Primary Farmer Workflows
1. **Wire `params.focus` in `crop-protection-overview.tsx` (`cultural | biological | chemical`):**
   - *Root Cause:* `crop-protection.tsx` passes `focus`, but `crop-protection-overview.tsx` ignores it and renders the default overview tab.
   - *Fix:* Read `params.focus` and filter/scroll or switch to the corresponding cultural, biological, or chemical safety view. *(Effort: Small)*
2. **Pass `cropId` & `diseaseId` from `disease-result.tsx` to `disease-recovery.tsx`:**
   - *Root Cause:* `disease-result.tsx:637` pushes `/tools/disease-recovery` with no params.
   - *Fix:* Pass `cropId` and `diseaseId` so `disease-recovery.tsx` pre-selects the crop and auto-expands the matching recovery plan. *(Effort: Small)*

## P2 — Knowledge Gaps & Personalized Advisory Connections
3. **Connect `Use my soil report` to Soil-Test-Aware Fertilizer Summary:**
   - *Root Cause:* Redirects to `/tools/soil-health` without carrying fertilizer context; `tnFertilizerEngine.js` lacks verified STCR equations.
   - *Fix:* Add verified TNAU STCR crop-soil equations in TR2/FR2. *(Effort: Large)*
4. **Expand Verified `DISEASE_ADVISORIES` & Label-Verified `CROP_PROTECTION_REFERENCES`:**
   - *Root Cause:* Only 10 static entries each; all 10 protection refs are `verified_pending_label_review`.
   - *Fix:* Expand with CIB&RC / TNAU label-verified data and offline pest V2 caching. *(Effort: Large)*

## P3 — Optional Enhancements
5. **Runtime Device Screenshot Verification:** Capture small/large Android and Tamil layout screenshots once Expo/Express servers are running. *(Effort: Small)*
