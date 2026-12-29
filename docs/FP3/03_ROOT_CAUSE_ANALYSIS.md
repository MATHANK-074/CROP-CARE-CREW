# 03 — Root Cause Analysis (FP3)

| Suite / Component | Classification | Root Cause |
|---|---|---|
| `cattleCareTaskGeneration.test.js` | Test data defect | `Task.findOne` picked a mandatory cattle activity task and called `/confirm-activity` without `routineCheck: true` or a linked activity record (`farmTaskEngine.js` intentionally rejects with `400`). |
| `cd1_1_scope.test.js` | Missing environment configuration | Tested CD1.1 6-crop V3 scope (`DISEASE_AI_PROVIDER=gemini`) without setting `DISEASE_AI_PROVIDER='gemini'`, so default `mesabo` 14-crop scope was active. |
| `marketIngestionService.test.js` | Outdated test expectation | Expected `'unverified'` and raw quintal numbers (`12400`), whereas `marketUnitRegistry.js` verifies and normalizes AGMARKNET `INR/quintal` → `INR/kg` (`124`). |
| `marketNormalizationService.test.js` | Outdated test expectation | Same `marketUnitRegistry.js` `INR/quintal` → `INR/kg` normalization (`12400` → `124`, `3500.5` → `35.01`). |
| `marketQueryService.test.js` | Outdated test expectation | Expected `comparisonLimited: true` (`UNVERIFIED_PRICE_UNIT`) for Turmeric records now verified as `INR/kg`. |
| `marketRefreshE2E.test.js` | Test data defect + external dependency | Hardcoded old hotspot IP `10.94.181.212:5001` and hardcoded date `'2026-12-26'`; concurrent live `POST /api/market/refresh` also hit `500` when background sync (`isRunning: true`) was active against `data.gov.in`. |
| `intentClassifier.js` (`"How many days since potato cultivation?"`) | Actual functional defect | `crop_duration_ambiguous` matched `days after ... cultivation` but missed `days since ... cultivation`, routing to `crop_cultivation` (soil pH). |
| Python `test_disease_api_v2.py` & `test_crop_router.py` (7 failures) | Outdated test expectation | Legacy pre-CD1.1 tests expect `rice`, `M01`, `M02`, and pre-cross-crop-mapping `CROP_MISMATCH`. |
