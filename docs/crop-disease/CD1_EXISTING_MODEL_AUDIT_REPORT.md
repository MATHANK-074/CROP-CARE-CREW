# CD1 — Existing Crop Disease AI System: Root Cause Investigation Report

**Date:** 2026-12-27  
**Scope:** Read-only technical audit of local models (`M01`–`M05`, `M11`, `M12`), FastAPI V2, Express gateway, Gemini integration, and mobile disease pipeline.  
**Hardware / Runtime Observed:** Windows CPU (`torch 2.16.0+cpu`, Python `3.12.10`, `CUDA: False`, `10` CPU threads).

---

## 1. Executive Summary
- **Local models are NOT broken at the weight/runtime level**: All **7** downloaded local models (`M01`, `M02`, `M03`, `M04`, `M05`, `M11`, `M12`) loaded strictly (`strict=True` / `output_loading_info=True`) and executed CPU inference cleanly in our live benchmark (`28.8 ms` to `817.0 ms` warm latency; `1,545.4 MB` combined RSS when all 7 are cached).
- **Why the local pipeline failed in practice**:
  1. **Severe Crop Coverage Gaps for Tamil Nadu MVP Crops**: Out of KrishiGuard's core crops (**Turmeric, Tomato, Potato, Carrot, Garlic, Onion**), **4 crops (Turmeric, Carrot, Garlic, Onion) have zero local models** (`M06`–`M09` blocked/unavailable).
  2. **PlantVillage Domain-Shift & False `CROP_MISMATCH` (`M05`)**: `M05` (`mesabo/agri-plant-disease-resnet50`, trained on 38 PlantVillage classes) repeatedly misclassified real field potato/leaf images as `Tomato___Early_blight (0.862)`, `Pepper,_bell___Bacterial_spot (0.604)`, and `Strawberry___Leaf_scorch (0.149)`.
  3. **Gatekeeper & Conflict Deadlocks (`crop_router.py`)**: Because `M12` (`potato_convnext`) is a 3-class specialist (`Early Blight`, `Healthy`, `Late Blight`), `crop_router.py` added `M05` + `M04` as cross-crop/intra-crop gatekeepers. On 7 real uploaded test PNGs, `M12` vs `M05` vs `M04` frequently disagreed (`CONFLICTING_MODELS` on 2/7 images, `CROP_MISMATCH` on 1/7, and `M05` skipped on 1/7 when `M05` score `< 0.55`).
  4. **Preprocessing Mismatch on `M12`**: `models/potato_convnext/config.json` specifies `test_input_size: [3, 288, 288]`, whereas `crop_router.py:255` hardcodes `224x224`.
- **Why Gemini became primary**: `server/routes/toolsDisease.js:297` defaults `DISEASE_AI_PROVIDER` to `'gemini'` (`gemini-3.5-flash-lite`) to cover all crops (including Onion, Garlic, Carrot, Turmeric), pest identification (`toolsPest.js`), and bilingual English/Tamil explanations, keeping FastAPI V2 (`127.0.0.1:8000`) only as an optional fallback for supported crops.

---

## 2. Previous Local Inference Architecture
`Mobile App (toolsDiseaseService.ts)` → `Express POST /api/tools/disease/analyze (toolsDisease.js)` → `sharp` validation & resize → `FastAPI V2 POST /api/v2/disease/predict (models/api/disease_api_v2.py)` → `CropDiseaseRouter (models/router/crop_router.py)` → `models/knowledge/knowledge_engine.py` → `MongoDB CropDiagnosis`.

---

## 3. Current Gemini Architecture
`Mobile App` → `Express POST /api/tools/disease/analyze (toolsDisease.js:297-377)` → `sharp` preprocessing (`preprocessImageForAi`) → `geminiService.js` (`gemini-3.5-flash-lite`, MongoDB `AIAnalysisCache`, `AIUsageTracker` budgets: 20/day app, 10/day user) → `retrieveVerifiedAdvisory()` → `MongoDB CropDiagnosis` (`provider: 'gemini'`, `detectionType: 'GEMINI_VISUAL_SCREENING'`).  
If Gemini fails (outage/quota/timeout) and `DISEASE_LOCAL_FALLBACK_ENABLED !== 'false'` and `isCropSupportedByModels(canonicalCrop)` is true (`toolsDisease.js:380`), Express falls back to FastAPI V2.

