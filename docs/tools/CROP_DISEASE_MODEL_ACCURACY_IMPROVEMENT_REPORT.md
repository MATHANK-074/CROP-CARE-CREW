# KrishiGuard — Crop Disease Model Accuracy & Crop-Aware Inference Report

**Date:** 2026-12-25  
**Scope:** Investigation of `M05` potato mismatch, comparison of existing compatible models (`M05`, `M03`, `M04`), integration of dedicated pretrained Potato ConvNeXt (`M12`), crop-aware routing & fallback safety, image quality checks, and farmer-friendly result UI.

---

## 1. Root Cause Investigation & Preprocessing Verification

- **M05 Preprocessing Verification (`models/mesabo_resnet50/preprocessor_config.json`)**:
  - `ConvNextImageProcessor` (`shortest_edge: 224`, `crop_pct: 0.875`, ImageNet `mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`), `model.eval()`, `torch.softmax(logits, dim=-1)`. Verified faithful to `mesabo/agri-plant-disease-resnet50`.
  - **Why M05 failed on field potato photos**: M05 is a 38-class PlantVillage model trained on lab-background leaves across 14 crops. On the uploaded photo `f7c4d9c5-faf8-404a-8ed9-71cc52e0a7fa.png`, M05 scattered probability mass across `Strawberry___Leaf_scorch` (`14.87%`), `Grape___Esca_(Black_Measles)` (`12.77%`), `Grape___Black_rot` (`8.93%`), `Pepper,_bell___Bacterial_spot` (`8.37%`), and `Potato___Early_blight` (`7.98%`).
- **M04 Preprocessing Bug Fixed (`models/router/crop_router.py`)**:
  - `models/agromind_nfnet_f1/config.json` specifies `input_size: 512` and `normalization: { mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5] }`, whereas `timm.data.resolve_model_data_config` previously defaulted to smaller dimensions and ImageNet stats. Fixed `_load_model` for `M04` to honor `cfg["input_size"]` and `cfg["normalization"]`.

---

## 2. Model Comparison on Uploaded Test Images

| Model ID | Image | Latency (ms) | Top-5 Original Predictions | Potato Class Mass | Outcome |
|---|---|---|---|---|---|
| **M05** | `f7c4d9c5.png` (411×372) | 77.32 | Strawberry Leaf Scorch (0.1487), Grape Esca (0.1277), Grape Black Rot (0.0893), Pepper Bacterial Spot (0.0837), Potato Early Blight (0.0798) | 0.1037 | `CROP_MISMATCH` |
| **M03** | `f7c4d9c5.png` (411×372) | 27.43 | sugarcane_Healthy (0.9999), Potato Early Blight (0.0001) | 0.0001 | `CROP_MISMATCH` |
| **M04** | `f7c4d9c5.png` (411×372) | 263.49 | Wheat__healthy (0.9999), Soybean__caterpillar (0.0001) | 0.0000 | `CROP_MISMATCH` |
| **M12** | `f7c4d9c5.png` (411×372) | 188.62 | **Early Blight (0.9184)**, Late Blight (0.0569), Healthy (0.0247) | 1.0000 (3-class) | `PROVISIONAL_OK` |
| **M05** | `a8c0fdb8.png` (452×355) | 148.53 | **Tomato___Early_blight (0.8619)**, Tomato___Late_blight (0.0841), Potato___Late_blight (0.0126) | 0.0248 | `CROP_MISMATCH` |
| **M12** | `a8c0fdb8.png` (452×355) | 182.13 | Late Blight (0.8642), Early Blight (0.1082), Healthy (0.0276) | 1.0000 (3-class) | Blocked by M05 gate (`CROP_MISMATCH`) |

---

## 3. Integrated Dedicated Potato Model (`M12`)

