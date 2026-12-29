# AI7.1 Retrieval Improvement Report

## 1. Implemented Improvements (`hybridRetriever.js` & `localAssistantOrchestrator.js`)
- **Domain-Aware Evidence Ranking**: Added `INTENT_DOMAIN_PREFERENCES` and passed `intent: intentResult.primaryIntent` from `localAssistantOrchestrator.js` into `retrieveKnowledge` (`1.5x` boost for intent-aligned domains, `0.72x` disambiguation weight for competing domains, e.g., `soil_nutrients` vs `organic_natural` vs `cultivation`).
- **Tamil Morphological Normalization**: Added `stemTamilToken` in `tokenize()` to strip common Tamil suffixes (`ில்`, `ுக்கு`, `க்கு`, `ால்`, `ுடன்`, `ின்`, `கள்`, `ை`) while retaining surface tokens.
- **Tanglish & Bilingual Normalization**: Added `TANGLISH_NORMALIZATIONS` (`takkali`/`thakali`, `vengaiyam`/`vengaya`, `urulaikizhangu`, `manpuzhu` -> `vermicompost`, `thozhu uram` -> `farmyard manure fym`, `paasanam` -> `irrigation`, `ilaippen` -> `thrips`, `karugal` -> `blight`, `mann` -> `soil mann`).
- **Crop Filtering & Deduplication**: Added `cropFiltered` post-RRF filtering when `cropFilter` is active and title/domain deduplication across top-K results.

## 2. Untouched Final Retrieval Evaluation (`ai7_1_final_retrieval_eval.jsonl`)
Evaluated on `45` newly authored queries (`15` EN, `15` TA, `15` Tanglish) disjoint from `ai3_4`, `ai5`, and `ai7` sets (`node server/scripts/evaluateAi7_1Retrieval.js`):
- **Recall@1**: **`91.11%`** (EN `100%`, TA `80.00%`, Tanglish `93.33%`)
- **Recall@3**: **`97.78%`** (EN `100%`, TA `93.33%`, Tanglish `100%`)
- **Recall@5**: **`100.00%`** (EN `100%`, TA `100%`, Tanglish `100%`) — exceeds `>= 90%` target.
- **Wrong-Crop in Top-5**: `1` out of `15` crop-tagged queries.
