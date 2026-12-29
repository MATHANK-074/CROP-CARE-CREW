# AI4 — Retrieval Comparison Report

## 1. Evaluated Mode & Results (`72` Labeled Multilingual Queries)
- **Active Mode**: `BM25_ONLY_DEGRADED` (`Xenova/multilingual-e5-small` ONNX not yet provisioned due to `ENOTFOUND us.aws.cdn.hf.co`)
- **Recall@1**: `59.72%` (`0.5972`)
- **Recall@3**: `68.06%` (`0.6806`)
- **Recall@5**: `73.61%` (`0.7361`)
- **MRR**: `0.6435`
- **Source Reference Completeness**: `100%` (`1.0`)
- **Incorrect-Crop Retrieval Rate**: `0%` (`0.0`)

## 2. Comparison Status
- Semantic-only and Hybrid RRF modes are implemented in `hybridRetriever.js` and will activate automatically once `provisionE5Model.js` downloads `model_quantized.onnx` and `tokenizer.json`.
- Currently, `BM25_ONLY_DEGRADED` achieves `73.61%` Recall@5 (below the `90%` provisional target due to cross-lingual Tamil/Tanglish lexical mismatch against English-heavy index fields) with `0%` wrong-crop errors and `100%` source citations.
