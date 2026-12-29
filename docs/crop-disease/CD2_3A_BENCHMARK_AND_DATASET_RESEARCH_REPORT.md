# CD2.3A — Benchmark Correction & Independent Dataset Research Report

**Date:** 2026-12-27  
**Available E: Drive Storage:** `4.73 GB` free (`7.24 GB` used)  
**Deliverables:**
- `docs/crop-disease/CD2_3A_BENCHMARK_AND_DATASET_RESEARCH_REPORT.md`
- `docs/crop-disease/cd2_3a_corrected_benchmark_results.json`
- `docs/crop-disease/cd2_3a_dataset_registry.json`
- `docs/crop-disease/cd2_3a_foundation_model_shortlist.json`

---

## 1. Benchmark Errors Identified & Corrected
In `models/tests/benchmark_cd2_2.py`, `normalize_condition()` stripped the crop prefix (e.g., `Potato__early_blight` and `Tomato___Late_blight` became `early_blight` and `late_blight`), **falsely counting wrong-crop predictions as correct**:
- **Corrected in `models/tests/cd2_3a_strict_scorer.py`**: Requires **both** `canonical_crop == gt_crop` AND `canonical_disease == gt_disease`, preserves wrong-crop errors, computes balanced accuracy, macro precision/recall/F1, confusion matrices, coverage & accepted accuracy at `0.45`, unknown-image false acceptance rate, and marks zero-denominator metrics (e.g., `healthy_to_disease_fpr` when `healthy_gt == 0`) as `"UNAVAILABLE"`.

---

## 2. Corrected Evaluation Metrics (Recalculated Without Re-Running Inference)

### 2.1 Potato Independent (`n=4`: 2 Late Blight, 2 Early Blight)
| Model | CD2.2 Acc | **CD2.3A Strict Acc** | Balanced Acc | Macro F1 | Wrong-Crop Errors | High-Conf Wrong (>=0.70) | Unknown False Accept (@0.45) | Healthy-to-Disease FPR |
|---|---|---|---|---|---|---|---|---|
| **V3-M02_potato_224** | 50.0% | **50.0%** | 0.500 | 0.333 | 0 | 2 | 100% (2/2) | `UNAVAILABLE` |
| **V3-M02_potato_288** | 50.0% | **50.0%** | 0.500 | 0.333 | 0 | 0 | 100% (2/2) | `UNAVAILABLE` |
| **M04_agromind_512** | 50.0% | **50.0%** | 0.500 | 0.667 | 2 | 0 | 100% (2/2) | `UNAVAILABLE` |
| **M05_mesabo_224** | 25.0% | **0.0%** | 0.000 | 0.000 | **4** | 0 | 0% (0/2) | `UNAVAILABLE` |

### 2.2 Tomato Independent (`n=3`: 2 Late Blight, 1 Early Blight)
| Model | CD2.2 Acc | **CD2.3A Strict Acc** | Balanced Acc | Macro F1 | Wrong-Crop Errors | High-Conf Wrong (>=0.70) | Unknown False Accept (@0.45) | Healthy-to-Disease FPR |
|---|---|---|---|---|---|---|---|---|
| **V3-M01_tomato_224** | 66.7% | **66.7%** | 0.750 | 0.667 | 0 | 1 | 0% (0/2) | `UNAVAILABLE` |
| **V3-M01_tomato_288** | 66.7% | **66.7%** | 0.750 | 0.667 | 0 | 1 | 0% (0/2) | `UNAVAILABLE` |
| **M04_agromind_512** | 66.7% | **0.0%** | 0.000 | 0.000 | **3** | 3 | 100% (2/2) | `UNAVAILABLE` |
| **M05_mesabo_224** | 66.7% | **33.3%** | 0.250 | 0.333 | **2** | 0 | 0% (0/2) | `UNAVAILABLE` |

---

## 3. Focused Automated Test Results
- `python -m models.tests.test_cd2_3a_strict_scorer`: **PASS** (verified wrong-crop rejection, `healthy_to_disease_fpr` calculation vs `"UNAVAILABLE"`, high-conf wrong count, and unknown-image false acceptance).
- `python -m models.tests.cd2_3a_strict_scorer`: **PASS** (generated `docs/crop-disease/cd2_3a_corrected_benchmark_results.json`).

---

