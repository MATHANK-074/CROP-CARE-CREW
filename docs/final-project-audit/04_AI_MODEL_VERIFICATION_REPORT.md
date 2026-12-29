# 04 — AI Model Verification Report

1. **Mesabo ResNet-50 (`M05`) — FastAPI Verified**:
   - Loaded `models.api.disease_api_v2:app` via `D:\krishiguard_venv_models\Scripts\python.exe` (`320/320` weights loaded from `models/mesabo_resnet50/model.safetensors`, version `61aa6c309c8e023f1cef5761254039254fddebed`).
   - Real `POST /predict` on `00019f11-8172-41a3-a8cb-dfdd99448782.png` (`crop='Tomato'`) returned HTTP `200`, `model_id: "M05"`, `raw_model_score: 0.092876`, and safely withheld `disease: null` on weak cross-crop mismatch (`Strawberry___Leaf_scorch: 0.471124`).
2. **Local E5 ONNX (`Xenova/multilingual-e5-small`, `q8`)**:
   - Activated in `embeddingService.js` (`semanticAvailable: true`, `mode: "LOCAL_ONNX_E5_READY"`, `384`-dim L2-normalized embeddings, `env.allowRemoteModels = false`).
   - Lazy init verified: `BM25_ONLY` runs without loading E5 (`UNINITIALIZED`, `68.02 MB` RSS).
   - `ADAPTIVE` mode achieves `98.61%` R@1 (`faq_72`), `91.67%` R@1 / `100%` R@5 (`ai5_24`), and `95.56%` R@1 / `100%` R@5 / `0.9778` MRR (`ai7_1_45`, `0` wrong-crop).
3. **Custom Intent Classifier (`intent_model_v1.json`)**:
   - `ai7_independent_benchmark_150.jsonl`: `92.67%` accuracy, `0.9283` corrected Macro F1 across 27 classes (`92.86%` / `0.9280` on 140 non-dev-overlapping queries; `19` overlaps across all 1,404 train+dev+FAQ texts; `0` overlaps in `ai7_1_45`).
