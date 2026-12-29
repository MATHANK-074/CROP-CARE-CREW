# AI2 — Dataset Preparation Report

## 1. Builder & Output Files
- Builder Script: `server/scripts/buildAssistantKnowledgeAndDataset.js`
- Unified Knowledge Index: `server/data/assistant/krishiguard_chatbot_knowledge_index_v1.json` (`183` records)
- Versioned JSONL Datasets (`server/data/assistant/datasets/v1.0.0/`):
  - `train.jsonl`: **441** rows
  - `validation.jsonl`: **53** rows
  - `eval_heldout.jsonl`: **56** rows
  - Total: **550** rows

## 2. Grounding & Scope Discipline
- Target of ~2,000 examples was intentionally **not** padded with fabricated or speculative answers; only evidence-backed Q&A, safety refusals, missing-information prompts, out-of-domain boundaries, and synthetic dynamic tool-calling examples were generated.
- Supports English, Tamil, and Tanglish paraphrases, grouped by `groupKey` so paraphrases never cross split boundaries.
- Dynamic farm data (tasks, weather, soil reports, livestock, market prices) uses synthetic tool-calling schemas (`farm_demo_001`) with zero real farmer PII or secrets.
