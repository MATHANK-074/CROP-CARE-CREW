# KrishiGuard — Potato Disease Classification Reliability Report

**Date:** 2026-12-25  
**Scope:** Investigation of `M12` (`ixrbhii/potato-disease-convnext`) Late Blight bias on Test Image 1 (`18778e92.png`) and Test Image 2 (`19a2c100.png`), preprocessing & class-mapping audit, comparative evaluation (`M12`, `M05`, `M03`, `M04`), intra-crop disagreement safeguard, and farmer-facing UI updates.

---

## 1. Uploaded Image & MongoDB Audit

Every upload created a distinct `diagnosisId`, `requestId`, `idempotencyKey`, and stored PNG file with unique SHA-256 hashes (no stale cache or reused idempotency keys):
- **Test Image 1 (`18778e92-b6f2-480f-a88f-c7ab911a58b5.png`)**: `733×717` PNG, SHA-256 `a1ade00513da4efccc8d49059706421682e34f06d8b33025fd254536aacb46b8`.
- **Test Image 2 (`19a2c100-a526-449f-ba06-26310dd6a13d.png`)**: `448×342` PNG, SHA-256 `ea499111b375df8630771ca0b4967f68ed1ea0b9361b20ec277584575392b958`.

---

## 2. M12 Class Mapping & Preprocessing Audit

- **Class Mapping (`models/potato_convnext/config.json`)**: `label_names` is `["Early Blight", "Healthy", "Late Blight"]` (indices `0`, `1`, `2`), matching `crop_router.py` and `model_class_coverage.json`.
- **Preprocessing Discrepancy Fixed**: `models/potato_convnext/config.json` `pretrained_cfg` specifies `interpolation: "bilinear"`, `crop_pct: 1.0`, `input_size: [3, 224, 224]`, whereas `timm.data.resolve_model_data_config` defaulted to `bicubic`, `crop_pct: 0.95`. Updated `crop_router.py` to use `T.Resize((224, 224), interpolation=T.InterpolationMode.BILINEAR)` + ImageNet normalization.
- **Root Cause of Suspicious Predictions**: Even with exact `bilinear 224×224` preprocessing, `M12` predicted `Late Blight` on both `Test1_18778e92.png` (`0.6878`) and `Test2_19a2c100.png` (`0.8257`). `M12`'s upstream `README.md` documents only `15` held-out `Healthy` test images vs `115` `Late Blight` and `117` `Early Blight` images and notes lower performance on real-world field photos.

---

## 3. Comparative Inference (`M12`, `M05`, `M03`, `M04`)

| Image | `M12` (Potato ConvNeXt) | `M05` (ResNet50) | `M03` (ViT-Tiny) | `M04` (NFNet-F1) |
|---|---|---|---|---|
| **Test1 `18778e92.png`** | **Late Blight (0.6699)**, Healthy (0.1732), Early Blight (0.1569) | **Potato___healthy (0.2716)**, Late (0.1446), Early (0.0171) | **Potato___Healthy (0.0501)**, Early (0.0001), Late (0.0000) | **Potato__healthy (0.0071)**, Late (0.0002), Early (0.0001) |
| **Test2 `19a2c100.png`** | **Late Blight (0.8477)**, Early Blight (0.1230), Healthy (0.0293) | **Potato___Early_blight (0.0798)**, Late (0.0154), Healthy (0.0006) | **Potato___Early_Blight (0.0020)**, Late (0.0000), Healthy (0.0000) | **Potato__early_blight (0.1284)**, Late (0.0613), Healthy (0.0001) |

On **both** images, all three multi-crop models (`M05`, `M03`, `M04`) disagreed with `M12`'s `Late Blight` output (`Healthy` on Test Image 1; `Early Blight` on Test Image 2).

---

## 4. Implemented Safeguards & UI Changes

1. **Intra-Crop Disagreement Gate (`models/router/crop_router.py`)**:
   - Compares `M12`'s predicted condition (`early_blight`, `late_blight`, `healthy`) against `M05`'s highest-scoring potato class.
   - When `M12` and `M05` disagree, `M04` (`AgroMind NFNet-F1`) is consulted as tie-breaker.
   - If `M05` and `M04` both disagree with `M12`, the router refuses to force `Late Blight` and returns `uncertainty_status: "UNCERTAIN_PREDICTION"`, `uncertainty_reason: "CONFLICTING_MODELS"`, `model_agreement: "DISAGREE"`, withholding disease-specific chemical guidance.
2. **Healthy & Uncertain Result UI (`mobile app/app/tools/disease-result.tsx`)**:
   - Healthy predictions display **"No obvious disease detected by AI."** with an explicit screening caveat.
   - Conflicting/uncertain predictions display **"Unable to identify the disease clearly"** with reason-specific guidance and request another clear photograph.

---

## 5. Evaluation Limitations & Regression Results

- **Dataset Limitation**: No independent 60+ image labelled field potato dataset is stored in the workspace; upstream `M12` `README.md` reports `96.0%` accuracy (`0.971` macro-F1) on 247 held-out PlantVillage-family images (`Early Blight` recall `92.3%`, `Healthy` recall `100.0%` on 15 images, `Late Blight` recall `99.1%`). Local verification was performed on the 6 user-uploaded images and synthetic negative controls.
- **Regression Suites**:
  - Python unit & API tests: **19/19 passed**.
  - Express gateway tests: **5/5 passed**.
  - Farm calculator tests: **6/6 passed**.
  - Mobile TypeScript (`npx tsc --noEmit`): **0 errors**.
- **Remaining Limitations**: Real-world field accuracy remains `ACCURACY_UNVALIDATED`; `M12` only supports `Early Blight`, `Late Blight`, and `Healthy`.
