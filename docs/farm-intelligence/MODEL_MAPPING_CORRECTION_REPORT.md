# Disease model evidence correction

Inspected models/model_registry.json for directories, models/model_class_coverage.json for coverage, models/router/crop_router.py for selection and models/reports/ALL_MODEL_CLASSES.json against models/reports/CROP_DISEASE_COVERAGE_MATRIX.md for labels and totals. Exact case, punctuation, class indices, healthy flags and local paths are in crop-research/model_disease_mapping.json.

| Crop | Enabled label rows | Selection |
|---|---:|---|
| Tomato | 20 | M05 before M04 |
| Potato | 9 | No preferred route. Current coverage order selects M03 before M04 and M05. |
| Turmeric, carrot, garlic, onion | 0 | Unsupported, manual observation and review |

The former M04-only directory reference omitted valid labels. Rows overlap across models and include healthy classes. Broad registry descriptions are less specific than class coverage. Organ scope is unknown in the checked class records. Do not infer tuber disease support, field accuracy or treatment eligibility. M10 remains outside routing. No inference, weight validation, downloads or training.