- **Repository**: `ixrbhii/potato-disease-convnext` (`cc-by-4.0`)
- **Architecture**: `convnext_small` (`timm`, `224×224` RGB, `98,947,806` bytes)
- **Local Path**: `models/potato_convnext/model.safetensors` (SHA-256 `6B41C5F7D58120C7F8025F804A23699FDC8DBE2E2FCC9538DBC71664C0FAB063`)
- **Classes (3)**: `Early Blight`, `Healthy`, `Late Blight`
- **Upstream Held-Out Evaluation (`README.md`)**: `96.0%` accuracy, `0.971` macro-F1 on 247 held-out photos from the training dataset family (real field photos may score lower).

---

## 4. Crop-Aware Routing, Cross-Crop Gatekeeper & Safety

- **Potato Routing (`PREFERRED_ROUTES["potato"] = ["M12", "M05", "M03"]`)**:
  - Runs `M12` (`Potato ConvNeXt-Small`) as primary specialist.
  - Runs `M05` (`Mesabo ResNet50`, 38 classes) as a cross-crop mismatch gatekeeper:
    - If `M05` predicts an unrelated crop (e.g., Tomato `0.8619`, Strawberry, Grape) at `>= 0.45`, the router returns `CROP_MISMATCH` (`crop_mismatch: true`, `model_agreement: "DISAGREE"`) rather than forcing a potato diagnosis.
    - If `M05` is uncertain (`< 0.45`) or agrees on Potato, `M12`'s un-renormalized score is evaluated against quality checks, `0.45` confidence threshold, and `0.12` top-2 margin.
- **Image Quality Checks (`assess_image_quality`)**:
  - Minimum resolution `64×64`, dark (`mean < 18`), overexposed (`mean > 242`), and overly uniform/blurry (`stddev < 8`) images are flagged `LOW_IMAGE_QUALITY` → `UNCERTAIN_PREDICTION`.
- **Verified Knowledge Expansion (`models/knowledge/`)**:
  - Added TNAU/ICAR verified English & Tamil records for `potato_early_blight`, `potato_late_blight`, `potato_healthy`, `tomato_early_blight`, `tomato_late_blight`, and `tomato_healthy`.

---

## 5. Farmer-Friendly Result UI (`mobile app/app/tools/disease-result.tsx`)

- Removed technical clutter (`M05`, `Raw Model Score`, `ACCURACY_UNVALIDATED`, unrelated Strawberry/Grape labels) from the main farmer-facing view.
- **Inconclusive / Mismatch State**: Displays *"Unable to identify the disease clearly"*, clear photo tips, **Retake Photo**, **Upload Another Photo**, **View General Crop Care Guidance**, and **Consult Agricultural Expert**.
- **AI Analysis Details (Collapsed Accordion)**: Retains `primaryModelId`, `fallbackModelIds`, `originalModelScore`, `topPredictions`, `inferenceTimeMs`, `cropMismatch`, `uncertaintyReason`, `modelAgreement`, and `validationStatus`.

---

## 6. Verification & Regression Results

- **Live FastAPI V2 (`http://127.0.0.1:8000/api/v2/disease/predict`)**:
  - `f7c4d9c5.png` as `potato` → `200`, `SUCCESS`, `Early Blight`, `M12`, `0.91841`, `328.97 ms`.
  - `a8c0fdb8.png` as `potato` → `200`, `CROP_MISMATCH` (caught `Tomato___Early_blight` `0.8619` via `M05` gate), `333.63 ms`.
  - `synthetic_blank` as `potato` → `200`, `UNCERTAIN_PREDICTION` (`LOW_IMAGE_QUALITY`).
  - `onion` → `422`, unsupported crop rejected.
- **Python Unit & API Tests**: `19/19` passed.
- **Express Gateway Tests (`server/test-tools-disease.js`)**: `5/5` passed.
- **Farm Calculator Tests**: `6/6` passed.
- **Mobile TypeScript (`npx tsc --noEmit`)**: `0` errors.
- **Known Limitations**: Real-world field accuracy remains `ACCURACY_UNVALIDATED`; `M12` covers 3 potato classes (`Early Blight`, `Late Blight`, `Healthy`); Onion, Banana, Turmeric, Cotton, Coconut, Carrot, and Garlic remain unsupported.
