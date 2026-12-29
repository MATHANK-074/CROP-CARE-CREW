# CD2.2 — Controlled Pretrained Model Download & Independent Benchmarking Report

**Date:** 2026-12-27  
**Machine-Readable Results:** `docs/crop-disease/cd2_2_benchmark_results.json`  
**Runtime:** Python `3.12.10`, PyTorch `2.16.0+cpu`, `CUDA: False`, `10` CPU threads

---

## 1. Model Source Verification

| Candidate | Repository URL | Pinned Commit SHA | Last Modified | Author | Architecture | License | Self-Reported Metrics (Not Independently Verified) |
|---|---|---|---|---|---|---|---|
| **V3-M01 (Tomato)** | `https://huggingface.co/ixrbhii/tomato-disease-convnext` | `a8fbdef1783c0016f67fe5e2c12ff835cfa9322a` | `2026-10-04T17:29:56Z` | IXR (`agritechixr`) | `convnext_small` (`timm`, 13 classes) | `cc-by-4.0` | 93.4% acc, 0.932 macro-F1 on 1,796 held-out LeafNet + author photos |
| **V3-M02 (Potato)** | `https://huggingface.co/ixrbhii/potato-disease-convnext` | `c14b0e9b3410078e16d9df8a001e8d5caad90f06` | `2026-10-04T17:29:37Z` | IXR (`agritechixr`) | `convnext_small` (`timm`, 3 classes) | `cc-by-4.0` | 96.0% acc, 0.971 macro-F1 on 247 held-out LeafNet + author photos |

---

## 2. Download Inventory & SHA-256 Checksums
- **`models/v3_candidates/tomato_convnext/`** (newly downloaded at pinned revision `a8fbdef1783c0016f67fe5e2c12ff835cfa9322a`):
  - `README.md`: `3,164` bytes | SHA-256: `3DCDE9CE44B6E60E9A9AB8BDD71054F886FEBFC718E631874DEE0FBE8ADB98DE`
  - `config.json`: `1,479` bytes | SHA-256: `B739655A7BB2AB5257D14380D9C63D3F6932A5DA349567069BA775F204D1FE43`
  - `model.safetensors`: `98,963,202` bytes | SHA-256: `0549A2270FCB4DE69AAC2C249AC905F8CDE4DBC514CAB807626B1826ECB63B4F`
- **`models/v3_candidates/potato_convnext/`** (hardlinked from existing `models/potato_convnext/` with 0 extra disk bytes; no duplicate download):
  - `model.safetensors`: `98,947,806` bytes | SHA-256: `6B41C5F7D58120C7F8025F804A23699FDC8DBE2E2FCC9538DBC71664C0FAB063`
