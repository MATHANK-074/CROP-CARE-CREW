# CS2.3 — Evidence-Based Crop Knowledge Base Integration Report

**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  
**Dataset Status:** `research_seed_requires_local_agronomist_validation` (`schema_version: 1.0.0`)

---

## 1. Files Created & Modified
- **Created:**
  - [krishiguard_crop_knowledge_v1.json](file:///e:/CROP-CARE-CREW/server/data/crops/krishiguard_crop_knowledge_v1.json) — Installed 12-crop Tamil Nadu evidence-based knowledge base with 22 authoritative sources.
  - [cropKnowledgeService.js](file:///e:/CROP-CARE-CREW/server/services/cropKnowledgeService.js) — Reusable offline-first knowledge retrieval & validation service.
  - [cropKnowledge.test.js](file:///e:/CROP-CARE-CREW/server/tests/cropKnowledge.test.js) — 14-test automated validation & integration suite.
- **Modified:**
  - [tnCropRecommendations.js](file:///e:/CROP-CARE-CREW/server/routes/tnCropRecommendations.js) — Added read-only endpoints `GET /api/crops/knowledge/coverage` and `GET /api/crops/:cropId/knowledge` while preserving `POST /api/farms/:farmId/crop-recommendation`, `GET /api/crops/supported`, and `GET /api/crops/:cropId/details` unchanged.

## 2. Crops & Evidence Sources Integrated
- **12 Independent Crop Records (no merged millets):**
  `turmeric`, `sugarcane`, `groundnut`, `rice`, `maize`, `sorghum`, `pearl_millet`, `finger_millet`, `little_millet`, `foxtail_millet`, `kodo_millet`, `barnyard_millet`.
- **22 Verified Sources:** Tamil Nadu Agricultural University (TNAU Agritech), TNAU / Tamil Nadu Directorate of Agriculture (Crop Production Guide 2020), ICAR-IIMR (`Millets_chalisa`, `GAP-English.pdf`), and Government of India PPQS (`ipm_pop-turmeric.pdf`). All `source_ids` validate cleanly against `sources` (`invalidSourceIds: []`).

## 3. Service Methods & Offline Architecture
`cropKnowledgeService.js` operates 100% locally from `krishiguard_crop_knowledge_v1.json` (no network requests, no Gemini/Groq/LLM dependencies) and provides:
- `getAllCrops()`, `getCropById(cropId)`, `getCropByAlias(alias)` (English, Tamil, scientific, and local names)
- `getCropVarieties(cropId)`, `getCropSeason(cropId, { district, waterRegime })`, `getCropEvidence(cropId)`, `getCropRequirements(cropId)`
- `getKnowledgeCoverage()`, `validateKnowledgeBase()`

## 4. Soil, Climate & Legacy Preservation
- Strictly preserves `null` for missing agricultural evidence (never converted to `0`).
- Strictly separates `soil_available_npk` (all `null`) from informational `fertilizer_dose_npk` (`sorghum`, `foxtail_millet` only; never used for automatic prescriptions).
- Preserves legacy `server/data/tnBatch1Crops.json` and CS2.1/CS2.2 recommendation logic untouched (CS2.4 scoring changes not started).

## 5. Verification Results
- `node --test tests/cropKnowledge.test.js`: **14/14 PASSED** (`KB_TEST_EXIT=0`)
- `node --test tests/cropSuitability.test.js`: **22/22 PASSED** (`CS_TEST_EXIT=0`)
- `node tests/soilHealth.test.js`: **PASSED** (`SOIL_HEALTH_EXIT=0`)
- `node tests/soilExpertEngine.test.js`: **7/7 PASSED** (`SOIL_EXPERT_EXIT=0`)
- `validateKnowledgeBase()`: `valid: true`, `errors: []`, `warnings: 1` (`foxtail_millet` `conflicting_season_evidence`)

## 6. Readiness for CS2.4
Ready for **CS2.4** pending user approval and local agronomist validation of the research seed dataset. Not declared production-ready until CS2.4 scoring integration and agronomic sign-off are completed.
