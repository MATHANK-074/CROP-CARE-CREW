# CD1.1 — Crop Disease AI V3 Scope Migration Report

**Date:** 2026-12-27  
**Status:** Completed (Pending Approval for CD2 — Dataset Research and Collection)

## 1. Previous vs. Approved New Crop Scope
- **Previous Disease Scope**: 31+ mixed crops from `M01`–`M05`, `M11`, `M12` + `Onion`, `Garlic`, `Carrot`, `Turmeric`.
- **Approved V3 Disease Scope (6 Crops)**:
  1. `tomato` — **Tomato / தக்காளி** (*Solanum lycopersicum*)
  2. `potato` — **Potato / உருளைக்கிழங்கு** (*Solanum tuberosum*)
  3. `chilli` — **Chilli / மிளகாய்** (*Capsicum annuum*)
  4. `brinjal` — **Brinjal / கத்தரிக்காய்** (*Solanum melongena*)
  5. `okra` — **Okra / வெண்டைக்காய்** (*Abelmoschus esculentus*)
  6. `cassava` — **Cassava / மரவள்ளிக்கிழங்கு** (*Manihot esculenta*)
- **Removed from Active Disease Detection**: `onion`, `garlic`, `carrot`, `turmeric` (preserved untouched in My Farm, Market Intelligence, Crop Atlas, Soil Advisory, cultivation history, and farm tasks).

## 2. Updated Registry & Removed Active References
- Created authoritative V3 registry: `models/disease_v3_crop_registry.json`.
- Updated FastAPI `/api/v2/disease/supported-crops` (`models/api/disease_api_v2.py`) to serve strictly the 6 V3 crops with accurate readiness flags (`localInferenceAvailable: false`).
- Updated `models/router/crop_router.py`, `server/services/toolsDiseaseService.js`, `server/routes/toolsDisease.js`, `mobile app/services/toolsDiseaseService.ts`, and `mobile app/app/tools/disease-prediction.tsx` to exclude `onion`, `garlic`, `carrot`, and `turmeric` from new disease scans.

## 3. Retained & Archived Models (No Weights Deleted)
- **Retained in `models/model_registry.json` (Benchmark / Fix Only)**:
  - `M04` (`agromind_nfnet_f1`, 495.32 MB) — `BENCHMARK_ONLY`
  - `M05` (`mesabo_resnet50`, 90.22 MB) — `BENCHMARK_ONLY` (`gatekeeper_enabled: false`; mandatory cross-crop gatekeeper disabled)
  - `M12` (`potato_convnext`, 94.37 MB) — `REQUIRES_PREPROCESSING_FIX`
- **Archived in `models/model_registry_archived.json` (Excluded from Automatic Loading)**:
  - `M01` (`groundnut_resnet50`, 46.99 MB), `M02` (`rice_efficientnet_b0`, 15.57 MB), `M03` (`agriculture_vit`, 21.11 MB), `M11` (`cucumber_convnext`, 94.38 MB) — `RETIRED_OUT_OF_SCOPE`
  - `M06`–`M09` — `RETIRED_OUT_OF_SCOPE` / `BLOCKED`
- **Total Local Model Folder Disk Usage**: ~858 MB across `models/` (`agricultural_intelligence` 0.14 MB, `agriculture_vit` 21.11 MB, `agromind_nfnet_f1` 495.32 MB, `cucumber_convnext` 94.38 MB, `groundnut_resnet50` 46.99 MB, `mesabo_resnet50` 90.22 MB, `potato_convnext` 94.37 MB, `rice_efficientnet_b0` 15.57 MB). No weight files were deleted.

## 4. Historical Data & Gemini Migration Status
- **Historical Data**: `CropDiagnosis` MongoDB records, `GET /api/tools/disease/history`, `disease-result.tsx`, `prediction-history.tsx`, and `CD1_EXISTING_MODEL_AUDIT_REPORT.md` remain untouched and readable.
- **Gemini Migration Boundary**: `DISEASE_AI_PROVIDER=gemini` remains active for the 6 approved V3 crops during migration; `toolsPest.js` and `chat.js` were not modified. Target V3 architecture will remove Gemini dependency once local models are trained and validated.

## 5. Verification Results
- `python -m models.tests.test_cd1_1_scope`: **Passed**
- `node server/tests/cd1_1_scope.test.js`: **Passed**
- `npx tsc --noEmit` (`mobile app`): **0 errors**

## 6. Remaining Limitations
- `Chilli`, `Brinjal`, `Okra`, and `Cassava` have no local trained V3 models yet (`NOT_TRAINED`); `Tomato` and `Potato` local models remain unvalidated (`BENCHMARK_ONLY` / `REQUIRES_PREPROCESSING_FIX`).
- Ready for **CD2 — Dataset Research and Collection** upon approval.
