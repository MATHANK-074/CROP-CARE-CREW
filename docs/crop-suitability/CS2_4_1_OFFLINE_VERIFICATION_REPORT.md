# CS2.4.1 — Offline Functionality Verification Report

**Date:** 2026-12-27

## 1. Engine Operation Without LLM APIs — **VERIFIED**
- `tnCropRecommendationEngine.js`, `cropKnowledgeService.js`, `factorEvaluators.js`, `constraintEvaluator.js`, and `explanationAndRanking.js` have **zero** calls to Gemini, Groq, OpenAI, or any external AI API.
- Verified by `cropSuitabilityEngineV2.test.js` (`10/10` passed) and `cropKnowledge.test.js` (`14/14` passed) with no AI API keys or network calls.

## 2. Backend Operation Without Internet — **VERIFIED**
- `krishiguard_crop_knowledge_v1.json`, `cropSuitabilityScoringConfig.json`, `tnBatch1Crops.json`, and `DISTRICT_AGRO_CLIMATIC_MAPPING.json` are bundled locally on disk.
- `POST /api/farms/:farmId/crop-recommendation` reads only local MongoDB (`FarmPlot`, `SoilTestRecord`, `SoilReport`) and local JSON files — zero outbound internet requests.

## 3. Mobile Application Operation Without Backend Connectivity — **PARTIALLY SUPPORTED (LIMITATION)**
- **Available Offline on Mobile:**
  - Previously saved crop suitability assessments (`getSavedSuitabilityAssessments` in `AsyncStorage`).
  - Cached soil test records (`listFarmSoilTests` local cache), cached weather (`getCachedFarmWeather` with freshness timestamp), and Crop Atlas (`CROP_CATALOGUE`).
- **Unavailable Offline on Mobile (Documented Limitation):**
  - Running a **new** crop suitability calculation (`runCropSuitabilityAssessment` in `mobile app/services/cropSuitabilityService.ts`) requires connectivity to the Express backend (`POST /api/farms/:farmId/crop-recommendation`).
  - There is currently no duplicate TypeScript copy of the CS2.4 scoring engine on the mobile client; offline requests fail cleanly with an explicit connection error rather than fabricating recommendations.
