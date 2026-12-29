# Agricultural AI Assistant Architecture

KrishiGuard's multilingual agricultural assistant (`server/services/assistant/`) operates **without** external paid LLM dependencies (no Gemini or Groq required in the core assistant pipeline).

```mermaid
flowchart LR
  Q["Farmer Question (EN / TA / Tanglish)"] --> Prep["Language Detection & Text Normalization"]
  Prep --> TFIDF["TF-IDF Word & Char N-Gram Extraction"]
  TFIDF --> LR["Logistic Regression Intent Classifier (34 Intents)"]
  LR --> Route{"Intent Router"}
  Route -->|"Live Farm Query"| Tools["Read-Only Farm / Weather / Market / Task Tools"]
  Route -->|"Advisory Query"| Ret["Knowledge Retrieval (260+ Records)"]
  Ret --> BM25["Domain-Aware BM25 Ranking"]
  BM25 -->|"Weak / Ambiguous Match"| E5["Lazy E5-Small Quantized ONNX"]
  BM25 -->|"Strong Match"| Valid["Safety & Crop-Scope Validator"]
  E5 --> Valid
  Tools --> Valid
  Valid --> Comp["Deterministic Bilingual Response Composer (EN / TA)"]
  Comp --> Out["Farmer-Facing Response"]
```

## Key Engineering Controls
- **Multilingual Normalization:** Handles English, Tamil script, and Tanglish spelling variants.
- **Safety & Scope Validation:** Enforces crop/species scope restrictions and deterministic templates rather than unrestricted generative text.
- **Graceful Degradation:** If E5 ONNX semantic retrieval is disabled or unavailable, the assistant runs cleanly in `BM25_ONLY` mode (`ADAPTIVE` / `BM25_ONLY` / `HYBRID`).
