# E5 Model Activation Report

## 1. Root Cause of `BM25_ONLY_DEGRADED`
- `server/services/assistant/embeddingService.js` previously checked for `Xenova/multilingual-e5-small/onnx/model_quantized.onnx` nested inside `server/models/assistant-e5-small/`.
- Actual downloaded artifacts sit directly under `server/models/assistant-e5-small/` (`onnx/model_quantized.onnx` = `118,308,185` bytes, `config.json`, `quant_config.json`, `sentencepiece.bpe.model`, `special_tokens_map.json`, `tokenizer.json`, `tokenizer_config.json`).
- Because `ONNX_FILE` did not match the direct path, `initEmbeddingModel()` returned `null` (`semanticAvailable: false`, `mode: 'BM25_ONLY_DEGRADED'`).

## 2. Fix Implemented (`embeddingService.js`)
- Supported both direct (`MODEL_DIR/onnx/model_quantized.onnx`) and nested layouts without moving or renaming downloaded files.
- Configured `@huggingface/transformers` for strictly offline local inference: `env.allowRemoteModels = false`, `env.allowLocalModels = true`, `env.useBrowserCache = false`, `env.localModelPath = path.dirname(MODEL_DIR)`, `dtype: 'q8'`, `local_files_only: true`.

## 3. Verified Health Status
From `node server/scripts/evaluateAi4.js`:
```json
{
  "modelId": "Xenova/multilingual-e5-small",
  "semanticAvailable": true,
  "mode": "LOCAL_ONNX_E5_READY",
  "reason": null,
  "dimensions": 384
}
```