- Large `.safetensors` weights are excluded from Git via `models/.gitignore`. Free disk space on `E:\` before download: `2.50 GB`.

---

## 3. Model Loading Results
All tested models (**V3-M01**, **V3-M02**, **M04**, **M05**) loaded strictly (`strict=True` / `output_loading_info=True`) with zero missing or randomly initialized keys, deterministic `eval()` mode, and CPU inference compatibility.

---

## 4. Training Dataset Provenance
Both **V3-M01** and **V3-M02** were trained on **`enalis/LeafNet` (CC-BY-4.0)** plus the authors' own field photographs. Their model cards explicitly warn: *"Test photos come from the same datasets the model learned from, so real field photos score lower."* Notice also class imbalance in V3-M02's test split (`117` Early Blight, `115` Late Blight, `15` Healthy) and mixed pest/disease classes in V3-M01 (`Leaf Miner`, `Spider Mites` alongside fungal/bacterial/viral diseases).

---

## 5. Independent Test Dataset Provenance
Downloaded **9** CC-licensed / Public Domain independent photographs via Wikimedia Commons API (`models/v3_candidates/benchmark_images/manifest.json`), strictly separate from LeafNet and PlantVillage:
- `potato_late_blight` (`n=2`), `potato_early_blight` (`n=2`), `tomato_late_blight` (`n=2`), `tomato_early_blight` (`n=1`), `negative_soil` (`n=2`).
- Plus **4** synthetic quality/negative probes (`uniform_green`, `dark_leaf`, `overexposed_leaf`, `blurry_leaf`) and **7** unverified local uploaded PNGs (reported separately without ground-truth accuracy claims).

---

## 6. Per-Image & Confusion Summary (Independent Ground-Truth Subset)
Because the independent sample size is small (`n=4` Potato, `n=3` Tomato, `n=2` Soil) and lacks verified `Healthy` independent photos, metrics below are **preliminary only** and fall well below the >=90% production target:

### 6.1 Potato Independent (`n=4`: 2 Late Blight, 2 Early Blight)
| Model Variant | Accuracy | Late Blight Recall | Early Blight Recall | High-Conf Wrong (>=0.70) |
|---|---|---|---|---|
| **V3-M02_potato_224** | **50.0% (2/4)** | 2/2 (100%) | 0/2 (0% — both predicted Late Blight) | 2 |
| **V3-M02_potato_288** | **50.0% (2/4)** | 2/2 (100%) | 0/2 (0% — both predicted Late Blight) | 0 |
| **M04_agromind_512** | **50.0% (2/4)** | 1/2 (50%) | 1/2 (50%) | 0 |
| **M05_mesabo_224** | **25.0% (1/4)** | 1/2 (50%) | 0/2 (0%) | 0 |

### 6.2 Tomato Independent (`n=3`: 2 Late Blight, 1 Early Blight)
| Model Variant | Accuracy | Late Blight Recall | Early Blight Recall | High-Conf Wrong (>=0.70) |
|---|---|---|---|---|
| **V3-M01_tomato_224** | **66.7% (2/3)** | 1/2 (50%) | 1/1 (100%) | 1 |
| **V3-M01_tomato_288** | **66.7% (2/3)** | 1/2 (50%) | 1/1 (100%) | 1 |
| **M04_agromind_512** | **66.7% (2/3)** | 1/2 (50%) | 1/1 (100%) | 1 |
| **M05_mesabo_224** | **66.7% (2/3)** | 2/2 (100%) | 0/1 (0%) | 0 |

---

## 7. Wrong-Crop & Unknown-Image Rejection Results (100% False Acceptance Without Gatekeeper)
All tested models are closed-set softmax classifiers and **failed to reject bare soil images**:
- `negative_soil_1.jpg`: `M04` predicted `Potato__early_blight (0.8007)`, `V3-M02_224` predicted `Early Blight (0.5499)`, `M05` predicted `Grape___Leaf_blight (0.3700)`.
- `negative_soil_2.jpg`: `M04` predicted `Wheat__healthy (1.0000)`, `V3-M02_224` predicted `Early Blight (0.8252)`, `V3-M01_224` predicted `Fusarium Wilt (0.3732)`.

---

## 8. CPU Performance Measurements
| Model Variant | Load (ms) | Cold Inference (ms) | Warm Inference (ms) | Cumulative Process RSS (MB) |
|---|---|---|---|---|
| `V3-M01_tomato_224` | 2,563.5 | 766.8 | 583.5 | 566.1 |
| `V3-M01_tomato_288` | 2,593.2 | 821.8 | 763.3 | 777.8 |
| `V3-M02_potato_224` | 2,628.6 | 725.6 | 534.6 | 974.1 |
| `V3-M02_potato_288` | 2,793.7 | 803.1 | 770.6 | 1,158.9 |
| `M04_agromind_512` | 7,583.1 | 3,758.6 | 3,742.0 | 1,690.5 |
| `M05_mesabo_224` | 1,441.4 | 390.0 | 331.9 | 1,777.8 |

---

## 9. Model Acceptance Decisions

| Model | Decision | Justification |
|---|---|---|
| **V3-M01 (`tomato_convnext`)** | `REQUIRES_MORE_TEST_DATA` & `REQUIRES_REJECTION_MECHANISM` | 13 documented tomato classes, clean `cc-by-4.0` license, 66.7% on tiny `n=3` field sample; closed-set classifier accepts bare soil as `Fusarium Wilt`. |
| **V3-M02 / M12 (`potato_convnext`)** | `REQUIRES_PREPROCESSING_FIX`, `REQUIRES_MORE_TEST_DATA` & `REQUIRES_REJECTION_MECHANISM` | 50.0% on `n=4` field sample (0/2 Early Blight recalled); `224x224` produced 2 high-conf errors (`>=0.70`), `288x288` reduced those to 0; predicted `Early Blight (0.825)` on bare soil. |
| **M04 (`agromind_nfnet_f1`)** | `REJECTED` (for production/mobile) | 519 MB weights, `3,742 ms` CPU inference at `512x512`, predicted `Wheat__healthy (1.000)` on bare soil. |
| **M05 (`mesabo_resnet50`)** | `REJECTED` | PlantVillage domain shift (`25%` on independent Potato field photos, frequent cross-crop misclassifications). |

---

## 10. Third-Crop Candidate Shortlist (Metadata Inspected Only — Not Downloaded)
Checked HuggingFace availability across Bell Pepper, Chilli, Cucumber, Brinjal, Okra, Cassava, Cabbage, and Cauliflower:
1. **`ixrbhii/brinjal-disease-convnext`** (`https://huggingface.co/ixrbhii/brinjal-disease-convnext`) — `convnext_small`, `cc-by-4.0`, 8 classes (`Begomovirus`, `Verticillium Wilt`, `Nutrient Deficiency`, `Shoot and Fruit Borer`, `MIT/EB Pest Damage`, `Healthy`, `Cercospora Spot`, `Phomopsis Fruit Rot`), LeafNet + author photos, self-reported 98.0% / 0.976 F1 on 587 held-out photos. **Recommended 3rd V3 crop** (strong Tamil Nadu relevance + already in V3 6-crop scope!).
2. **`ixrbhii/okra-disease-convnext`** (`https://huggingface.co/ixrbhii/okra-disease-convnext`) — `convnext_small`, `cc-by-4.0`, 6 classes (`Alternaria Leaf Spot`, `Cercospora Leaf Spot`, `Downy Mildew`, `Healthy`, `Leaf Curl Virus`, `Phyllosticta Leaf Spot`), self-reported 97.5% / 0.977 F1 on 399 photos.
3. **`ixrbhii/cassava-disease-convnext`** (`https://huggingface.co/ixrbhii/cassava-disease-convnext`) — `convnext_small`, `cc-by-4.0`, 5 classes (`Healthy`, `Bacterial Blight`, `Brown Spot`, `Green Mite`, `Mosaic Virus`), self-reported 95.3% / 0.955 F1 on 721 photos.
4. **`ixrbhii/cucumber-disease-convnext`** (`M11`, already on disk at `models/cucumber_convnext/`) — `convnext_small`, `cc-by-4.0`, 8 classes, self-reported 97.9% / 0.971 F1 on 819 photos (outside V3 6-crop scope).
5. Bell Pepper, Chilli, Cabbage, Cauliflower: `ixrbhii/<crop>-disease-convnext` returned HTTP 401/not found under those exact slugs.

---

## 11. Recommended Next Phase & Remaining Limitations
- **Next Phase**: Expand independent Indian field-labelled test dataset (including `Healthy` leaves, `Brinjal`, `Okra`, `Cassava`, and non-plant/soil negatives) and design a **two-stage plant/crop gatekeeper + OOD rejection mechanism** before integrating V3-M01/V3-M02 or downloading `brinjal-disease-convnext`.
- **Limitations**: Small independent test sample (`n=9` Wikimedia Commons images), zero independent `Healthy` Tomato/Potato samples retrieved from Commons in this pass, and unverified on-device Android TFLite/ONNX performance.
