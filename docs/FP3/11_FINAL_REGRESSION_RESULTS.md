# 11 — Final Regression Results (FP3)

## 1. `server/tests/*.test.js` (74 Suites)
- **Passed:** **73 / 74**
  - Baseline `68/74` passed + `5` newly fixed suites passed (`cattleCareTaskGeneration.test.js`, `cd1_1_scope.test.js`, `marketIngestionService.test.js`, `marketNormalizationService.test.js`, `marketQueryService.test.js`).
  - Re-run after final `intentClassifier.js` edit: `chatbotIntentContextFix.test.js` (`25/25`), `chatbotAttributeRelevance.test.js` (`45/45`), `ai4ChatbotIntelligence.test.js` (`5/5`), `ai7LiveAndMemory.test.js` (`14/14`), `marketDistrictScoping.test.js` (`9/9`) all passed.
- **Partial / External-Dependent Failure (1 / 74):**
  - `marketRefreshE2E.test.js`: Mocked unit checks (tests 1–3) pass; live concurrent `POST /api/market/refresh` (`127.0.0.1:5001`) returned `500` on one concurrent request while the background `data.gov.in` market sync (`isRunning: true`) was already running.
- **Mobile TypeScript:** `npx tsc --noEmit` in `mobile app/` exited with code `0` (`0` errors).
- **Python Unit Tests (`models/`):** `12/19` passed; `7/19` failed due to outdated pre-CD1.1/pre-Mesabo `rice`/`M01`/`M02` expectations in `test_disease_api_v2.py` and `test_crop_router.py`.
