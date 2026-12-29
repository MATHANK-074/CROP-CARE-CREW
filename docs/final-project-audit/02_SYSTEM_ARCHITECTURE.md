# 02 — System Architecture

- **Frontend**: Expo Router + React Native + TypeScript (`mobile app/app/` with 160+ screens, `mobile app/config/api.ts` dynamic LAN/localhost URL resolution, `AsyncStorage` / `SecureStore` / SQLite offline layer).
- **Backend**: Node.js + Express.js (`server/server.js` bound to `0.0.0.0:5001`) + MongoDB/Mongoose (`server/models/`).
- **Local Disease Inference**: `models/model_registry.json` lists `M05` (`models/mesabo_resnet50/model.safetensors`, `PRIMARY_EXPERIMENTAL_SCREENING`, active), `M04` (`BENCHMARK_ONLY`), and `M12` (`REQUIRES_PREPROCESSING_FIX`). FastAPI `:8000` is a separate Python service.
- **Local Chatbot Intelligence**: Custom Logistic Regression (`server/models/assistant-custom-nlp/intent_model_v1.json`, 34 intents) + Multilingual BM25+RRF (`server/services/assistant/hybridRetriever.js`, 260 records in `krishiguard_chatbot_knowledge_index_v4.json`) + 8 read-only tools (`liveToolDispatcher.js`), zero external LLM calls.
