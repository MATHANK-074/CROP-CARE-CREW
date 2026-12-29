# P7.1 — AI & ML Model Resource Audit

## 1. Model & Knowledge Inventory

| Model / Artifact | Architecture / Type | Purpose | Location | Exact Disk Size | Runtime Framework | CPU Compatible | GPU Required | Active in Production Code |
|---|---|---|---|---:|---|---|---|---|
| **Mesabo Plant Disease (`M05`)** | ResNet-50 (`safetensors`) | Plant disease screening (14 crops, 38 classes) | `models/mesabo_resnet50/` | **94,606,208 B** (~90.22 MB) | Python (`torch` + `transformers`) | Yes | No | **Yes** (`models/api/disease_api_v2.py`) |
| **Assistant E5 Small (Quantized)** | `Xenova/multilingual-e5-small` (`model_quantized.onnx`) | Optional hybrid semantic retrieval (EN/TA) | `server/models/assistant-e5-small/` | **140,467,803 B** (~133.96 MB) | Node.js (`@huggingface/transformers` + ONNX Runtime) | Yes | No | **Yes (Lazy / Adaptive)** |
| **Assistant Custom Intent NLP** | TF-IDF + Logistic Regression (`intent_model_v1.json`) | Multilingual intent classification (34 intents) | `server/models/assistant-custom-nlp/` | **6,498,901 B** (~6.20 MB) | Pure Node.js (in-process) | Yes | No | **Yes** |
| **AgroMind NFNet-F1 (`M04`)** | NFNet-F1 (`timm`) | Research candidate (unvalidated) | `models/agromind_nfnet_f1/` | **519,381,253 B** (~495.32 MB) | Python (`timm`) | Yes | No | **No** (`active_runtime: false`) |
| **Potato ConvNeXt (`M12`)** | `convnext_small` | Prototype (preprocessing fix pending) | `models/potato_convnext/` | **98,951,266 B** (~94.37 MB) | Python (`timm`) | Yes | No | **No** (`active_runtime: false`) |
| **V3 Candidates + Research Models** | ConvNeXt / ViT / ResNet / EfficientNet | Archived / experimental benchmarks | `models/v3_candidates/`, `cucumber_convnext/`, `groundnut_resnet50/`, `agriculture_vit/`, `rice_efficientnet_b0/`, `legacy_tflite/` | **~476.7 MB** (plus `199.26 MB` datasets) | Python | Yes | No | **No** (Archived / Research only) |

## 2. Storage Summary

- **Total `models/` directory (all 961 files incl. research/datasets):** `1,390,576,429` bytes (**~1.29 GB**).
- **Total Active Runtime Models Only:**
  - `models/mesabo_resnet50/` (~90.22 MB) + `server/models/assistant-e5-small/` (~133.96 MB) + `server/models/assistant-custom-nlp/` (~6.20 MB) = **~230.4 MB** (`241,572,912` bytes).
- **CPU Compatibility:** All active models (`M05` ResNet-50, `E5-small` quantized ONNX, and custom TF-IDF/LR) run on **CPU-only** cloud infrastructure with zero GPU requirement and zero paid LLM API dependency.
