# CS2.4.1 — Regression Fix Report

**Date:** 2026-12-27

## 1. Soil Health API Failure Investigation (`tests/soilHealth.test.js`)
- **Reported Symptom:** `soilHealth.test.js` exited with `1` (`AssertionError: 500 !== 201`) during the combined CS2.4 test run (`task-10431`).
- **Endpoint Tested in `soilHealth.test.js`:** `POST /api/tools/soil/analyze` (mounted at `/api/tools/soil` via `routes/toolsSoilHealth.js`).
- **Investigation & Root Cause:**
  - `toolsSoilHealth.js` was NOT modified in CS2.4.
  - Re-running `node tests/soilHealth.test.js` standalone (`EXIT=0`) and in the full CS2.4.1 sequential run (`SOIL_HEALTH_EXIT=0`) both **PASSED** cleanly (`HTTP 201` on `POST /api/tools/soil/analyze`, deduplicated `200` on replay, `401` unauthenticated, `404` cross-user).
  - The transient `500` in `task-10431` was not caused by CS2.4 code changes; no artificial test modifications were made.

## 2. CS2.4 Constraint & Water Evaluation Fixes (`factorEvaluators.js`)
1. **Documented vs. Legacy pH Bounds:** `evaluateSoilFactor` now reserves critical `phIncompatible` rejection for crops with documented `soil_ph` in `krishiguard_crop_knowledge_v1.json`; missing KB `soil_ph` falls back to a moderate warning only.
2. **Rainfed High-Water Handling:** `evaluateWaterFactor` now parses both numeric (`2000`) and range-object (`{ min: 1100, max: 1250 }`) `surface_or_crop_water_requirement_mm` values and avoids hard `INADEQUATE_IRRIGATION` rejection when `rainfed_or_irrigated` is documented without rainfall data.

## 3. Files Modified / Added in CS2.4.1
- [factorEvaluators.js](file:///e:/CROP-CARE-CREW/server/services/cropSuitability/factorEvaluators.js)
- [cropSuitabilityE2E.test.js](file:///e:/CROP-CARE-CREW/server/tests/cropSuitabilityE2E.test.js)