---

## 4. Complete Model Inventory

| ID | Name / Repo | Architecture | Weight File | Size (Bytes) | License | Dataset | Input | Normalization | Runtime | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| **M01** | `Kashif-Mahmood007/peanut-leaf-disease-classifiers` | ResNet50 (`resnet50__P`) | `models/groundnut_resnet50/fold0.safetensors` | 49,254,898 | `cc-by-4.0` | Unverified | 224×224 (via 448×448 bicubic) | ImageNet | PyTorch + `torchvision` | `LOAD_OK` (CPU) |
| **M02** | `Huyt/rice-leaf-disease-efficientnet-b0` | EfficientNet-B0 | `models/rice_efficientnet_b0/model.safetensors` | 16,318,452 | `apache-2.0` | Unverified | 224×224 (bicubic, crop 0.875) | ImageNet | `timm` + PyTorch | `LOAD_OK` (CPU) |
| **M03** | `LishaV01/agriculture-crop-disease-detection` | ViT-Tiny (`vit-tiny-patch16-224`) | `models/agriculture_vit/model.safetensors` | 22,135,824 | `apache-2.0` | Unverified | 224×224 | `[0.5, 0.5, 0.5]` | `transformers` | `LOAD_OK` (CPU) |
| **M04** | `Arko007/agromind-plant-disease-nfnet` | NFNet-F1 | `models/agromind_nfnet_f1/model.safetensors` | 519,367,080 | `apache-2.0` | Unverified | 512×512 | `[0.5, 0.5, 0.5]` | `timm` + PyTorch | `LOAD_OK` (CPU) |
| **M05** | `mesabo/agri-plant-disease-resnet50` | ResNet50 | `models/mesabo_resnet50/model.safetensors` | 94,598,072 | `apache-2.0` | PlantVillage | 224×224 (bicubic, crop 0.875) | ImageNet | `transformers` (`ConvNextImageProcessor`!) | `LOAD_OK` (CPU) |
| **M06–M09** | Sorghum / Millet / Turmeric | — | None | 0 | — | — | — | — | — | `BLOCKED / UNAVAILABLE` |
| **M11** | `ixrbhii/cucumber-disease-convnext` | ConvNeXt-Small | `models/cucumber_convnext/model.safetensors` | 98,955,504 | `cc-by-4.0` | Unverified | 224×224 (288 test cfg) | ImageNet | `timm` + PyTorch | `LOAD_OK` (CPU) |
| **M12** | `ixrbhii/potato-disease-convnext` | ConvNeXt-Small | `models/potato_convnext/model.safetensors` | 98,947,806 | `cc-by-4.0` | Unverified | 224×224 (288 test cfg) | ImageNet | `timm` + PyTorch | `LOAD_OK` (CPU) |

---

## 5. Crop and Disease Coverage Matrix (MVP Focus)
- **Turmeric, Carrot, Garlic, Onion**: **0 local models** (100% dependent on Gemini or expert referral).
- **Tomato**: `M05` (10 PlantVillage tomato classes), `M04` (10 tomato classes).
- **Potato**: `M12` (3 classes: `Early Blight`, `Healthy`, `Late Blight`), `M05` (3 PlantVillage potato classes), `M04` (3 potato classes), `M03` (potato subset).
- **Rice (Paddy)**: `M02` (17 classes), `M03` (rice classes), `M04` (4 classes).
- **Groundnut**: `M01` (5 classes); **Cucumber**: `M11` (8 classes), `M04` (2 binary classes).

---

## 6. Model Loading Results
All 7 local checkpoints (`M01`–`M05`, `M11`, `M12`) passed strict weight loading (`strict=True` / `output_loading_info=True` with zero missing/mismatched keys) on CPU (`torch 2.16.0+cpu`). No corrupted weights or missing Python dependencies were observed.

---

