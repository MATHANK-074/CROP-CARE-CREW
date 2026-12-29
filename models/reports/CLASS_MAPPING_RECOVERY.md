# Class Mapping Recovery Report (M01, M02, M04)

- **M01 (`models/groundnut_resnet50/config.json` → `classes`):** 5 classes (`Alternaria leaf spot`, `Healthy`, `Leaf spot (early and late)`, `Rosette`, `Rust`).
- **M02 (`models/rice_efficientnet_b0/config.json` → `label_names`):** 17 classes matching `classifier.weight` `[17, 1280]`.
- **M04 (`models/agromind_nfnet_f1/config.json` → `class_names`):** 88 classes matching `head.fc.weight` `[88, 3072]`. `labels.txt` only had 38 legacy PlantVillage labels and is ignored.
