# Critical Inference Root Cause Report

## 1. Cherry Leaf Spot Reproduction
- **Selected Model:** `M05` (`mesabo/agri-plant-disease-resnet50`)
- **Status:** `CROP_MISMATCH` (`raw_model_score: 0.249195`, `inference_time_ms: 131.64`)
- **Top-3 Predictions:** `Squash___Powdery_mildew` (`0.249195`), `Peach___Bacterial_spot` (`0.069039`), `Corn_(maize)___Common_rust_` (`0.058842`)
- **Root Cause:** `Cherry Leaf Spot` is not in `M04` or `M05` training classes. `Cherry` was removed from `GET /api/v2/disease/supported-crops`.

## 2. Shared Pipeline Audit
- Preprocessing, `strict=True` / `output_loading_info=True` loading, `model.eval()`, `softmax(dim=-1)`, and `CROP_MISMATCH` safety checks are all functioning as designed.
- No shared preprocessing or label-parsing bug was found.