## 7. Preprocessing Findings
- **EXIF & Color**: `crop_router.py:139` correctly applies `ImageOps.exif_transpose(...).convert("RGB")`.
- **Confirmed Mismatch (`M12`)**: `models/potato_convnext/config.json:19-25` defines `test_input_size: [3, 288, 288]`, whereas `models/router/crop_router.py:255-261` forces `T.Resize((224, 224), interpolation=BILINEAR)`.
- **Processor Type Anomaly (`M05`)**: `crop_router.py:217` loads `ConvNextImageProcessor` for `M05` (a ResNet50) because `models/mesabo_resnet50/preprocessor_config.json` sets `"image_processor_type": "ConvNextFeatureExtractor"`; resizing/normalization parameters remain valid ImageNet (`224`, `0.875`, `[0.485, 0.456, 0.406]`).
- **`M04` Incomplete `labels.txt`**: `models/agromind_nfnet_f1/labels.txt` has only 38 lines vs 88 classes; `crop_router.py:239` correctly uses `config.json` (`class_names`, 88 classes) instead.

---

## 8. Dataset Limitations
- `M05` is explicitly documented as **PlantVillage** (controlled lab-background single leaves), which does not generalize reliably to complex field lighting, soil backgrounds, or multi-leaf scenes.
- `M01`–`M04`, `M11`, `M12` have **Unverified** dataset licenses and undocumented field-validation metrics (`ACCURACY_UNVALIDATED`).
- `M12` has only 3 classes (`Early Blight`, `Healthy`, `Late Blight`) and cannot represent nutrient deficiencies, viral mosaic, or non-potato leaves without an external out-of-distribution/crop gatekeeper.

---

## 9. Prediction Failure Evidence (Controlled Local Tests)
Evaluated 7 unique uploaded PNGs from `server/uploads/tools-disease/6b295ecc96967ae174f67e75/` + 2 synthetic quality probes through `CropDiseaseRouter.predict("potato", ...)` (without Gemini; ground-truth labels not independently verified):
1. **`img[a1ade00513da]` (733×717)**: `UNCERTAIN_PREDICTION (CONFLICTING_MODELS)` — `M12=Late Blight (0.688)`, `M05=Potato___healthy (0.272)`, `M04=Pepper_bell__healthy (0.849)`.
2. **`img[ea499111b375]` (448×342)**: `UNCERTAIN_PREDICTION (CONFLICTING_MODELS)` — `M12=Late Blight (0.826)`, `M05=Tomato___Early_blight (0.350)`, `M04=Soybean__powdery_mildew (0.182)`.
3. **`img[2b14aa4faa09]` (411×372)**: `PROVISIONAL_OK` — `M12=Early Blight (0.927)`, yet `M05=Strawberry___Leaf_scorch (0.149)` and `M04=Cassava__bacterial_blight (0.510)` (skipped because `M05 < 0.55`).
4. **`img[0212006257ca]` (452×355)**: `CROP_MISMATCH` — `M12=Late Blight (0.855)`, `M05=Tomato___Early_blight (0.862 >= 0.85)`, `M04=Cassava__healthy (0.591)`.
5. **`img[718b279bb135]` (367×356)** & **`img[06118dafe886]` (751×695)**: `PROVISIONAL_OK` — `M12=Early Blight (0.721/0.723)`, `M04=Potato__early_blight (0.925/0.9999)`, while `M05` misclassified both as `Pepper,_bell___Bacterial_spot (0.604/0.610)`.
6. **`img[cb9b9e8c81e0]` (882×681)**: `PROVISIONAL_OK` — all 3 agreed (`M12=0.919`, `M05=0.757`, `M04=0.829` Late Blight).
7. **`uniform_green` (256×256)**: Correctly flagged `LOW_IMAGE_QUALITY` (`std_luma < 8.0`), though `M12` still output `Healthy (0.538)`.
8. **`blurry_leaf` (radius=12 Gaussian blur)**: Bypassed `LOW_IMAGE_QUALITY` (`std_luma >= 8.0`) and triggered `CROP_MISMATCH` (`M05=Tomato___Tomato_Yellow_Leaf_Curl_Virus 0.837`, `M04=Corn__healthy`).

---

## 10. Performance Measurements (CPU: `torch 2.16.0+cpu`, 10 threads)

| Model | Load Time (ms) | Cold Inference (ms) | Warm Inference (ms) | Cumulative Process RSS (MB) |
|---|---|---|---|---|
| **M01** | 18,814.8 | 83.8 | 62.2 | 482.1 |
| **M02** | 142.4 | 47.9 | 28.9 | 501.5 |
| **M03** | 262.9 | 30.4 | 28.8 | 533.9 |
| **M04** | 1,678.3 | 813.0 | 817.0 | 1,106.6 |
| **M05** | 261.7 | 68.3 | 53.0 | 1,213.5 |
| **M11** | 725.9 | 111.6 | 104.3 | 1,351.4 |
| **M12** | 640.3 | 105.1 | 105.4 | 1,545.4 |

