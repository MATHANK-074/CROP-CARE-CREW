# KrishiGuard — Bilingual Agricultural RAG Implementation Report

**Date:** 2026-12-26  
**Scope:** Tomato & Paddy Soil Improvement Explanations (English, Tamil, and Tanglish)  
**Architecture:** Deterministic Soil Expert Engine + Hybrid BM25/E5-small Retrieval (RRF k=60) + Optional Local Ollama (`qwen3:1.7b`) + Strict Claim Validator + Offline Fallback

## 1. Files Changed / Added
- **Knowledge Base & Evidence Manifest (`models/agricultural_intelligence/knowledge_base/`)**:
  - `evidence_manifest.json` (sources `[9]–[16], [23], [27], [29], [30]`, review states, URLs, checksums)
  - `rag_aliases.json` (English, Tamil, and Tanglish aliases with negation phrase preservation)
  - `rag_passages_v1.json` (approved bilingual passages + quarantined test passages `TNAU-CHILLI-QUARANTINED-01` and `TNAU-OC-DISPUTED-01`)
- **Hybrid Retrieval (`models/agricultural_intelligence/` & `models/api/disease_api_v2.py`)**:
  - `bm25_retriever.py` (Unicode NFC, Tamil/Tanglish aliases, eligibility pre-filtering)
  - `embedding_index.py` (`intfloat/multilingual-e5-small`, `query:` / `passage:` prefixes, masked mean pooling, L2-normalized 384-d vectors, disk cache `index_v1/` with atomic rollback `index_prev/`)
  - `retrieval_engine.py` (BM25-only, E5-only, and RRF `k=60` Hybrid retrieval, max 3 deduplicated passages)
  - `disease_api_v2.py` (`POST /api/v2/soil/retrieve-guidance`)
- **Express RAG & Validator (`server/`)**:
  - `services/ollamaAdapter.js` (loopback `127.0.0.1:11434`, `qwen3:1.7b`, `stream: false`, `think: false`, JSON Schema `format`, 8s timeout)
  - `services/agriRagService.js` (farm/plot/sample ownership checks, Soil Expert Engine authority, hybrid retrieval bridge, strict claim & quantity validator, read-only cache)
  - `routes/agriAssistant.js` & `server.js` (`POST /api/tools/agri-assistant/ask`)
- **Mobile UI (`mobile app/`)**:
  - `services/agriAssistantService.ts` (online API + isolated AsyncStorage cache + `device_offline` fallback)
  - `app/tools/soil-health-result.tsx` ("Ask about this result" navigation)
  - `app/tools/ai-assistant.tsx` (Grounded Soil & Crop Assistant card with mode badge, lab finding label, claims, clickable sources, and follow-up question)
- **Tests**:
  - `models/tests/test_agri_rag_retrieval.py`
  - `server/tests/agriRag.test.js`

## 2. Exact Startup Commands
1. **FastAPI V2 (`port 8000`)**:
   ```powershell
   Set-Location E:\CROP-CARE-CREW
   & "D:\krishiguard_venv_models\Scripts\python.exe" -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8000
   ```
2. **Express Backend (`port 5001`)**:
   ```powershell
   Set-Location E:\CROP-CARE-CREW\server
   node server.js
   ```
3. **Mobile App**:
   ```powershell
   Set-Location "E:\CROP-CARE-CREW\mobile app"
   npx expo start
   ```
4. **Rebuild E5 Index (if passages change)**:
   ```powershell
   Set-Location E:\CROP-CARE-CREW
   & "D:\krishiguard_venv_models\Scripts\python.exe" -c "from models.agricultural_intelligence.embedding_index import SoilKnowledgeEmbeddingIndex; SoilKnowledgeEmbeddingIndex().build_or_load_index(force_rebuild=True)"
   ```

## 3. Measured Verification Results
- **Python Hybrid Retrieval Evaluation (`python -m models.tests.test_agri_rag_retrieval`)**:
  - `MODE=bm25_only | Hit@3=6/6 (100.0%) | avg_ms=1.2 | model_rev=None`
  - `MODE=e5_only | Hit@3=6/6 (100.0%) | avg_ms=120.4 | model_rev=local-cached`
  - `MODE=hybrid | Hit@3=6/6 (100.0%) | avg_ms=112.3 | model_rev=local-cached`
  - `LIVE_TAMIL_HYBRID`: `hybrid_bm25_e5` returned `['TNAU-OM-v1-s1-p01-ta', 'TNAU-TOMATO-SOIL-v1-p01-ta', 'TNAU-PROB-v1-p01-ta']`
  - Quarantined chilli page, disputed OC rule, and rice STCR cross-crop leakage to tomato: **0 leaks (blocked)**.
- **Node Backend Tests**:
  - `tests/soilExpertEngine.test.js`: **7/7 passed**
  - `tests/soilHealth.test.js`: **Passed**
  - `tests/agriRag.test.js`: **Passed** (validator rejects invalid `evidenceId` and invented `kg`/`bags` doses; Tamil ask returned `reviewed_template`; `"How many bags?"` returned `insufficient_evidence`; `"Did my soil improve?"` requested comparable second sample).

## 4. Limitations & Pending Checks
- **Ollama (`qwen3:1.7b`)**: `ollama` is not installed on this Windows host, so `grounded_answer` LLM generation is **pending** local Ollama installation (`OLLAMA_ENABLED=true`). All requests cleanly fall back to `reviewed_template` (online) or `device_offline` (mobile offline) without errors.
- **Mobile `npx tsc --noEmit` & Manual UI Demo**: TypeScript check was launched; manual physical device / UI walkthrough of Page 7 remains for owner inspection.
- **Corpus Size**: Current pilot corpus covers tomato & paddy soil improvement, organic matter, salinity/sodicity, and sampling (`16` passages); broader crop/district coverage requires additional reviewed passages.
