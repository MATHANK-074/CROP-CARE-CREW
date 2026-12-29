# E5 Local Inference Verification

## 1. Multilingual Embedding Verification (`Xenova/multilingual-e5-small`, `q8` ONNX)
Tested locally with `env.allowRemoteModels = false` and `env.allowLocalModels = true` using E5 `query: ` and `passage: ` prefixes, attention-mask-aware mean pooling (`pooling: 'mean'`), and L2 normalization (`normalize: true`):
- **English** (`"query: How to grow tomato?"`): `dim = 384`, `L2 norm = 1`, `allFinite = true`
- **Tamil** (`"query: தக்காளி சாகுபடி எப்படி?"`): `dim = 384`, `L2 norm = 1`, `allFinite = true`
- **Tanglish** (`"passage: Thakkali sagupadi red loamy soil"`): `dim = 384`, `L2 norm = 1`, `allFinite = true`

## 2. Vector Cache (`server/data/assistant/vector_cache_v4.json`)
- Built for all eligible records in `krishiguard_chatbot_knowledge_index_v4.json` (excluding `AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE` and disabled entries).
- Stores `modelId`, `knowledgeVersion`, `knowledgeChecksum` (SHA-256), `dimensions` (`384`), `createdAt`, and per-record `{ knowledgeId, evidenceSources, vector }`. Stale/mismatched checksums trigger automatic rebuild.

## 3. Custom Intent Classifier Preserved
- `intentClassifier.js` (`intent_model_v1.json`, Logistic Regression + multilingual NLU rules) remains unchanged; E5 is used strictly for semantic knowledge retrieval.
