# AI4 — Model Registry and License

## 1. Approved Embedding Model
- **Base Model**: `intfloat/multilingual-e5-small` (384 dimensions, MIT License)
- **Node.js ONNX Deployment**: `Xenova/multilingual-e5-small` (`dtype: 'q8'`, `@huggingface/transformers` + `onnxruntime-node`)
- **Provisioning Script**: `server/scripts/provisionE5Model.js`
- **Local Directory (Git-ignored)**: `server/models/assistant-e5-small/`

## 2. Provisioning Status on Current Network
- `config.json` (`658` bytes) downloaded from `huggingface.co`.
- Large LFS files (`tokenizer.json`, `onnx/model_quantized.onnx`) redirect to `us.aws.cdn.hf.co`, which failed DNS resolution (`ENOTFOUND us.aws.cdn.hf.co`) on the college Wi-Fi network.
- Per AI4 specification, the engine operates in explicit **`BM25_ONLY_DEGRADED`** mode (`semanticAvailable: false`) until `provisionE5Model.js` is run on a network that resolves `us.aws.cdn.hf.co`.
