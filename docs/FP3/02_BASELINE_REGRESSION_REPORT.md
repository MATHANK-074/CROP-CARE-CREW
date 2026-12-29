# 02 — Baseline Regression Report (FP3)

## 1. Baseline `server/tests/*.test.js` (74 Suites)
- **Passed at Baseline:** **68 / 74**
  - `65 / 65` non-9 suites passed (`0` failures).
  - `3 / 9` previously failing suites already passed at baseline:
    - `agriRag.test.js` (`7,120 ms`)
    - `cropRecovery.test.js` (`20,223 ms`)
    - `nutrientDeficiency.test.js` (`2,554 ms`)
- **Failed at Baseline:** **6 / 74**
  1. `cattleCareTaskGeneration.test.js` (`400 !== 200` at line 167)
  2. `cd1_1_scope.test.js` (`RC=1` when run with `DISEASE_AI_PROVIDER=mesabo`)
  3. `marketIngestionService.test.js` (`'INR/kg' !== 'unverified'` & `124 !== 12400`)
  4. `marketNormalizationService.test.js` (`'INR/kg' !== 'unverified'` & `124 !== 12400`)
  5. `marketQueryService.test.js` (`comparisonLimited`: `false !== true`)
  6. `marketRefreshE2E.test.js` (hardcoded IP `10.94.181.212:5001` & hardcoded date `'2026-12-26'`)

## 2. Baseline Python Unit Tests
- `models/api/test_disease_api_v2.py` + `models/router/test_crop_router.py` + `models/knowledge/test_knowledge_engine.py`: **12 passed, 7 failed** (all 7 failures in `test_disease_api_v2.py` and `test_crop_router.py` stem from outdated `rice`/`M01`/`M02` routing expectations removed in CD1.1/Mesabo restoration).
