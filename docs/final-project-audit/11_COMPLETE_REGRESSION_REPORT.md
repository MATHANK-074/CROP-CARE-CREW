# 11 — Complete Regression Report

## 1. Backend Regression Summary (`server/tests/*.test.js` — 69 Suites)
- **Passed**: `61` (including `agriRag.test.js` fixed via route-level farm ownership check in `routes/agriAssistant.js`, plus all AI1/AI3/AI4/AI5/AI6/AI7, soil, pest, treatmentRecovery, suitability, auth, sync, and core livestock/market suites).
- **Remaining 8 Failing Suites (Exact Causes)**:
  1. `cattleCareTaskGeneration.test.js`: `400 !== 200` at line 167.
  2. `cd1_1_scope.test.js`: pre-Mesabo M05 restoration scope assertion.
  3. `cropRecovery.test.js`: requires pre-seeded `CultivationCycle` in connected DB (`Requires at least one active cultivation cycle in DB`).
  4. `nutrientDeficiency.test.js`: requires pre-seeded `SoilTestRecord` in connected DB (`Cannot read properties of null (reading 'userId')`).
  5. `marketIngestionService.test.js`: legacy unit expectation (`actual: 'INR/kg', expected: 'unverified'`).
  6. `marketNormalizationService.test.js`: legacy unit expectation (`actual: 'INR/kg', expected: 'unverified'`).
  7. `marketQueryService.test.js`: legacy unit assertion (`actual: false, expected: true`).
  8. `marketRefreshE2E.test.js`: hardcoded date assertion (`actual: '2026-12-28', expected: '2026-12-26'`).

## 2. Mobile TypeScript & Live E2E
- `npx tsc --noEmit` (`mobile app/`): **exited with code 0** (0 errors).
- `ai6LiveE2E.test.js` (`24/24`), `ai7LiveAndMemory.test.js` (`14/14`), `ai7_1_real_ui_e2e.mjs` (Expo Web + Express + local MongoDB + Open-Meteo), and FastAPI `disease_api_v2:app` (`M05` `/predict` `200`) all passed.
