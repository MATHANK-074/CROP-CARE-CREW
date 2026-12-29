# AI4.1 — Model Deployment Report

## 1. Portable Node.js Deployment
- **Artifact**: `server/models/assistant-custom-nlp/intent_model_v1.json` (`6.198 MB`, sparse OvR weights + IDF + vocab + biases).
- **Runtime**: `server/services/assistant/intentClassifier.js` implements identical `extractTokens()` and sparse logistic scoring directly in Node.js (no separate Python inference server required).
- **Measured Inference Latency**:
  - Intent P50: `0.25 ms` | P95: `0.77 ms`
  - End-to-End Orchestrator P50: `0.33 ms` | P95: `1.20 ms`
  - Process RSS: `107.51 MB`
- **E5 Architecture Preserved**: `embeddingService.js` and `provisionE5Model.js` remain intact for future ONNX provisioning.
