# 01 — Model Audit Report (FP2)

**Status:** `VERIFIED_WORKING`

## 1. Discovered Inference Services & Entry Points
- **Primary Crop Disease FastAPI V2 Entry Point:** `E:\CROP-CARE-CREW\models\api\disease_api_v2.py` (port `8000`).
- **Legacy / Separate Services (Preserved Untouched):**
  - `ml_service/main.py` — Milk yield regression (`MilkYield_PRODUCTION.joblib`), unrelated to crop disease.
  - `image-based-ident-api/main.py` — Legacy TFLite service.
  - `models/legacy_tflite/model.tflite` (`3,183,280` bytes) — Preserved TFLite artifact.

## 2. Primary Model Verification (`M05`)
- **Model ID:** `M05` (`models/model_registry.json`, `active_runtime: true`, `v3_classification: PRIMARY_EXPERIMENTAL_SCREENING`)
- **Repository:** `mesabo/agri-plant-disease-resnet50` (`apache-2.0`)
- **Local Weights:** `E:\CROP-CARE-CREW\models\mesabo_resnet50\model.safetensors` (`94,598,072` bytes — matches expected size exactly)
- **Preprocessing (`preprocessor_config.json`):** `shortest_edge: 224`, `crop_pct: 0.875`, ImageNet mean `[0.485, 0.456, 0.406]`, std `[0.229, 0.224, 0.225]`, `rescale_factor: 1/255`.
- **Coverage:** 14 crops, 38 PlantVillage-derived classes (26 disease classes, 12 healthy classes).
- **Offline Loading:** `models/router/crop_router.py` enforces `local_files_only=True, trust_remote_code=False`, `.eval()`, and `torch.inference_mode()`.
