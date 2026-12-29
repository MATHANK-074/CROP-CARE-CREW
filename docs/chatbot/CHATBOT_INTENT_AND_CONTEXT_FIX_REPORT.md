# Chatbot Intent and Context Fix Report

## 1. Root Causes Identified
1. **Crop-Duration Ambiguity & Missing Crop-Age Tool**: `"how much days after the potato cultivation"` previously routed to generic `crop_cultivation` (`AI3_1_CULT03`, hill calendars & soil pH) instead of distinguishing personal crop age, general crop maturity duration, personal harvest timeline, and ambiguous duration questions. Also `liveToolDispatcher.js` queried `sowingDate`/`currentStage` instead of `CultivationCycle`'s actual `plantingDate`/`stage`.
2. **Planting-Time Misrouting**: `"is planting in a morning or evening better"` fell back to `ambiguous_reference`, retained `selectedCrop: 'potato'` from previous context, and retrieved `recovery_potato_late-blight` and `disease_sym_undefined`.
3. **Malformed `undefined` Knowledge Record**: `krishiguard_chatbot_knowledge_index_v4.json` contained `disease_sym_undefined` entries that were not filtered out by `hybridRetriever.js` or `responseGenerator.js`.

## 2. Implemented Fixes
- **`server/services/assistant/intentClassifier.js`**: Added deterministic NLU rules for `crop_age_personal`, `crop_harvest_personal`, `crop_duration_general`, `crop_duration_ambiguous`, and `planting_time` (distinct from season, irrigation timing, and pesticide spray timing), and prevented `context.lastIntent` from overriding explicit new deterministic intents.
- **`server/services/assistant/liveToolDispatcher.js`**: Extended read-only `list_active_crops` to compute exact `Asia/Kolkata` elapsed days from `CultivationCycle.plantingDate`, handle missing `plantingDate` and multiple active cycles, and report `expectedHarvestDate` clearly labeled as an estimate.
- **`server/services/assistant/hybridRetriever.js`**: Excluded malformed records (`isMalformedRecord`) at corpus load and applied `INTENT_EXCLUDED_DOMAINS` before final ranking so disease/pest records never answer planting-time or duration questions.
- **`server/services/assistant/responseGenerator.js`**: Added `hasMalformedOutput` sanitization, exact bilingual disambiguation for `crop_duration_ambiguous`, verified `reference_crop_duration` lookup (or honest limitation) for `crop_duration_general`, and honest heat-stress / planting-method guidance for `planting_time`.
- **`server/data/assistant/ai3_4/intent_development_expanded.jsonl`**: Added 15 EN/TA/Tanglish development examples while preserving independent held-out sets untouched.
