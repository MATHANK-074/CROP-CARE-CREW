# End-to-End Smoke Test Report

- **Python Regression Suite (`models.knowledge.test_knowledge_engine`, `models.router.test_crop_router`, `models.api.test_disease_api_v2`):** **18/18 passed** in `0.274s`.
- **Live API V2 Smoke Test (Port 8099):** `GET /health`, `GET /models`, `GET /supported-crops`, `POST /predict` (`rice` -> `M02`, `Leaf Blast`) all returned `200 OK`.
- **Remaining Blockers:**
  - `M01` (Groundnut) remains disabled (`INFERENCE_FAILED`).
  - Turmeric and Millets remain unsupported by local models `M02`–`M05`.
  - Diagnostic accuracy of `M02`–`M05` remains `ACCURACY_UNVALIDATED` until evaluated on labeled field images.
