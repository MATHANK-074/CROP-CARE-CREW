# AI4 — Implementation Report

## 1. Implemented Modular Services (`server/services/assistant/`)
- `textPreprocessor.js` (AI4.1): Unicode NFC, English/Tamil/Tanglish/code-switched normalization, 81-term AI3.4 glossary expansion, entity extraction (`crops`, `animals`, `nutrients`, `units`, `relativeDate` in `Asia/Kolkata`, `hasNegation`).
- `intentClassifier.js` (AI4.2): Hybrid intent classifier across 34 AI3.4 intents using safety-first deterministic rules, entity extraction, and TF-IDF char/word n-grams trained strictly on `intent_development.jsonl` (`102` examples).
- `embeddingService.js` (AI4.3): Singleton `@huggingface/transformers` loader for `Xenova/multilingual-e5-small` (`q8`, 384-d, `allowRemoteModels: false`), with explicit `BM25_ONLY_DEGRADED` fallback when local ONNX artifacts are absent.
- `hybridRetriever.js` (AI4.3): BM25 sparse retrieval + E5 semantic vector cache (`vector_cache_v4.json` when provisioned) + Reciprocal Rank Fusion over `krishiguard_chatbot_knowledge_index_v4.json` (`260` records, excluding disabled STCR research candidates).
- `safetyValidator.js`: Central safety gate enforcing urgent veterinary referral priority, IoT pump actuation block, chemical dosage withholding, and screening-vs-diagnosis boundaries.
- `conversationMemory.js` (AI4.5): Bounded session-scoped memory (`MAX_SESSIONS = 200`) isolated by `(userId, sessionId)` with farm-switch context reset.
- `responseGenerator.js` (AI4.4): Grounded response generation and structured AI5 tool routing (`executeTool: false`).
- `localAssistantOrchestrator.js` + `server/routes/agriAssistant.js`: Unified `/api/tools/agri-assistant/ask` and `/api/tools/agri-assistant/health` with `MAX_QUESTION_LEN = 500` and 30 req/min rate limiting.
