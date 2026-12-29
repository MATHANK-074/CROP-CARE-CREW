# CS2.4.1 — Independent Audit Report

**Date:** 2026-12-27  
**Scope:** Independent verification of CS2.4 suitability scoring, agricultural constraints, end-to-end MongoDB integration, offline behavior, and regression suites.

---

## 1. Scoring Audit (`cropSuitabilityScoringConfig.json`, `factorEvaluators.js`, `explanationAndRanking.js`)
- **Missing Factors Excluded:** `MISSING_FARM_DATA`, `MISSING_KB_EVIDENCE`, and `WEATHER_UNAVAILABLE` set `evaluated: false`, `score: null`, and are excluded from `evaluatedWeight`.
- **Independent Data Coverage:** `dataCoveragePct` is computed independently from `evaluatedWeight / totalConfiguredWeight * 100`.
- **Zero Evaluated Factors:** Returns `suitabilityScore: null` and `recommendationGroup: 'INSUFFICIENT_INFORMATION'`.
- **Partial Data Safeguard:** Missing `zone`, `sowingMonth`, `soilType`, `soilPh`, or `drainageCondition` (on drainage-sensitive crops) prevents `HIGHLY_SUITABLE` / `SUITABLE`.
- **Deterministic Ranking:** Stable sort by `groupPriority` -> `suitabilityScore` (desc) -> `dataCoveragePct` (desc) -> KB order.

## 2. Agricultural Constraint Audit & Defects Found
1. **Unverified Legacy pH Hard Rejection (Fixed):** When `cropKb.soil_ph.value` was `null` in `v1.0.0`, `evaluateSoilFactor` previously fell back to legacy `phMin..phMax` as a critical `SOIL_PH_INCOMPATIBLE` rejection. Fixed to emit a moderate warning unless `cropKb.soil_ph.value` is explicitly documented.
2. **Low Irrigation Constraint Over-Rejection (Fixed):** `turmeric` (`rainfed_or_irrigated` in KB) was previously marked `INADEQUATE_IRRIGATION` under `LOW` water without rainfall/cultivation-method evidence. Fixed so `LOW` water triggers `CONDITIONAL` risk unless the crop has no rainfed window AND has a documented high surface water requirement (`>= 1000 mm`).
3. **Rice Object-Shaped Water Requirement Bug (Fixed):** `rice` stores `surface_or_crop_water_requirement_mm.value` as `{ min: 1100, max: 1250, unit: "mm" }`. `evaluateWaterFactor` previously checked `typeof waterReq === 'number'`, missing `rice` (`1100-1250 mm`). Fixed to extract `waterReq.min`.

## 3. End-to-End Integration (`cropSuitabilityE2E.test.js`)
Verified isolated MongoDB + Express flow:
- `POST /api/tools/soil/analyze` (`ph: 6.5`) -> `POST /api/farms/:farmId/crop-recommendation` (`sourceModel: 'SoilTestRecord'`, `turmeric: 'HIGHLY_SUITABLE'`).
- Farm isolation (`farmA2` has no soil test -> `INSUFFICIENT_DATA`) and cross-user isolation (`404`).
- Recording a new alkaline soil test (`ph: 9.2`) updates `turmeric` to `NOT_RECOMMENDED_CONSTRAINTS` with `alternativeIntelligence.needsAlternatives: true`.

## 4. Regression & Typecheck Results
- `node --test tests/cropSuitabilityEngineV2.test.js`: **10/10 PASSED** (`CS_V2_EXIT=0`)
- `node --test tests/cropSuitability.test.js`: **22/22 PASSED** (`CS_V1_EXIT=0`)
- `node --test tests/cropKnowledge.test.js`: **14/14 PASSED** (`KB_EXIT=0`)
- `node tests/cropSuitabilityE2E.test.js`: **PASSED** (`E2E_EXIT=0`)
- `node tests/soilExpertEngine.test.js`: **7/7 PASSED** (`SOIL_EXPERT_EXIT=0`)
- `node tests/soilHealth.test.js`: **PASSED** (`SOIL_HEALTH_EXIT=0`)
- `npx tsc --noEmit` (`mobile app`): **`EXIT_CODE=0`** (verified in CS2.4; no mobile files modified in CS2.4.1).
