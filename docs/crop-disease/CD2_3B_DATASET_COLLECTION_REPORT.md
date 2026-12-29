# CD2.3B — Controlled Independent Dataset Collection & Validation Report

**Date:** 2026-12-27  
**Machine-Readable Deliverables:**
- `docs/crop-disease/cd2_3b_dataset_manifest.json`
- `docs/crop-disease/cd2_3b_dataset_statistics.json`
- `docs/crop-disease/cd2_3b_leakage_report.json`
- `docs/crop-disease/cd2_3b_source_attribution.json`

---

## 1. CD2.3A Corrections Applied
- Replaced the unsupported DINOv2 claim with `"LVD-142M self-supervised (Meta AI); PlantVillage overlap: UNKNOWN"` in `docs/crop-disease/cd2_3a_foundation_model_shortlist.json`.
- Marked confidence threshold `0.45` as `EXPERIMENTAL_UNCALIBRATED` in `models/tests/cd2_3a_strict_scorer.py` and verified `macro_f1` + wrong-crop tests in `models/tests/test_cd2_3a_strict_scorer.py` (**PASS**).
- Distinguished documented training preprocessing (`224×224` bilinear resize, no crop) from `config.json` `test_input_size` (`288×288`) in CD2.3A without altering production code.

---

## 2. Verified Dataset Sources
1. **Potato**: `Project-AgML/potato_leaf_disease_classification` (Shabrina et al., *Data in Brief* 52, 2024, `CC BY 4.0`, real uncontrolled field images; selective row access via HuggingFace Datasets Server).
2. **Brinjal**: `InriaXagriscienceFM/eggplant_aubergine_slif_brinjal_in_field_leaf_for_d_classifi` (`CC BY 4.0`, Sri Lanka smartphone field images cross-validated by agricultural pathologists; selective row access).
3. **Tomato**: `pratikkayal/PlantDoc-Dataset` (Singh et al., IIT Gandhinagar, `CC BY 4.0`, real field-curated images; selectively downloaded from GitHub). Marked `potential_overlap_with_leafnet` (`eligibleForFinalEvaluation: false`) because LeafNet aggregates public datasets including PlantDoc. *(Note: `Project-AgML/tomato_leaf_disease` was rejected during inspection because its 11,000 images are PlantVillage/Kaggle).*
4. **Negatives**: `Wikimedia Commons` (`CC BY / CC0 / Public Domain`, per-file attribution in manifest).

---

## 3. Actual Downloaded & Retained Image Counts
- **Total Retained Validated Images**: **663** (`reference`: **183**, `calibration`: **188**, `final_test`: **292**).
- **Quarantined (Exact / Near-Duplicate)**: **124** images (`docs/crop-disease/cd2_3b_leakage_report.json`).

### Crop-Wise & Class-Wise Breakdown
| Crop & Condition | Category | Reference | Calibration | Final Test | Total | Target Shortfall vs 100 Final Test |
|---|---|---|---|---|---|---|
| `potato:healthy` | `healthy` | 20 | 19 | 60 | **99** | -40 (selective budget) |
| `potato:late_blight` | `infectious_disease` | 18 | 20 | 59 | **97** | -41 (selective budget) |
| `potato:early_blight_fungi` | `infectious_disease` | 19 | 20 | 58 | **97** | -42 (source label `Fungi`) |
| `potato:pest_damage` | `pest_damage` | 10 | 10 | 20 | **40** | Kept separate from diseases |
| `brinjal:healthy` | `healthy` | 6 | 10 | 26 | **42** | -74 (row sampling stride) |
| `brinjal:bacterial_wilt` | `infectious_disease` | 8 | 8 | 29 | **45** | -71 (row sampling stride) |
| `brinjal:cercospora_leaf_spot` | `infectious_disease` | 0 | 0 | 0 | **0** | Not hit in sampled offsets |
| `brinjal:powdery_mildew` | `infectious_disease` | 0 | 0 | 0 | **0** | Not hit in sampled offsets |
| `tomato:healthy` | `healthy` | 25 | 25 | 8 | **58** | PlantDoc `test/` has 8; overlap risk |
| `tomato:early_blight` | `infectious_disease` | 24 | 25 | 9 | **58** | PlantDoc `test/` has 9; overlap risk |
| `tomato:late_blight` | `infectious_disease` | 25 | 23 | 10 | **58** | PlantDoc `test/` has 10; overlap risk |
| `tomato:bacterial_spot` | `infectious_disease` | 25 | 24 | 9 | **58** | PlantDoc `test/` has 9; overlap risk |
| `negative:farming_equipment` | `non_plant` | 1 | 2 | 2 | **5** | — |
| `negative:weeds` | `weed` | 2 | 2 | 2 | **6** | — |

---

## 4. Duplicate, Overlap & Validation Test Results
- **Validation Suite (`python -m models.tests.test_cd2_3b_datasets`)**: **PASS** — all 11 checks passed (`images=663`, zero missing/corrupted files, zero missing licenses, zero exact SHA-256 duplicates, zero cross-split dHash near-duplicates `<= 4`, zero `pest_damage` misclassified as `infectious_disease`).
- **Storage Budget**: Retained dataset images = **180.27 MB** (`189.4 MB` including quarantined files), well below the `500 MB` limit. Free space on `E:\` = **4.54 GB** (above the `3.0 GB` minimum).

---

## 5. Readiness Assessment for CD2.3C

| Crop | Classification | Justification |
|---|---|---|
| **Potato** | `READY_FOR_PRELIMINARY_EVALUATION` | 293 independent field images (`healthy`, `late_blight`, `early_blight_fungi`) + 40 `pest_damage` from Shabrina et al. 2024 (CC BY 4.0); <100/class in `final_test` (58–60/class), and `Fungi` includes general fungal leaf spots. |
| **Brinjal** | `INSUFFICIENT_CLASS_COVERAGE` & `READY_FOR_PRELIMINARY_EVALUATION` | 87 independent Sri Lanka field images (`healthy`, `bacterial_wilt`), but `cercospora_leaf_spot` & `powdery_mildew` were missed by the uniform row-stride sampler and need targeted offset sampling in CD2.3C if Brinjal is expanded. |
| **Tomato** | `TRAINING_OVERLAP_UNRESOLVED` | 232 PlantDoc images collected, but `PlantDoc` has `potential_overlap_with_leafnet` (`eligibleForFinalEvaluation: false`) and only 8–10 `test/` images per class; requires independent FieldPlant subset before independent Tomato validation. |

---

## 6. Remaining Limitations
- All three crops fall short of the 100-images-per-class independent `final_test` target; therefore **none** are `READY_FOR_INDEPENDENT_VALIDATION` for production approval yet.
- Plant/farm grouping IDs are `unknown` in the upstream HuggingFace/PlantDoc exports.
- Negative categories (`bare_soil`, `stones`, `human_hands`, `unsupported_crop`) need additional Wikimedia Commons queries (0 hit on those specific queries in this pass; `farming_equipment` & `weeds` succeeded).
