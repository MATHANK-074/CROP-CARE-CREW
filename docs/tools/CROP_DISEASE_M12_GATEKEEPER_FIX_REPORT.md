# KrishiGuard — Potato M12 & Gatekeeper Fix Report

**Date:** 2026-12-25  
**Scope:** Root-cause trace of latest Potato diagnosis (`6b8c3212-20f8-4e61-a65a-1fa9ea9445a1`), multi-model comparison (`M12`, `M05`, `M03`, `M04`), two-tier gatekeeper refinement, uncertainty messaging, and live verification.

---

## 1. Exact Root Cause (Traced from MongoDB)

Latest Potato `CropDiagnosis` record (`6b8c3212-20f8-4e61-a65a-1fa9ea9445a1`, `2026-12-25T16:05:23.431Z`):
- `imageReference`: `tools-disease/6b295ecc96967ae174f67e75/6b8c3212-20f8-4e61-a65a-1fa9ea9445a1.png` (`367×356`)
- `primaryModelId`: `M12`
- `fallbackModelIds`: `["M05"]`
- `predictionStatus`: `"crop_mismatch"` (`cropMismatch: true`, `modelAgreement: "DISAGREE"`)
- **Why it failed**: `M05` (`mesabo/agri-plant-disease-resnet50`, unvalidated on field images) predicted `Pepper,_bell___Bacterial_spot` (`0.603553` = `60.4%`), which exceeded our previous single-model veto threshold (`>= 0.45`), overriding `M12`'s Potato prediction.

---

## 2. Direct Model Scores on `6b8c3212-20f8-4e61-a65a-1fa9ea9445a1.png`

| Model | Latency (ms) | Top Predictions | Potato Class Scores |
|---|---|---|---|
| **M12** (`Potato ConvNeXt`) | 138.56 | `Early Blight` (**0.7595**), `Late Blight` (0.2238), `Healthy` (0.0168) | `Early Blight: 0.7595`, `Late Blight: 0.2238`, `Healthy: 0.0168` |
| **M05** (`Mesabo ResNet50`) | 90.89 | `Pepper,_bell___Bacterial_spot` (0.6036), `Apple___Cedar_apple_rust` (0.1878), `Orange___Haunglongbing` (0.0425) | `Early_blight: 0.0089`, `Late_blight: 0.0012`, `healthy: 0.0005` |
| **M03** (`Agriculture ViT`) | 41.70 | `Rice_Blast Disease` (0.4637), `sugarcane_Healthy` (0.3815), `Rice_False Smut` (0.1381) | `Early_Blight: 0.0025`, `Late_Blight: 0.0000`, `Healthy: 0.0000` |
| **M04** (`AgroMind NFNet-F1`) | 2483.84 | **`Potato__early_blight` (0.9252)**, `Pepper_bell__bacterial_spot` (0.0366), `Chili__leaf spot` (0.0155) | `Potato__early_blight: 0.9252`, `late_blight: 0.0000`, `healthy: 0.0000` |

`M04` (with fixed 512×512 `[0.5, 0.5, 0.5]` preprocessing) **confirmed `Potato__early_blight` at `92.52%`**, proving `M05`'s `60.36%` Pepper score was a false crop mismatch.

---

## 3. Refined Two-Tier Gatekeeper Decision Logic (`models/router/crop_router.py`)

For `potato` (`M12` primary + `M05` fast check + `M04` tie-breaker only when needed):
1. If `M05` predicts a non-potato crop with very high confidence (`>= 0.85`, e.g., `Tomato___Early_blight` `0.8619` on `a8c0fdb8.png`), immediately return `CROP_MISMATCH`.
2. If `M05` predicts a non-potato crop in the suspicious mid-range (`0.55 – 0.85`, e.g., `Pepper` `0.6036` on `6b8c3212.png`), invoke `M04` (`NFNet-F1`) as tie-breaker:
   - If `M04` confirms `potato` → accept `M12`'s prediction (`model_agreement: "CONFIRMED_BY_M04"`).
   - If `M04` also predicts a non-potato crop → return `CROP_MISMATCH` (`model_agreement: "DISAGREE"`).
3. If `M05` is `< 0.55` (uncertain on field leaf, e.g., `f7c4d9c5.png` `0.1487`), trust `M12` (`model_agreement: "PRIMARY_SPECIALIST_M05_UNCERTAIN"`) without incurring `M04` latency.
4. Image quality checks (`LOW_IMAGE_QUALITY`), `0.45` confidence floor, and `0.12` ambiguity margin remain enforced.

---

## 4. Farmer-Facing Uncertainty Messages (`mobile app/app/tools/disease-result.tsx`)

Added distinct English & Tamil explanations for:
- `LOW_IMAGE_QUALITY` (dark, overexposed, or blurry image)
- `CROP_MISMATCH` (photo does not match selected crop)
- `DISAGREE` (conflicting model outputs)
- `LOW_CONFIDENCE` / `AMBIGUOUS_TOP_PREDICTIONS`
- `unsupported_crop`

---

## 5. Before-and-After & Regression Results

- **Python Unit & API Tests**: `19/19` passed.
- **Express Gateway Tests (`server/test-tools-disease.js`)**: `5/5` passed.
- **Farm Calculator Tests**: `6/6` passed.
- **Mobile TypeScript (`npx tsc --noEmit`)**: `0` errors.
- **Live Authenticated Express E2E (`POST /api/tools/disease/predict`)**:
  - `6b8c3212.png` (Potato): Before `CROP_MISMATCH` (`M05` Pepper `0.6036`) → After `SUCCESS` (`Early Blight`, `M12` `0.7595`, `CONFIRMED_BY_M04`).
  - `f7c4d9c5.png` (Potato): `SUCCESS` (`Early Blight`, `M12` `0.9184`).
  - `a8c0fdb8.png` (Tomato photo submitted as Potato): `CROP_MISMATCH` (`M05` Tomato `0.8619 >= 0.85`).
- **Remaining Limitations**: Real-world field accuracy remains `ACCURACY_UNVALIDATED`; `M04` tie-breaker adds ~2.4 s CPU latency only on mid-range `M05` (`0.55–0.85`) cases.
