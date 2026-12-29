# 09 — Regression Test Report (FP2)

**Status:** `VERIFIED_WORKING`

## 1. Executed Suites (`node --test`)
- `server/tests/fp2FastapiE2E.test.js`: **3 passed, 0 failed** (Real Express -> FastAPI -> M05 -> MongoDB E2E)
- `server/tests/diseaseSymptomVerification.test.js`: **17 passed, 0 failed**
- `server/tests/pestIdentification.test.js`: **16 passed, 0 failed**
- `server/tests/treatmentRecovery.test.js`: **12 passed, 0 failed**
- `server/tests/cropRecovery.test.js`: **9 passed, 0 failed**
- `server/tests/nutrientDeficiency.test.js`: **9 passed, 0 failed** (KB + rule engine + live API)
- `server/tests/soilExpertEngine.test.js`: **7 passed, 0 failed**
- `server/tests/chatbotAttributeRelevance.test.js`: **45 passed, 0 failed**

## 2. Mobile TypeScript Check
- `npx tsc --noEmit` in `E:\CROP-CARE-CREW\mobile app`: exited with code `0` (`0` errors).
