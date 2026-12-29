# 02 — Python Regression Report (FP3.1)

## 1. Root Cause of Previous 7 Failures
- `models/api/test_disease_api_v2.py` and `models/router/test_crop_router.py` contained outdated pre-CD1.1 / pre-Mesabo assertions:
  - Expected retired crops/models (`rice`, `sugarcane`, `groundnut`, `M01`, `M02`, `M03`) and `ACCURACY_UNVALIDATED` instead of active `M05` (`EXPERIMENTAL_LOCAL_SCREENING`).
  - Patched `_run_inference` instead of `_run_full_probs`, causing real M05 weights to execute during mocked unit tests.
  - Used solid-color `64x64` test PNGs (`std_luma = 0.0 < 8.0`), triggering `assess_image_quality` low-quality rejection, and omitted any low-score own-crop softmax entry in mismatch mocks (`UNSUPPORTED_SELECTED_CROP`).

## 2. Updated Test Alignment (No Safety Weakening)
- Updated `models/api/test_disease_api_v2.py` and `models/router/test_crop_router.py` to test active `M05` routing (`tomato`, `potato`, `corn`/`apple`), retired crop rejection (`rice`, `sugarcane`, `groundnut`, `turmeric`), textured `64x64` synthetic PNGs, `_run_full_probs` mocking, and `CROP_MISMATCH` safeguards.

## 3. Executed Python Results
- `unittest` suite (`models.api.test_disease_api_v2`, `models.router.test_crop_router`, `models.knowledge.test_knowledge_engine`): **19/19 passed** (`OK` in `0.908s`, `0` failures).
- `models/tests/test_disease_mapping_engine.py`: **20/20 passed** (`RC=0`).
- `models/tests/test_mesabo_restoration.py`: **Passed** (`RC=0`, `M05` 14 crops / 38 classes validated).
- `models/tests/test_agri_rag_retrieval.py`: **Passed** (`RC=0`, `bm25_only` 6/6, `e5_only` 6/6, `hybrid` 6/6, Tamil hybrid retrieval verified).
- `models/tests/test_cd1_1_scope.py`: `RC=1` (historical CD1.1 script asserting `potato -> M12`, which was retired in favor of `M05` during Mesabo restoration).
