# 04 — Model Accuracy and Limitations Report (FP2)

**Status:** `PARTIALLY_WORKING` (Runtime inference & safety abstention work; field classification accuracy is unvalidated and domain-shifted)

## 1. Observed Field Behavior
- On 6 independent field test images from `models/disease_v3_datasets/final_test/`, `M05` (`mesabo/agri-plant-disease-resnet50`) abstained on all 6 (`INSUFFICIENT_DISEASE_EVIDENCE` or `CROP_MISMATCH`) rather than forcing false positives.
- Note that `tomato_early_blight` had `Tomato___Early_blight` as raw Top-1 (`0.3409`), and `potato_late_blight` had `Potato___Late_blight` as Top-2 (`0.2498`), while `tomato_late_blight` predicted `Potato___Late_blight` (`0.9666`).
- Under brightness reduction (`0.35x`) and Gaussian blur (`radius=4`), predictions shifted to wrong tomato diseases (`Tomato___Late_blight` and `Tomato___Tomato_Yellow_Leaf_Curl_Virus`).

## 2. Scientific & Production Limitations
- **PlantVillage Domain Shift:** M05 is trained on uniform-background PlantVillage images and degrades on real field backgrounds and lighting variations.
- **Unvalidated Softmax Scores:** Raw softmax probabilities are **not** calibrated disease probabilities and must never be presented as laboratory-confirmed diagnosis.
- **Crop Scope:** M05 covers 14 PlantVillage crops; approved V3 Tamil Nadu crops outside M05 (e.g., `brinjal`, `chilli`, `okra`, `cassava`) return `422` rather than fabricating predictions.
- **Classification:** `EXPERIMENTAL_LOCAL_SCREENING` only; NOT production-validated.
