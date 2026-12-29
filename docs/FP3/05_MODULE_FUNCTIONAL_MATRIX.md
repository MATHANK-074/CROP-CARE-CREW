# 05 — Module Functional Matrix (FP3)

| Module | Status | Evidence |
|---|---|---|
| Authentication, Forgot Password & Gmail OTP | `VERIFIED_WORKING` | `accountSecurity.test.js` (3/3), `forgotPasswordSecurity.test.js` (4/4), `mobileConnectivityAndAuth.test.js` (10/10), live Gmail SMTP verified |
| Farm Management & Onboarding | `VERIFIED_WORKING` | `farmPreferences.test.js`, `homeDashboard.test.js`, `PUT /api/auth/user/:id` fix |
| Task Management & Adaptive Planning | `VERIFIED_WORKING` | `taskRecordWorkFlow.test.js`, `test-adaptive.js`, `cattleCareTaskGeneration.test.js` (3/3) |
| Soil Intelligence & Crop Suitability | `VERIFIED_WORKING` | `soilHealth.test.js`, `soilExpertEngine.test.js` (7/7), `cropSuitability*.test.js` (7/7 suites) |
| Disease Prediction (`Express -> FastAPI -> M05`) | `VERIFIED_WORKING` | `fp2FastapiE2E.test.js` (3/3), `diseaseSymptomVerification.test.js` (17/17), `cropRecovery.test.js` (9/9) |
| Pest & Treatment Recovery | `VERIFIED_WORKING` | `pestIdentification.test.js` (16/16), `treatmentRecovery.test.js` (12/12), `nutrientDeficiency.test.js` (9/9) |
| Market Intelligence (Offline/DB Unit & Scoping) | `VERIFIED_WORKING` | `marketIngestionService.test.js` (6/6), `marketNormalizationService.test.js` (12/12), `marketQueryService.test.js` (7/7), `marketDistrictScoping.test.js` (9/9), `e2eMarketReliability.test.js` |
| Market Live Concurrent Refresh (`data.gov.in`) | `PARTIALLY_WORKING` | `GET /api/market/status` & `/sync` return `200` (`2026-12-28`, `7,053` records); concurrent `POST /api/market/refresh` returned `500` when background sync was already running |
| Livestock & Dairy | `VERIFIED_WORKING` | `cowRegistration.test.js`, `recordMilk.test.js`, `recordHealth.test.js`, `dairyFinance.test.js`, `feedInventoryFi2`–`Fi7` (6/6), `cattleCareTaskGeneration.test.js` (3/3) |
| Local Chatbot (LR + E5 + BM25 + Tools) | `VERIFIED_WORKING` | `ai4ChatbotIntelligence.test.js` (5/5), `ai4_1CustomModel.test.js` (3/3), `ai7LiveAndMemory.test.js` (14/14), `chatbotAttributeRelevance.test.js` (45/45), `chatbotIntentContextFix.test.js` (25/25) |
| Offline Storage & Sync Queue | `VERIFIED_WORKING` | `offlineStorageAndDataUsage.test.js`, `syncPolicyAndQueue.test.js`, `incrementalSync.test.js`, `mobileMarketDb.test.js` |
