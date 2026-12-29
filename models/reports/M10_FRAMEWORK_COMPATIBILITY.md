# M10 Framework Compatibility Analysis

1. **Separate TensorFlow/Keras Virtual Environment (`D:\krishiguard_venv_tf`, Recommended):**
   - Keeps `D:\krishiguard_venv_models` (PyTorch) 100% isolated.
   - Python 3.12 + `tensorflow-cpu` (~1.2 GB installed).
   - Loads `.keras` with `safe_mode=True` (blocks untrusted `Lambda`/custom objects).
2. **ONNX / TFLite Conversion:**
   - Can be performed inside `D:\krishiguard_venv_tf` after verifying `mobilenet_final.keras` loads cleanly, allowing `onnxruntime` inference inside `D:\krishiguard_venv_models` if desired.
