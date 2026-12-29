# M01 Groundnut ResNet50 — Architecture Recovery Report

- **Repository:** `Kashif-Mahmood007/peanut-leaf-disease-classifiers` (`11014b9241455f57dd394b0ba041358828fad90b`)
- **Weight File:** `models/groundnut_resnet50/fold0.safetensors` (322 tensors)
- **Root Cause of Previous Failure:** `fold0.safetensors` uses a 4-layer `nn.Sequential` classifier head (`fc.0.weight` `[512, 2048]`, `fc.0.bias` `[512]`, `fc.3.weight` `[5, 512]`, `fc.3.bias` `[5]`) instead of a single `fc.weight` `[5, 2048]`.
- **Recovered Architecture:**
  - `torchvision.models.resnet50(weights=None)`
  - `model.fc = nn.Sequential(nn.Linear(2048, 512), nn.ReLU(), nn.Dropout(0.3), nn.Linear(512, 5))`
- **Strict Loading & CPU Inference Result:**
  - `strict=True` load: **PASSED** (0 missing keys, 0 unexpected keys)
  - CPU inference latency: **`115.37 ms`**
  - 5-class mapping: `['Alternaria leaf spot', 'Healthy', 'Leaf spot (early and late)', 'Rosette', 'Rust']`
