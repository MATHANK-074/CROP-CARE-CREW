# AI5 Independent Evaluation Report

## 1. Dataset Design (`server/data/assistant/ai5_independent_retrieval_eval.jsonl`)
- 24 newly authored natural farmer queries (8 English, 8 Tamil, 8 Tanglish) not copied from `general_farming_qa.json` or `intent_development_expanded.jsonl`.
- Covers `cultivation`, `disease`, `disease_recovery`, `pest`, `crop_protection`, `soil_nutrients`, `chemical_stcr`, `organic_natural`, `irrigation`, `livestock_management`, `livestock_health`, and `nutrient_deficiency`.
- Evaluated as-is without tuning retrieval weights or adding aliases for these queries.

## 2. Results (`node server/scripts/evaluateAi5Retrieval.js`)
- **Total Queries**: 24
- **Top-1 Domain Accuracy**: `75.00%` (18/24)
- **Top-3 Domain Recall**: `95.83%` (23/24)
- **MRR@3**: `0.8472`
- **Per-Language Breakdown**:
  - English (`8` queries): Top-1 `62.5%`, Top-3 `100%`
  - Tamil (`8` queries): Top-1 `75%`, Top-3 `100%`
  - Tanglish (`8` queries): Top-1 `87.5%`, Top-3 `87.5%`
