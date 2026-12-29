# AI4 — System Architecture

## 1. Request Pipeline (`localAssistantOrchestrator.js`)
1. **Input Guard & Rate Limiter**: JWT `auth` middleware, 30 req/min per user, `question <= 500` chars.
2. **AI4.1 Preprocessing (`textPreprocessor.js`)**: Language detection (`en` / `ta` / `tanglish`), Unicode NFC, 81-term glossary hints, entity extraction, `Asia/Kolkata` date resolution, negation preservation.
3. **AI4.2 Intent Classification (`intentClassifier.js`)**: Safety-first deterministic rules + TF-IDF char/word n-grams over 34 intents + abstention/clarification checks.
4. **Safety Gate (`safetyValidator.js`)**: Evaluates emergency veterinary signs, pump actuation attempts, chemical dosage requests, and pregnancy-inference checks before retrieval/routing.
5. **AI4.3 Retrieval (`hybridRetriever.js`)**: BM25 + local E5 ONNX semantic search (or explicit `BM25_ONLY_DEGRADED` when E5 ONNX is not provisioned) + RRF + crop filtering + supplemental duplicate deduplication.
6. **AI4.4 Grounded Response & AI4.5 Memory (`responseGenerator.js`, `conversationMemory.js`)**: Formats answer with `sourceReferences`, `retrievedRecordIds`, `safetyWarnings`, `clarificationQuestion`, and `routingDecision` (`executeTool: false`), updating bounded `(userId, sessionId)` memory.
