# TR3 — Advisory Engine Architecture

## 1. Deterministic Advisory Pipeline
`treatmentRecoveryAdvisoryService.js` exposes `generateTreatmentAdvisory(params)` which dispatches by `advisoryType`:
1. `DISEASE_RECOVERY` -> `generateDiseaseRecoveryAdvisory`
2. `CHEMICAL_FERTILIZER` -> `generateChemicalFertilizerAdvisory`
3. `ORGANIC_FERTILIZER` -> `generateOrganicFertilizerAdvisory`
4. `CROP_PROTECTION` -> `generateCropProtectionAdvisory`

## 2. Standard Response Contract
Each advisory returns:
- `knowledgeVersion`: `'tr_unified_v1.0.0'`
- `advisoryType`
- `cropId`
- `verificationStatus` (`AI_SCREENED_SUSPECTED`, `AMBIGUOUS_EXPERT_CONFIRMATION_REQUIRED`, `INSUFFICIENT_EVIDENCE`, `PENDING_LABEL_REVIEW`, etc.)
- `recommendations` (structured, domain-specific guidance)
- `reasoning` (deterministic explanation array)
- `evidenceSources`
- `missingInformation`
- `safetyLimitations`
- `suggestedFollowUpTasks`

## 3. Confirmed Follow-Up Task Safety
`POST /api/tools/treatment-recovery/follow-up-task` requires:
- Explicit farmer confirmation (`confirmed === true`)
- Authenticated `FarmPlot` ownership (`FarmPlot.findOne({ farmId, userId })`)
- Rejection of automatic chemical spray task titles/categories
- Deduplication against existing pending/in-progress `Task` records for the same farm and title
