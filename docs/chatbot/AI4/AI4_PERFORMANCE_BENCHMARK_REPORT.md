# AI4 — Performance Benchmark Report

Measured in `server/scripts/evaluateAi4.js` (`ai4_evaluation_results.json`):
- **Cold Startup Latency**: `10.57 ms`
- **Intent Classification P50**: `1.57 ms` | **P95**: `3.51 ms`
- **End-to-End Orchestrator P50**: `2.08 ms` | **P95**: `7.37 ms`
- **Process RSS Memory**: `71.98 MB`
- **Model Disk Footprint**: `658` bytes (`config.json` only; `model_quantized.onnx` pending LFS CDN download)
