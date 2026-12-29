# KrishiGuard — Smart Soil Health Advisory & Soil Improvement Intelligence Engine Implementation Report

**Date:** 2026-12-25  
**Status:** Implemented & Verified (Backend Unit + API/MongoDB Integration + Python Fallback + Mobile Screens)  
**Primary Architecture:** Hybrid Deterministic-First Engine (Engine A + Engine C + Engine D STCR Interface + Optional Engine B Semantic Retrieval)

## 1. Summary of Implemented Architecture

### 1.1 Versioned Agricultural Knowledge Base (`models/agricultural_intelligence/knowledge_base/`)
- `source_registry.json`: Verified citations (`shc_da_fw_india`, `tnau_agritech_soil`, `tn_mannvalam`, `icar_iiss_stcr`).
- `soil_parameters.json`: Standard 12 Soil Health Card parameters (`ph`, `ec`, `oc`, `n`, `p`, `k`, `s`, `zn`, `b`, `fe`, `mn`, `cu`) with units, physical bounds, plausibility ranges, and bilingual EN/TA descriptions.
- `soil_rating_rules.json`: Explicit approval policy (`ruleReviewPolicy: "explicit_approval_required"`). Approved rules active for `n`, `p`, `k`, `ec`, `s`, `zn`, `b`, `fe`, `mn`, `cu`. Ambiguous TNAU reference rules (`oc_tnau_ambiguous` and `ph_tnau_ambiguous`) intentionally kept `reviewStatus: "pending_review"`, `enabled: false` without silent repair.
- `soil_improvement_advisories.json`: Bilingual EN/TA improvement advisories, action steps, precautions, and contraindication metadata.
- `fertilizer_guidance.json`: Qualitative organic & chemical candidate mappings with salinity contraindication guards (excludes `mop` when `ec > 2.0 dS/m`).
- `stcr_equation_registry.json`: Engine D STCR-IPNS interface with `automaticDosageGenerationEnabled: false` and `preserveFarmerLabPrescription: true`.

### 1.2 Backend Services, Models & API (`server/`)
- **Services**: `agriculturalKnowledgeService.js`, `soilExpertEngine.js` (Engine A + `compareSoilTests`), `soilRecommendationService.js` (Engine C + Engine D + optional Engine B HTTP bridge with fallback).
- **Models**: Extended `SoilTestRecord.js` (shared canonically with My Farm without duplicate soil test collections), plus new farm- & user-scoped `SoilAdvisory.js` and `SoilImprovementPlan.js`.
- **Routes**: `server/routes/toolsSoilHealth.js` mounted at `/api/tools/soil` in `server/server.js`:
  - `GET /api/tools/soil/knowledge-meta`
  - `GET /api/tools/soil/tests`
  - `POST /api/tools/soil/analyze` (supports idempotency key, existing test, partial manual entry, and `no_soil_test` mode)
  - `GET /api/tools/soil/advisories`
  - `GET /api/tools/soil/compare` (enforces matching plot/location, depth, NPK units, and lab method)
  - `GET /api/tools/soil/plans`, `POST /api/tools/soil/plans`, `PATCH /api/tools/soil/plans/:planId`

### 1.3 Mobile Offline-First Implementation (`mobile app/`)
- **Shared Engine & Types**: `types/soilHealth.ts`, `data/soilHealthKnowledge.ts`, `utils/soilExpertEngine.ts`.
- **Offline-First Service**: `services/soilHealthService.ts` (AsyncStorage caching + idempotent pending mutation queue + `syncPendingSoilMutations`).
- **Screens**:
  - `app/tools/soil-health.tsx` (3 modes: Saved Lab Tests, Enter Lab Values [12 SHC params, partial allowed], No Soil Test [sampling checklist + official portals])
  - `app/tools/soil-health-result.tsx` (parameter evaluation, `pending_review` notices, lab discrepancies, bilingual advisories, qualitative fertilizer options, preserved lab prescription, citations, and Create Improvement Plan)
  - `app/tools/soil-health-history.tsx` (saved advisories + strict historical test comparison)
  - `app/tools/soil-improvement-plan.tsx` (interactive step completion + field progress notes)
  - `app/tools/soil-health-progress.tsx` (progress percentage bar + field progress log timeline)

### 1.4 Optional Engine B (`models/agricultural_intelligence/`)
- `embedding_index.py` and `retrieval_engine.py` implement lazy CPU-only `intfloat/multilingual-e5-small` retrieval (`local_files_only=True`) exposed at `POST /api/v2/soil/retrieve-guidance` in `models/api/disease_api_v2.py` with automatic `deterministic_fallback` when offline or model is not cached.

## 2. Verification Results
- `server/tests/soilExpertEngine.test.js`: **7/7 passed** (validation, missing-value preservation, approved vs `pending_review` OC/pH rules, ppm unit-mismatch guard, EC salinity MOP exclusion, historical comparability guard, `no_soil_test` mode).
- `server/tests/soilHealth.test.js`: **Passed** (401 auth, 404 farm isolation, `POST /api/tools/soil/analyze` persistence & idempotency deduplication, `POST/PATCH /api/tools/soil/plans` step completion & progress logs against MongoDB).
- Python Engine B retrieval fallback check: **Passed** (`{'used': False, 'mode': 'deterministic_fallback', 'matches': []}`).
- Mobile TypeScript (`npx tsc --noEmit`): Verified after final edits.

## 3. Known Limitations & Pending Items
- `oc_tnau_ambiguous` and `ph_tnau_ambiguous` remain `pending_review` / disabled until an agronomist resolves the source-table ambiguities.
- STCR-IPNS quantitative target-yield dosage calculation remains disabled (`automaticDosageGenerationEnabled: false`).
- `intfloat/multilingual-e5-small` weights are not pre-downloaded into the offline HF cache; Engine B cleanly uses `deterministic_fallback` unless cached locally and `SOIL_SEMANTIC_RETRIEVAL_ENABLED=true`.
- Physical device / browser UI walkthrough remains for manual demo verification.

