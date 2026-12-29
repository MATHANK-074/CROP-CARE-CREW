# 01 — Complete Feature Matrix

| Module / Feature | Classification | Evidence |
|---|---|---|
| Authentication & Session Gate | `VERIFIED_WORKING` | `accountSecurity.test.js`, `mobileConnectivityAndAuth.test.js`, Expo Web login -> `/post-auth` -> `/home` |
| Home Dashboard & Weather | `VERIFIED_WORKING` | `homeDashboard.test.js`, live Open-Meteo `200`, `fp1_ui_matrix.mjs` (`0` errors) |
| My Farm & Crop Lifecycle | `VERIFIED_WORKING` | `cropKnowledge.test.js`, `fp1_ui_matrix.mjs` (`/my-farm`), `ai6LiveE2E.test.js` |
| Farm Task Management | `VERIFIED_WORKING` | `taskRecordWorkFlow.test.js`, `notificationsSystem.test.js`, `TasksScreen` undefined guard fixed (`fp1_ui_matrix.mjs`) |
| Market Intelligence | `PARTIALLY_WORKING` | `marketFreshnessPipeline.test.js`, `marketSchedulerService.test.js`, `marketComparisonEngine.test.js` passed; 4 legacy market unit tests (`marketIngestionService`, `marketNormalizationService`, `marketQueryService`, `marketRefreshE2E`) failed on updated `'INR/kg'` / `'2026-12-28'` expectations |
| Livestock & Dairy Finance | `PARTIALLY_WORKING` | 15 livestock/dairy/feed tests passed; `cattleCareTaskGeneration.test.js` failed (`400 !== 200` on line 167) |
| Disease & Pest AI (Mesabo M05 + FastAPI) | `BLOCKED_BY_EXTERNAL_DEPENDENCY` | Weights present in `models/mesabo_resnet50/model.safetensors`, `pestIdentification.test.js` & `diseaseSymptomVerification.test.js` passed, but FastAPI `:8000` was not running during audit |
| Soil Health & Crop Suitability | `VERIFIED_WORKING` | `soilExpertEngine.test.js`, `soilHealth.test.js`, all 7 `cropSuitability*.test.js` passed |
| Treatment & Crop Recovery | `PARTIALLY_WORKING` | `treatmentRecovery.test.js` (12/12) passed; `cropRecovery.test.js` & `nutrientDeficiency.test.js` failed without `MONGO_URI` env var |
| Local Floating Chatbot (AI4–AI7.1) | `VERIFIED_WORKING` | `ai7LiveAndMemory.test.js` (14/14), `ai6LiveE2E.test.js` (24/24), `ai5LiveIntegration.test.js` (27/27), real UI-to-backend E2E (`ai7_1_real_ui_e2e.mjs`), `Recall@5 = 100%`, `wrongCropTop5 = 0` |
| Offline-First & Sync Queue | `VERIFIED_WORKING` | `offlineStorageAndDataUsage.test.js`, `syncPolicyAndQueue.test.js`, `incrementalSync.test.js` passed |
| Physical Android Device Runtime | `NOT_IMPLEMENTED` / `NOT_RUN` | `ADB_NOT_FOUND`; verified on Expo Web via headless Chrome CDP only |
