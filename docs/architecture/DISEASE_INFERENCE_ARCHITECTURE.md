# Plant Disease Detection Architecture

```mermaid
flowchart LR
  Cap["Image Capture / Upload"] --> Val["Client & Express Validation (<=10 MB, MIME)"]
  Val --> Express["Express /api/tools/disease"]
  Express --> FastAPI["FastAPI V2 (/api/v2/disease/predict)"]
  FastAPI --> Prep["PIL Image Preprocessing"]
  Prep --> M05["Mesabo ResNet-50 (M05, CPU)"]
  M05 --> Conf{"Confidence & Crop Mapping Check"}
  Conf -->|"Score >= Threshold"| Adv["Bilingual Disease Advisory & Recovery Plan"]
  Conf -->|"Low Confidence / Inconclusive"| Symp["Optional Symptom-Based Verification"]
  Adv --> Res["Farmer-Facing Screening Result"]
  Symp --> Res
```

## Verified Model Configuration (`models/model_registry.json` & `models/router/crop_router.py`)
- **Primary Active Model:** `M05` (`mesabo/agri-plant-disease-resnet50`, Apache-2.0, `94,606,208` bytes, CPU-compatible).
- **Coverage:** 14 crops, 38 classes (`EXPERIMENTAL_LOCAL_SCREENING`).
- **Safety Thresholds:** Low confidence (`< 0.45`) or ambiguous crop evidence triggers `INCONCLUSIVE` / optional symptom-based verification rather than forcing a diagnosis.
- **Archived / Research Models:** `M04` (AgroMind NFNet-F1) and `M12` (Potato ConvNeXt) have `active_runtime: false` and are excluded from production inference.
