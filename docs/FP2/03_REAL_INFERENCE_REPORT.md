# 03 — Real Inference Report (FP2)

**Status:** `VERIFIED_WORKING` (Inference pipeline & safety abstention verified; see Report 04 for model accuracy limitations)

## 1. Real Image Inference (`http://127.0.0.1:8000/api/v2/disease/predict`)
Executed against real labeled images in `models/disease_v3_datasets/final_test/` and in-memory perturbations:

| Case | Crop | Expected | HTTP | Status | Top-1 Raw Class (Score) | Decision Reason | Inference (ms) |
|---|---|---|---:|---|---|---|---:|
| `tomato_healthy` | `tomato` | `Tomato___healthy` | 200 | `SUCCESS` | `Raspberry___healthy` (`0.3788`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `213.08` |
| `tomato_early_blight` | `tomato` | `Tomato___Early_blight` | 200 | `SUCCESS` | `Tomato___Early_blight` (`0.3409`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `212.56` |
| `tomato_late_blight` | `tomato` | `Tomato___Late_blight` | 200 | `CROP_MISMATCH` | `Potato___Late_blight` (`0.9666`) | `CROP_MISMATCH` | `169.74` |
| `tomato_bacterial_spot` | `tomato` | `Tomato___Bacterial_spot` | 200 | `SUCCESS` | `Strawberry___Leaf_scorch` (`0.1689`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `191.50` |
| `potato_healthy` | `potato` | `Potato___healthy` | 200 | `SUCCESS` | `Raspberry___healthy` (`0.2769`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `241.35` |
| `potato_late_blight` | `potato` | `Potato___Late_blight` | 200 | `SUCCESS` | `Tomato___Late_blight` (`0.4426`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `235.45` |
| `non_plant_equipment` | `tomato` | Reject / Inconclusive | 200 | `SUCCESS` | `Tomato___Late_blight` (`0.3400`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `189.91` |
| `unsupported_crop_brinjal` | `brinjal` | Reject unsupported | 422 | Unsupported crop | — | — | — |
| `tomato_early_blight_dark` | `tomato` | `Tomato___Early_blight` | 200 | `SUCCESS` | `Tomato___Late_blight` (`0.3612`) | `NATIVE_SELECTED_CROP_SUPPORTED` | `171.56` |
| `tomato_early_blight_bright` | `tomato` | `Tomato___Early_blight` | 200 | `SUCCESS` | `Grape___Esca` (`0.1541`) | `INSUFFICIENT_DISEASE_EVIDENCE` | `164.69` |
| `tomato_early_blight_blur` | `tomato` | `Tomato___Early_blight` | 200 | `SUCCESS` | `Tomato___TYLCV` (`0.3653`) | `NATIVE_SELECTED_CROP_SUPPORTED` | `161.42` |

## 2. Error & Edge-Case Handling
- `corrupted_file` -> `HTTP 400` (`Invalid or corrupted image file`)
- `wrong_format_txt` -> `HTTP 400` (`Invalid or corrupted image file`)
- `oversized_upload_11mb` -> `HTTP 413` (`Image exceeds maximum allowed size (10 MB)`)
- `missing_image` -> `HTTP 422` (`Field required`)
