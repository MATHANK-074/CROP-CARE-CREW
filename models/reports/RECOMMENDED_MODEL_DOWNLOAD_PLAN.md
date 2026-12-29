# Recommended Model Download Plan (Awaiting Approval)

1. **Priority 1 — `ixrbhii/cucumber-disease-convnext` (Cucumber):**
   - `safetensors` + `timm` ConvNeXt, `cc-by-4.0`, zero new dependencies required in `D:\krishiguard_venv_models`.
   - **Action:** Approve downloading `model.safetensors` + `config.json` into `models/cucumber_convnext/`.
2. **Priority 2 — `loni-lolita/turmeric-disease-model` (Turmeric):**
   - `mobilenet_final.keras`, `MIT` license, requires TensorFlow/Keras in `D:\krishiguard_venv_models` (or conversion to ONNX).
   - **Action:** Hold until TensorFlow/ONNX strategy is approved.
