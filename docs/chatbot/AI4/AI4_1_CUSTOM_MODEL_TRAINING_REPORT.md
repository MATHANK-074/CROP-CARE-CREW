# AI4.1 — Custom Model Training Report

## 1. Training Pipeline (`server/scripts/trainCustomIntentModel.js`)
- **Features**: TF-IDF word unigrams/bigrams (`w:`, `b:`) + character 3-gram and 4-gram features (`c3:`, `c4:`), `11,615` vocabulary features across `34` intent classes.
- **Training Data**: `1,111` development examples (`intent_development_expanded.jsonl`), strictly disjoint from `intent_heldout.jsonl` (`102` examples).
- **Model Selection**: 5-fold stratified cross-validation on development data only; **Logistic Regression (`logreg`)** selected by Macro F1 (`0.7101`).
- **Exported Artifact**: `server/models/assistant-custom-nlp/intent_model_v1.json` (`6,498,901` bytes / `6.198 MB`).