*Note: Android on-device compatibility is unverified; `M04` (519 MB weights, 817 ms CPU) is unsuitable for low-end mobile deployment without conversion/quantization.*

---

## 11. Confirmed Root Causes
1. **Training Dataset / Domain Shift (`M05`, `M12`)** — *Confirmed (`crop_router.py:348-460`, benchmark output)* — High severity. Requires dataset/model replacement or fine-tuning on real field images.
2. **Missing MVP Crop Coverage (Turmeric, Onion, Garlic, Carrot)** — *Confirmed (`model_registry.json`, `CROP_DISEASE_COVERAGE_MATRIX.md`)* — High severity. Requires new/fine-tuned crop models or retaining Gemini for uncovered crops.
3. **Closed-Set Softmax / Gatekeeper Threshold Fragility (`crop_router.py:376-423`)** — *Confirmed* — Medium-High severity. Software fix + OOD calibration needed.
4. **Preprocessing Resolution Mismatch (`M12`: 224 vs 288)** — *Confirmed (`crop_router.py:255` vs `potato_convnext/config.json:20`)* — Low-Medium severity. Software fix.
5. **Blurry Image Detection Gap (`crop_router.py:155-169`)** — *Confirmed* (`std_luma` alone misses Gaussian blur; Laplacian variance needed) — Medium severity. Software fix.

---

## 12. Gemini Dependency Map
If Gemini (`GEMINI_API_KEY`) were removed today:
1. **Primary Crop Disease Screening (`server/routes/toolsDisease.js:297-377`)**: Stops for **all** crops unless `DISEASE_AI_PROVIDER` is switched; even with fallback enabled, **Onion, Garlic, Carrot, Turmeric** have zero local models.
2. **Pest Identification (`server/routes/toolsPest.js:162`, `server/services/toolsPestService.js`)**: **100% stops** (no local pest vision models exist).
3. **Conversational Agri Chat (`server/routes/chat.js:910-968`)**: **100% stops** (Soil Health RAG does NOT use Gemini and remains unaffected).

---

## 13. Reusable Components
- Express upload validation, `sharp` EXIF/resize/SHA-256 pipeline, `CropDiagnosis` MongoDB schema, `AIAnalysisCache`, `models/knowledge/knowledge_engine.py`, `mobile app/services/toolsDiseaseService.ts`, and `mobile app/app/tools/disease-prediction.tsx` / `disease-result.tsx`.

---

## 14. Components Requiring Replacement
- `M05` (`mesabo/agri-plant-disease-resnet50`) as a real-field gatekeeper (PlantVillage domain shift causes false `CROP_MISMATCH`).
- `M04` (`agromind_nfnet_f1`, 519 MB / 817 ms CPU) for mobile/lightweight targets.
- `M06`–`M09` placeholder entries (never downloaded/blocked).

---

## 15. Recommended Next Development Phase (Option F — Combined Approach)
1. **Software Fixes (Fastest win)**: Fix `M12` `288×288` input resolution, add Laplacian blur rejection in `assess_image_quality`, and remove `M05` as a hard `CROP_MISMATCH` gatekeeper over specialist models.
2. **Targeted Model Replacement & Fine-Tuning**: Replace `M05` + missing MVP crops (**Turmeric, Onion, Garlic, Carrot, Tomato, Potato**) using a modern lightweight backbone (e.g., ConvNeXt-Tiny / MobileNetV3 / EfficientNet-B0 for TFLite/ONNX Android readiness) fine-tuned on verified real-field agricultural datasets + a dedicated **non-plant / crop-gate** classifier.
3. **Hybrid Routing**: Keep Gemini as an optional cloud fallback/assistant for uncovered crops and pests while gradually shifting verified MVP crops to calibrated local models.

---

## 16. Remaining Uncertainties
- Ground-truth labels for the 7 uploaded PNGs in `server/uploads/tools-disease/` are not verified, so precision/recall/F1 and confusion matrices cannot be computed without a labeled field dataset.
- True on-device Android NPU/CPU latency and memory footprint are unverified (requires TFLite/ONNX export and physical device profiling).
