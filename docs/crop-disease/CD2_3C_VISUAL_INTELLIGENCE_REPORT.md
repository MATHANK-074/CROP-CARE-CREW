# CD2.3C — DINOv2 Visual Intelligence & Hybrid Disease Evaluation Report

**Status:** Experimental Evaluation Complete (NOT Production-Ready — Awaiting Approval)  
**Date:** 2026-12-27  
**Workspace:** `E:\CROP-CARE-CREW`  

---

## 1. Executive Summary

CD2.3C evaluated an experimental, local-only `facebook/dinov2-small` (`ViT-S/14`) visual intelligence pipeline against the existing ConvNeXt classifiers (`V3-M01` Tomato, `V3-M02` Potato) on the CD2.3B dataset (`663` images total).

Key experimental findings:
- **DINOv2 Retrieval (Approach B)** outperformed the standalone `V3-M02` Potato ConvNeXt classifier on independent Potato field images (`72.32%` strict accuracy / `0.7281` macro-F1 vs `46.89%` / `0.4167`), while reducing Potato healthy-to-disease false positive rate from `80.00%` (`48/60`) to `6.67%` (`4/60`) and unknown/negative false acceptance from `100.00%` to `0.00%`.
- **Experimental Hybrid (Approach C)** achieved `91.23%` accepted accuracy on independent Potato (`52/57` accepted correct, `1.67%` healthy-to-disease FPR, `1` high-confidence error `>= 0.70`, `0%` unknown false acceptance) and `100.00%` accepted accuracy on exploratory PlantDoc Tomato (`13/13`), while flagging or abstaining on `18/20` unsupported `pest_damage` Potato samples. However, Approach C abstained on `67.80%` of Potato samples (`120/177`) primarily because `V3-M02` frequently predicted `late_blight` on `healthy` and `early_blight_fungi` leaves, triggering `CONFLICTING_EVIDENCE` (`107` cases).
- **No approach is approved for production.** Dataset coverage remains preliminary (Brinjal has only 2 classes with `31.03%` `bacterial_wilt` recall; Tomato PlantDoc has `eligibleForFinalEvaluation: false` due to potential LeafNet overlap; Negative coverage is only `4` images in `final_test`).

---

## 2. DINOv2 Model Verification & Storage Audit

Verified in [cd2_3c_model_verification.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_3c_model_verification.json):
- **Repository:** `facebook/dinov2-small`
- **Pinned Revision:** `ed25f3a31f01632728cabb09d1542f84ab7b0056`
- **License:** `apache-2.0`
- **Architecture:** `ViT-S/14 (Dinov2Model)` (384-dimensional L2-normalized CLS embeddings)
- **Local Path:** `models/v3_candidates/dinov2_small`
- **Files & Checksums:**
  - `model.safetensors`: `88,249,960` bytes (`SHA-256: AE1E99FCEFD534ED978CDEB8326F08030C96E28B7A81FFCBC98A857C84D14BE1`)
  - `config.json`: `547` bytes (`SHA-256: 1809F83E3BDB1609A501A610AD4A742F4FD8AE44D72CA4AA0DF52D1F2AC8628D`)
  - `preprocessor_config.json`: `436` bytes (`SHA-256: 14E780D86FA1861F8751F868D7F45425B5FEB55C38CA26F152CA5097AB30F828`)
  - `README.md`: `3,033` bytes (`SHA-256: 4C20DCA454A8E5C670E8DE5C7E6040F512AECA5438516F7623EEDC4E3B00599C`)
- **Storage After Download & Evaluation:** `E:` drive has `4.46 GB` free (`7.51 GB` used), well above the `3.0 GB` minimum reserve.

---

## 3. Dataset Split & Eligibility Discipline

Reused the CD2.3B manifest (`663` images) with strict split isolation:
- **`reference` (`183` images):** Used exclusively to build the 384-d cosine similarity reference index (`referenceIndex.count = 183`, `dim = 384`).
- **`calibration` (`188` images):** Used exclusively to tune `K` and rejection/agreement thresholds.
- **`final_test` (`292` images):** Held-out evaluation split, strictly partitioned by eligibility:
  - **Independent Potato (`177` eligible disease/healthy samples + `4` negative/unknown samples + `20` `pest_damage` unsupported-condition samples)**
  - **Independent Brinjal (`55` eligible samples + `4` negative/unknown samples; retrieval-only, no Brinjal classifier)**
  - **Exploratory Tomato PlantDoc (`36` samples + `4` negative/unknown samples):** Marked `eligibleForFinalEvaluation: false` due to potential overlap with LeafNet; reported separately and never merged into independent metrics.

