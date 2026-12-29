# 03 — Complete Test Results (FP3.1)

## 1. `server/tests/*.test.js` (75 Suites Total: 74 Existing + `marketRefreshConcurrency.test.js`)
- **Passed:** **75 / 75 suites** (`0` failed, `0` skipped)
  - `74 / 74` existing suites now pass (including `marketRefreshE2E.test.js` after the single-flight `POST /api/market/refresh` fix).
  - `marketRefreshConcurrency.test.js`: **2 / 2 tests passed** (background + simultaneous manual refresh coalescing, provider timeout/503/DB error lock release, and retry).
  - `fp2FastapiE2E.test.js`: **3 / 3 tests passed** (real Express `5001` → FastAPI `8000` → M05 → MongoDB).

## 2. Standalone `server/test-*.js` Scripts (18 Total)
- **Executed (`node:test` safe scripts — 6):**
  - `test-adaptive.js`: **Passed** (`RC=0`)
  - `test-fertilizer-s1.js`: **Passed** (`RC=0`)
  - `test-gemini-integration.js`: **Passed** (`RC=0`)
  - `test-irrigation-s2.js`: **Passed** (`RC=0`)
  - `test-crop-knowledge.js`: **Failed** (`RC=1`, legacy root script)
  - `test-tools-disease.js`: **Failed** (`RC=1`, legacy `'paddy' !== 'rice'` expectation)
- **Not Executed (12 legacy ad-hoc CLI/OCR/LLM diagnostic scripts):** `test-fertilizer-advisory.js`, `test-final-pipeline.js`, `test-final-soil-architecture.js`, `test-image-table-extraction.js`, `test-minnesota-acceptance.js`, `test-production-fertilizer-engine.js`, `test-rag-flow.js`, `test-real-flows.js`, `test-real-soil-report-flow.js`, `test-sensor-online-status.js`, `test-soil-report-extraction.js`, `test-soil-report-ocr.js`.

## 3. Python Test Modules (`models/` — 7 Modules)
- **Passed (6 / 7 modules):**
  - `models/api/test_disease_api_v2.py` + `models/router/test_crop_router.py` + `models/knowledge/test_knowledge_engine.py`: **19 / 19 tests passed** (`0` failed)
  - `models/tests/test_disease_mapping_engine.py`: **20 / 20 tests passed**
  - `models/tests/test_mesabo_restoration.py`: **Passed**
  - `models/tests/test_agri_rag_retrieval.py`: **Passed**
- **Failed (1 / 7 historical script):**
  - `models/tests/test_cd1_1_scope.py`: `RC=1` (legacy assertion `potato -> M12`, retired in favor of `M05`).

## 4. Mobile TypeScript Check
- `npx tsc --noEmit` in `E:\CROP-CARE-CREW\mobile app`: exited with code **`0`** (`0` errors).

