# CD2.4A — Deep Error Analysis & Dataset Gap Correction Report

**Status:** Analysis & Planning Complete (NO Models Trained, NO Downloads Executed — Awaiting Approval for CD2.4B)  
**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  
**Free Disk Space (`E:`):** `4.46 GB` (above `3.0 GB` reserve)

---

## 1. Verified Metric Denominators & Evaluation Integrity Findings

Audit source: [cd2_4a_error_breakdown.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_4a_error_breakdown.json) (`manifestAudit` & `potatoHybridReconciliation`) and [test_cd2_4a_integrity.py](file:///E:/CROP-CARE-CREW/models/tests/test_cd2_4a_integrity.py).

- **Manifest Reconciliation (`663` total images):**
  - `reference`: `183` images (`potato=67`, `tomato=99`, `brinjal=14`, `negative=3`)
  - `calibration`: `188` images (`potato=69`, `tomato=97`, `brinjal=18`, `negative=4`)
  - `final_test`: `292` images (`potato=197`, `brinjal=55`, `tomato=36`, `negative=4`)
  - `197` Potato `final_test` = `177` eligible (`healthy=60`, `late_blight=59`, `early_blight_fungi=58`) + `20` `pest_damage`.
  - `177 + 20 + 55 + 36 + 4 = 292`.
- **Zero Leakage & Zero Duplicates:**
  - `duplicateImageIds`: `0`
  - `crossSplitSha256Leaks`: `0`
  - `withinSplitSha256Duplicates`: `0`
  - `crossSplitPerceptualHashMatches`: `0`
- **Negative Sample Reuse:** The `4` `final_test` negative samples (`farming_equipment=2`, `weeds=2`) are reused across Potato, Brinjal, and Tomato evaluations solely to compute `unknown_false_acceptance_rate` (`unknown_sample_count: 4`) and are **not** included in the `177`, `55`, or `36` denominators.
- **Potato Hybrid Reconciliation (`177` samples):**
  - `ACCEPTED`: `57` (`32.20%` coverage) → `52` correct (`91.23%` accepted accuracy) + `5` incorrect (`1` `healthy`→`late_blight`, `1` `late_blight`→`early_blight_fungi`, `3` `early_blight_fungi`→`late_blight`).
  - `Abstained`: `120` (`67.80%` abstention) = `107` `CONFLICTING_EVIDENCE` + `6` `UNSUPPORTED_CONDITION` + `4` `CROP_MISMATCH` + `3` `LOW_CONFIDENCE`.
  - `57 + 120 = 177`.
- **Integrity Bug Found in CD2.3C `compute_metrics` Confusion Matrix Attribution:**
  - **Confirmed Finding:** In [run_cd2_3c_evaluation.py](file:///E:/CROP-CARE-CREW/models/tests/run_cd2_3c_evaluation.py#L118-L137), `approach_b_retrieval` computed `top_crop` from unfiltered `all_h` while `ret_d` came from `crop_filter=r["crop"]`. When `top_crop != r["crop"]` (`5` Potato samples, `4` Brinjal samples), `compute_metrics` correctly marked `is_ok = False` and incremented `wrong_crop_errors`, **but** the `confusion_matrix` `else:` branch recorded `pd` (`ret_d`) under the condition name instead of `WRONG_CROP:<pred_crop>`.
  - Historical CD2.3C JSON files were preserved untouched; corrected confusion matrices separating `WRONG_CROP:<crop>` are reported in [cd2_4a_error_breakdown.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_4a_error_breakdown.json) and guarded by [test_cd2_4a_integrity.py](file:///E:/CROP-CARE-CREW/models/tests/test_cd2_4a_integrity.py).
- **Accepted Accuracy Warning:** Approach C's `91.23%` accepted accuracy on Potato (`52/57`) and `100.00%` on Tomato (`13/13`) reflect high-precision gating at the cost of `67.80%` and `63.89%` abstention, respectively, and must not be cited without coverage.

---

## 2. Crop-Wise Root Cause Analysis & Corrected Confusion Matrices

### A. Potato (`final_test`, `n=177` + `20` `pest_damage`)
- **Verified Metrics (CD2.3C):** ConvNeXt `V3-M02` `46.89%` (`80.00%` healthy-to-disease FPR), DINOv2 Retrieval `72.32%`, Hybrid `91.23%` accepted (`67.80%` abstention, `107` `CONFLICTING_EVIDENCE`).
- **Confirmed Root Causes:**
  1. **Severe `V3-M02` `late_blight` Bias:** `V3-M02` predicted `late_blight` on **`150 / 177` (`84.75%`)** eligible Potato field images (`healthy=13`, `early_blight=14`), with mean wrong-prediction confidence `0.6755` (`39` wrong predictions `>= 0.70`).
  2. **Hybrid `CONFLICTING_EVIDENCE` Cascade:** Because `V3-M02` forced `48/60` `healthy` and `44/58` `early_blight_fungi` into `late_blight` while DINOv2 retrieval correctly identified `healthy` (`56/60`) and `early_blight_fungi` (`36/58`), Approach C triggered `CONFLICTING_EVIDENCE` on `107` samples (`49` `healthy`, `38` `early_blight_fungi`, `20` `late_blight`).
  3. **High Inter-Class Visual Similarity in Field Potato:** DINOv2 class centroid similarity between `potato:early_blight_fungi` and `potato:late_blight` is **`0.9369`**, and `potato:early_blight_fungi` vs `potato:pest_damage` is **`0.9501`**, explaining why DINOv2 retrieval confused `14` `late_blight`→`early_blight_fungi` and `6` `early_blight_fungi`→`late_blight` + `4` `pest_damage`.
  4. **Preprocessing & Label-Mapping Notes:** `potato_convnext/config.json` specifies `input_size: [3, 224, 224]` and `test_input_size: [3, 288, 288]` (`run_cd2_3c_evaluation.py` used `224x224` bilinear). Additionally, `potato:early_blight_fungi` originates from `"Fungi"` in `Project-AgML/potato_leaf_disease_classification` (Shabrina et al., 2024), which is broader than strict `Early Blight`.
- **Hypothesis (Requires Ablation):** `V3-M02` `late_blight` collapse is primarily driven by PlantVillage-style clean-background training domain shift onto uncontrolled field backgrounds (`1500x1500` field images), potentially compounded by `224` vs `288` test resolution.

**Potato DINOv2 Retrieval Corrected Confusion Matrix (`n=177`):**

| Ground Truth \ Pred | `healthy` | `early_blight_fungi` | `late_blight` | `pest_damage` | `WRONG_CROP:tomato` |
|---|---:|---:|---:|---:|---:|
| `healthy` (`60`) | **56** | 0 | 4 | 0 | 0 |
| `late_blight` (`59`) | 6 | 14 | **36** | 2 | 1 |
| `early_blight_fungi` (`58`) | 8 | **36** | 6 | 4 | 4 |

### B. Brinjal (`final_test`, `n=55`, Retrieval-Only)
- **Verified Metrics:** Retrieval `63.64%` overall, `healthy` recall `100.00%` (`26/26`), `bacterial_wilt` recall `31.03%` (`9/29`).
- **Confirmed Root Causes:**
  1. **Small & Dispersed Reference Set:** Only `8` `bacterial_wilt` and `6` `healthy` reference embeddings exist. `brinjal:bacterial_wilt` within-class similarity is `0.6332` (min `0.4152`) vs `0.8363` for `brinjal:healthy`.
  2. **Cross-Class & Cross-Crop Overlap:** `brinjal:bacterial_wilt` centroid is almost equally close to `brinjal:healthy` (`0.6263`), `tomato:early_blight` (`0.6269`), and `tomato:late_blight` (`0.6194`). Consequently, `11/29` `bacterial_wilt` samples matched `healthy`, `5/29` fell below `min_plant_sim` (`UNKNOWN_INPUT`), and `4/29` matched `WRONG_CROP:tomato`.
  3. **Diagnostic Limitation:** Systemic bacterial wilt (*Ralstonia solanacearum*) manifests primarily as whole-plant wilting/vascular browning rather than localized leaf spots; single-leaf photos alone are insufficient for reliable production diagnosis.

**Brinjal DINOv2 Retrieval Corrected Confusion Matrix (`n=55`):**

| Ground Truth \ Pred | `healthy` | `bacterial_wilt` | `UNKNOWN_INPUT` | `WRONG_CROP:tomato` |
|---|---:|---:|---:|---:|
| `healthy` (`26`) | **26** | 0 | 0 | 0 |
| `bacterial_wilt` (`29`) | 11 | **9** | 5 | 4 |

### C. Tomato (`PlantDoc`, Exploratory Only — `eligibleForFinalEvaluation: false`, `n=36`)
- **Verified Metrics:** ConvNeXt `V3-M01` `66.67%`, DINOv2 Retrieval `47.22%`, Hybrid `13/13` accepted (`100.00%`) with `63.89%` abstention.
- **Confirmed Root Causes:**
  1. **Extreme Within-Class Heterogeneity in PlantDoc:** Reference within-class cosine similarities are very low (`tomato:healthy` `0.4422` min `0.0671`; `tomato:bacterial_spot` `0.4907` min `0.0651`; `tomato:late_blight` `0.5101`; `tomato:early_blight` `0.5231`), reflecting web-curated background/framing noise.
  2. **Collapsed Disease Centroids:** Tomato disease centroids in DINOv2 space are tightly overlapping (`bacterial_spot` vs `early_blight` = `0.9600`; `bacterial_spot` vs `late_blight` = `0.9315`; `early_blight` vs `late_blight` = `0.9243`), causing 3-NN retrieval to drop to `47.22%`.
  3. **Training Overlap:** `PlantDoc-Dataset` has `potential_overlap_with_leafnet` (`eligibleForFinalEvaluation: false`), so `V3-M01`'s `66.67%` cannot be treated as independent accuracy.

---

## 3. DINOv2 Embedding Analysis Findings

Source: [cd2_4a_embedding_analysis.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_4a_embedding_analysis.json).
- **Nearest-Neighbor Agreement:** Reference LOO 1-NN = `0.6444` (`64.44%`), Calibration 1-NN = `0.6522` (`65.22%`), Calibration 3-NN = `0.6630` (`66.30%`).
- **Crop Separation:** `potato` vs `tomato` crop centroid similarity is `0.7982` (Solanaceae morphological similarity), while `negative` vs all crops is low (`0.1814`–`0.1991`). On `calibration`, mean crop margin (`top1 - top2`) is **`0.6615`** when crop ID is correct vs **`0.0697`** when wrong.
- **Implication:** Unsupervised 3-NN on raw cosine similarity struggles when disease centroids are `0.92–0.96` apart; a lightweight supervised linear/kernel boundary on frozen 384-d embeddings is well-motivated for Potato.

---

## 4. Supervised Learning Strategy & Dataset Gap Plan

- **Supervised Learning Plan:** [cd2_4a_supervised_learning_plan.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_4a_supervised_learning_plan.json)
  - **Pilot Crop:** **Potato** first (`333` existing independent field images; `V3-M02` fails due to `late_blight` bias). Tomato and Brinjal are deferred until independent field data and multi-class coverage exist.
  - **Candidate Classifiers on Frozen 384-d DINOv2 Embeddings:** `LogisticRegression`, `LinearSVC + CalibratedClassifierCV`, `RBF_SVM`, `KNN_Baseline`, `NearestClassCentroid_Baseline` (comparison matrix in JSON).
- **Dataset Gap & Negative Expansion Plan:** [cd2_4a_dataset_gap_registry.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_4a_dataset_gap_registry.json)
  - **Targets per Class:** `150–300` original training images, `50` calibration images, `>= 100` fresh untouched holdout images.
  - **Negative Expansion Plan:** `220` diverse negative images (`70` calibration, `150` fresh holdout) across `10` categories (`soil`, `stones`, `human_hands`, `farming_equipment`, `weeds`, `unsupported_crops`, `unsupported_diseases`, `pest_damage`, `nutrient_deficiencies`, `poor_quality_plant_images`), `22` per category.
  - **Storage Budget:** Estimated `~440 MB` for Potato pilot + 220 negatives, fitting within `1.46 GB` headroom on `E:` (`4.46 GB` free) while preserving `> 3.0 GB` free.

---

## 5. CD2.4B Execution Plan (Pending Approval)

1. Expand Potato independent field dataset and `220`-image negative set with strict SHA-256 and perceptual-hash deduplication across `train` / `calibration` / `fresh_holdout`.
2. Extract and cache frozen DINOv2 384-d embeddings (`facebook/dinov2-small`, CPU).
3. Sweep `LogisticRegression`, `LinearSVC_Calibrated`, `RBF_SVM`, `KNN`, and `NearestClassCentroid` on `train` (5-fold CV) + `calibration`.
4. Calibrate OOD/negative rejection thresholds on `calibration` only.
5. Evaluate the frozen winner **once** on the fresh untouched holdout + expanded negative set.

**Stopping here for your review and approval before starting CD2.4B.**