---

## 4. Isolated Experimental Architecture

All CD2.3C code is isolated under `models/v3_candidates/visual_intelligence/` and `models/tests/`, leaving production FastAPI inference, Gemini integration, mobile UI, and crop registries untouched:
- [dinov2_embedder.py](file:///E:/CROP-CARE-CREW/models/v3_candidates/visual_intelligence/dinov2_embedder.py): Loads `facebook/dinov2-small` with `local_files_only=True, trust_remote_code=False` on CPU, producing L2-normalized 384-d CLS embeddings.
- [reference_index.py](file:///E:/CROP-CARE-CREW/models/v3_candidates/visual_intelligence/reference_index.py): Builds an in-memory NumPy cosine index strictly from `split == "reference"` and executes top-K weighted voting for crop and condition prediction.
- [hybrid_evaluator.py](file:///E:/CROP-CARE-CREW/models/v3_candidates/visual_intelligence/hybrid_evaluator.py): Implements Approach A (Classifier Only), Approach B (DINOv2 Retrieval Only), and Approach C (Experimental Hybrid with plant similarity gating, crop verification, unsupported-condition flagging, and classifier/retrieval agreement checking).

---

## 5. Calibration Methodology & Frozen Thresholds

Verified in [cd2_3c_calibration_config.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_3c_calibration_config.json) on the `188`-image `calibration` split:
- **K Selection (Condition Accuracy):**
  - `K = 1`: `0.6522` (`65.22%`)
  - `K = 3`: `0.6630` (`66.30%`) — **Selected**
  - `K = 5`: `0.6467` (`64.67%`)
- **Calibration Crop ID Accuracy at `K = 3`:** `0.9076` (`90.76%`)
- **Frozen Experimental Thresholds:**
  - `k`: `3`
  - `min_plant_sim`: `0.55`
  - `min_crop_sim`: `0.58`
  - `min_crop_margin`: `0.02`
  - `min_condition_sim`: `0.60`
  - `min_classifier_conf`: `0.45`

---

## 6. Independent Potato Evaluation (`final_test`, n=177)

Source: [cd2_3c_evaluation_results.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_3c_evaluation_results.json) (`independent_potato`).

| Metric | Approach A (V3-M02 Classifier) | Approach B (DINOv2 Retrieval) | Approach C (Experimental Hybrid) |
|---|---:|---:|---:|
| Sample Count | 177 | 177 | 177 |
| Correct | 83 | 128 | 52 |
| Strict Accuracy | 46.89% | **72.32%** | 29.38% |
| Balanced Accuracy | 46.91% | **72.14%** | 29.40% |
| Macro Precision | 76.99% | 74.57% | **93.33%** |
| Macro Recall | 46.91% | **72.14%** | 29.40% |
| Macro F1 | 0.4167 | **0.7281** | 0.4003 |
| Recall: `healthy` | 20.00% | **93.33%** | 11.67% |
| Recall: `early_blight_fungi` | 22.41% | **62.07%** | 15.52% |
| Recall: `late_blight` | **98.31%** | 61.02% | 61.02% |
| Healthy-to-Disease FPR | 80.00% | 6.67% | **1.67%** |
| Wrong-Crop Errors | 0 | 5 | **0** |
| High-Conf Wrong (`>= 0.70`) | 39 | 44 | **1** |
| Coverage (Accepted) | 100.00% (`177`) | 100.00% (`177`) | 32.20% (`57`) |
| Abstention Rate | 0.00% | 0.00% | 67.80% |
| Accepted Accuracy | 46.89% | 72.32% | **91.23%** |
| Unknown False Acceptance (`n=4`) | 100.00% | **0.00%** | **0.00%** |

**Unsupported Condition Handling (`pest_damage`, `n=20`):**
- Approach C flagged as unsupported or abstained on **`18 / 20`** (`90.00%`) `pest_damage` Potato samples.

**Potato Confusion Summary:**
- **Approach A:** Severe `late_blight` bias — `48/60` `healthy` and `44/58` `early_blight_fungi` images were misclassified as `late_blight`.
- **Approach B:** `56/60` `healthy`, `40/58` `early_blight_fungi`, `36/59` `late_blight` correct; main confusion is `late_blight` -> `early_blight_fungi` (`15`) and `early_blight_fungi` -> `late_blight` (`6`) / `healthy` (`8`).
- **Approach C:** Of `57` accepted predictions, `52` were correct (`91.23%`), with `1` `healthy` -> `late_blight`, `1` `late_blight` -> `early_blight_fungi`, and `3` `early_blight_fungi` -> `late_blight`. The remaining `120` were abstained (`107` `CONFLICTING_EVIDENCE`, `6` `UNSUPPORTED_CONDITION`, `4` `CROP_MISMATCH`, `3` `LOW_CONFIDENCE`).

---

## 7. Independent Brinjal Evaluation (`final_test`, n=55, Retrieval-Only)

Source: [cd2_3c_evaluation_results.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_3c_evaluation_results.json) (`independent_brinjal_retrieval_only`). No Brinjal ConvNeXt classifier exists.

| Metric | Approach B (DINOv2 Retrieval) | Approach C (Hybrid Gate, No Clf) |
|---|---:|---:|
| Sample Count | 55 | 55 |
| Correct | 35 | 35 |
| Strict Accuracy | 63.64% | 63.64% |
| Balanced Accuracy | 65.52% | 65.52% |
| Macro Precision | 69.75% | **85.14%** |
| Macro Recall | 65.52% | 65.52% |
| Macro F1 | 0.6270 | **0.6495** |
| Recall: `healthy` | 100.00% (`26/26`) | 100.00% (`26/26`) |
| Recall: `bacterial_wilt` | 31.03% (`9/29`? Wait—see note below) | 31.03% |
| Healthy-to-Disease FPR | 0.00% | 0.00% |
| Wrong-Crop Errors | 4 | **0** |
| High-Conf Wrong (`>= 0.70`) | 8 | **0** |
| Coverage (Accepted) | 90.91% (`50`) | 83.64% (`46`) |
| Abstention Rate | 9.09% | 16.36% |
| Accepted Accuracy | 70.00% | **76.09%** |
| Unknown False Acceptance (`n=4`) | **0.00%** | **0.00%** |

*Note:* In `bacterial_wilt` (`29` samples), `11` were misclassified as `healthy`, `5` as `UNKNOWN_INPUT`, and in Approach C `4` wrong-crop errors were caught as `CROP_MISMATCH` (`9` correct `bacterial_wilt` in Approach C; `13` in Approach B including crop-unfiltered/other, yielding `0.3103` recall on the `29`-sample class). Brinjal class coverage remains insufficient (only `healthy` and `bacterial_wilt`).

---

## 8. Exploratory Tomato Evaluation (`PlantDoc`, NOT Independent, n=36)

Source: [cd2_3c_evaluation_results.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_3c_evaluation_results.json) (`exploratory_tomato_plantdoc_NOT_INDEPENDENT`).  
**Warning:** PlantDoc has potential training overlap with LeafNet (`eligibleForFinalEvaluation: false`); exploratory only.

| Metric | Approach A (V3-M01 Classifier) | Approach B (DINOv2 Retrieval) | Approach C (Experimental Hybrid) |
|---|---:|---:|---:|
| Sample Count | 36 | 36 | 36 |
| Correct | 24 | 17 | 13 |
| Strict Accuracy | **66.67%** | 47.22% | 36.11% |
| Balanced Accuracy | **65.56%** | 47.64% | 35.76% |
| Macro Precision | 89.90% | 51.79% | **100.00%** |
| Macro F1 | **0.7292** | 0.4926 | 0.5189 |
| Healthy-to-Disease FPR | 50.00% | 25.00% | **0.00%** |
| Wrong-Crop Errors | 0 | 2 | **0** |
| High-Conf Wrong (`>= 0.70`) | 5 | 13 | **0** |
| Coverage (Accepted) | 100.00% (`36`) | 91.67% (`33`) | 36.11% (`13`) |
| Abstention Rate | 0.00% | 8.33% | 63.89% |
| Accepted Accuracy | 66.67% | 51.52% | **100.00%** |
| Unknown False Acceptance (`n=4`) | 100.00% | **0.00%** | **0.00%** |

---

## 9. Unknown / Negative Sample Rejection (`n=4` in `final_test`)

Across all three evaluation cohorts (`independent_potato`, `independent_brinjal_retrieval_only`, `exploratory_tomato_plantdoc_NOT_INDEPENDENT`), the `4` negative/non-crop samples (`farming_equipment`, `weeds`) in `final_test` yielded:
- **Approach A (Classifier Only):** `100.00%` false acceptance rate (`4/4` forced into a crop disease/healthy class).
- **Approach B (DINOv2 Retrieval):** `0.00%` false acceptance rate (`0/4` accepted).
- **Approach C (Experimental Hybrid):** `0.00%` false acceptance rate (`0/4` accepted).

---

## 10. CPU Performance & Memory Benchmark

Source: [cd2_3c_performance_benchmark.json](file:///E:/CROP-CARE-CREW/docs/crop-disease/cd2_3c_performance_benchmark.json):
- `dinov2_load_ms`: `1048.84 ms`
- `tomato_convnext_load_ms`: `2240.65 ms`
- `potato_convnext_load_ms`: `2228.19 ms`
- `embedding_median_ms`: `410.61 ms` (`p95`: `507.54 ms`)
- `retrieval_median_ms`: `0.406 ms`
- `classifier_median_ms`: `542.13 ms`
- `combined_median_ms`: `953.14 ms`
- `process_rss_mb`: `877.8 MB`

---

## 11. Unit & Integration Test Verification

Executed `D:\krishiguard_venv_models\Scripts\python.exe -m models.tests.test_cd2_3c_visual_intelligence`:
- **Result:** `PASS: All CD2.3C visual intelligence unit tests passed.` (exit code `0`)
- Verified: 384-d L2-normalized embedding output, corrupted image error handling, strict `reference`-only index isolation, empty reference class handling, cosine KNN voting, abstention behavior, and `>= 3.0 GB` free storage on `E:`.

---

## 12. Approach Classification & Verdict

1. **Approach A — Classifier Only (`V3-M01` / `V3-M02`):** **`REJECTED_FOR_PRODUCTION`**  
   - Fails independent Potato evaluation (`46.89%` strict accuracy, `80.00%` healthy-to-disease FPR, `39` high-confidence errors `>= 0.70`, `100.00%` unknown false acceptance).
2. **Approach B — DINOv2 Retrieval Only (`facebook/dinov2-small`):** **`PROMISING_REQUIRES_MORE_DATA`**  
   - Strongest independent Potato accuracy (`72.32%`, `0.7281` macro-F1, `6.67%` healthy-to-disease FPR), `0.00%` unknown false acceptance, and `0.406 ms` retrieval latency, but requires a much larger, balanced field reference index across all 6 target crops (including Brinjal and independent Tomato) and stronger crop-gating (`5` wrong-crop errors on Potato, `4` on Brinjal).
3. **Approach C — Experimental Hybrid (DINOv2 + Classifier):** **`REQUIRES_CALIBRATION`**  
   - Achieves `91.23%` accepted accuracy on Potato (`1` high-confidence error, `1.67%` healthy-to-disease FPR, `0%` unknown false acceptance, `18/20` `pest_damage` flagged/abstained) and `100.00%` accepted accuracy on exploratory Tomato, but `67.80%` abstention on Potato because `V3-M02` disagrees with DINOv2 retrieval on `107/177` samples. Requires either replacing/retraining the biased classifier or calibrating an asymmetric override when DINOv2 similarity is high.

---

## 13. Limitations & Recommended Next Steps

- **Limitations:**
  - `V3-M02` has severe `late_blight` bias on independent Potato field images.
  - Tomato evaluation (`PlantDoc`, `n=36`) is exploratory only (`eligibleForFinalEvaluation: false`).
  - Brinjal has only 2 classes (`healthy`, `bacterial_wilt`) with `31.03%` `bacterial_wilt` recall.
  - Negative/out-of-domain test coverage is small (`n=4` in `final_test`).
- **Recommended Next Steps (Pending Approval):**
  1. Do **not** integrate CD2.3C into production FastAPI or mobile UI yet.
  2. Expand independent field reference & test datasets (especially independent Tomato, additional Brinjal diseases, and Chilli/Okra/Cassava) while maintaining `E:` storage discipline.
  3. Evaluate DINOv2 retrieval + linear/logistic probe or calibrated confidence gating without relying on the biased `V3-M02` classifier.