## 4. Verified Preprocessing Requirements
Inspected `config.json` and `README.md` for **V3-M01** (`tomato_convnext`), **V3-M02/M12** (`potato_convnext`), and archived **M11** (`cucumber_convnext`):
- All three are `convnext_small` (`timm`, ImageNet `mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`).
- **Training resolution**: All three READMEs explicitly state: *"The training images were resized to 224 × 224 without cropping"*. `config.json` lists `input_size: [3, 224, 224]` and `test_input_size: [3, 288, 288]`, `interpolation: bilinear`, `crop_pct: 1.0`.
- `288×288` is **not** assumed to be the true training preprocessing merely because it lowered confidence on 2 images; `224×224` bilinear resize (no crop) matches the documented training transform.

---

## 5. Independent Dataset Research & Risks (`cd2_3a_dataset_registry.json`)
- **FieldPlant (IEEE Access 2023, DOI `10.1109/ACCESS.2023.3263042`, CC BY 4.0)**: `APPROVED_FOR_COLLECTION` — 5,170 raw field images / 8,629 pathologist-annotated leaves across **Tomato, Cassava, Maize**. Low PlantVillage overlap; verify perceptual hashes against LeafNet.
- **PLDD-UP (Mendeley Data, DOI `10.17632/3j4nfkvp2n.1`, CC BY 4.0)**: `REQUIRES_LABEL_VERIFICATION` — 15,519 Indian **Potato** images (`Early Blight`, `Late Blight`, `Healthy`); must separate original vs augmented images before test use.
- **Brinjal Leaf & Fruit Dataset (Mendeley Data, DOI `10.17632/nft66vt53x.2`, CC BY 4.0)**: `REQUIRES_LABEL_VERIFICATION` — South Asian **Brinjal** field data.
- **Okra Field Dataset (Mendeley Data, CC BY 4.0)**: `REQUIRES_LABEL_VERIFICATION` — South Asian **Okra** field data.
- **PlantDoc (IIT Gandhinagar 2020, DOI `10.1145/3371158.3371196`, CC BY 4.0)**: `POTENTIAL_TRAINING_OVERLAP` — LeafNet frequently ingests PlantDoc; supplementary only after perceptual-hash deduplication.
- **Evaluation Split Design**: Separate **reference** (calibration/retrieval), **calibration** (OOD & confidence thresholds), and **final test** (>=100 independent images/class where feasible, including Healthy, non-plant/soil, wrong-crop, pest, and degraded photos, grouped by farm/plant). Until >=100 verified images/class are collected, crops remain **not ready for production validation**.

---

## 6. Foundation Model Shortlist (`cd2_3a_foundation_model_shortlist.json`)
1. **`facebook/dinov2-small`** (`ViT-S/14`, `22.06M` params, `~88 MB`, `384-d` embeddings, `Apache-2.0`, trained on LVD-142M — zero PlantVillage overlap). Strong candidate for **plant/non-plant OOD detection, crop gatekeeping, and visual similarity**.
2. **`timm/convnext_tiny.fb_in22k_ft_in1k`** (`ConvNeXt-Tiny`, `28.6M` params, `~114 MB`, `768-d`, `Apache-2.0`). Lightweight backbone for **future fine-tuning and Android TFLite/ONNX deployment**.
*(Neither can diagnose diseases directly without calibration/validation.)*

---

## 7. Recommended 3 Crop Candidates & Proposed CD2.3B Plan
- **Recommended 3 Crops**: **Tomato**, **Potato**, and **Brinjal** (strongest Tamil Nadu relevance + independent CC BY 4.0 dataset availability via FieldPlant, PLDD-UP, and Mendeley Brinjal).
- **Estimated Storage (preserving >3 GB free of 4.73 GB)**: `dinov2-small` (~88 MB) + curated evaluation subset (~400–600 MB raw test images for Tomato, Potato, Brinjal + negatives) = **~0.5–0.7 GB**, leaving **~4.0 GB free**.
- **Proposed CD2.3B**: Download `facebook/dinov2-small` + curated independent evaluation subsets (FieldPlant Tomato, PLDD-UP Potato deduplicated raw subset, Mendeley Brinjal subset), run perceptual-hash deduplication against LeafNet, and benchmark OOD plant/crop gatekeeping + calibrated disease accuracy.
