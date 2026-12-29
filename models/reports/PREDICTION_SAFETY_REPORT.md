# Prediction Safety Report

## 1. Root Cause of Cross-Crop Predictions
- In Phase F, synthetic random-noise images were passed directly to `router._run_inference()` without calling `router.predict()`'s crop-consistency check.
- Multi-crop models (`M03`, `M04`, `M05`) can output labels from other crops (e.g., `Rice_Blast Disease`, `Wheat__brown_rust`, `Blueberry___healthy`) when given out-of-distribution or synthetic inputs.

## 2. Safety Enforcement Implemented in `crop_router.py`
- Added `extract_predicted_crop()` and crop-to-class consistency validation inside `CropDiseaseRouter.predict()`.
- Normalized crop aliases (`corn` / `maize`, `paddy` / `rice`).
- When predicted crop != requested crop:
  - Returns `status: "CROP_MISMATCH"`
  - Sets `disease: null`, `class_index: null`
  - Sets `uncertainty_status: "CROP_MISMATCH"` and `expert_referral_required: true`
  - Preserves raw model scores for diagnostics without renormalizing or falling back to another disease.
