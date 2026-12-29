# 04 — Backend Bug Fix Report (FP3)

1. **`server/services/assistant/intentClassifier.js`**:
   - Updated `crop_duration_ambiguous` regex from `(?:after)` to `(?:after|since)` so `"How many days since potato cultivation?"` clarifies personal crop age vs general harvest duration instead of returning soil pH.
2. **`server/tests/cattleCareTaskGeneration.test.js`**:
   - Selected a non-mandatory routine cattle task and passed `routineCheck: true` to `/confirm-activity`, preserving the mandatory activity record safeguard.
3. **`server/tests/cd1_1_scope.test.js`**:
   - Set `process.env.DISEASE_AI_PROVIDER = 'gemini'` before loading `toolsDiseaseService` to test the CD1.1 6-crop V3 scope deterministically.
4. **`server/tests/marketIngestionService.test.js`, `marketNormalizationService.test.js`, `marketQueryService.test.js`**:
   - Updated outdated `'unverified'` / quintal assertions to match the verified `marketUnitRegistry` contract (`priceUnit: 'INR/kg'`, `unitVerified: true`, `comparisonLimited: false`).
5. **`server/tests/marketRefreshE2E.test.js`**:
   - Replaced hardcoded `10.94.181.212:5001` with `process.env.TEST_BACKEND_URL || 'http://127.0.0.1:5001'` and replaced hardcoded `'2026-12-26'` with dynamic `statusRes.body.latestSourceMarketDate`.
