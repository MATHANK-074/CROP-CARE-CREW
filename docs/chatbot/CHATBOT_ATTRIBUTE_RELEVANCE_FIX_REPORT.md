# Chatbot Attribute Relevance Fix Report

## 1. Root Cause
- `"how days needed for onion cultivation"` previously matched generic `crop_cultivation`, retrieving `AI3_1_CULT02` (onion planting months `April-May`, `October-November`, and `pH 6-7`) instead of checking whether verified cultivation duration existed or distinguishing `small_onion` vs `big_onion`.

## 2. Implemented Architecture
1. **12 Agricultural Question Attributes (`textPreprocessor.js` -> `extractQuestionAttribute`)**:
   - `personal_crop_age`, `personal_harvest_estimate`, `cultivation_duration`, `harvest_duration`, `planting_time`, `planting_season`, `soil_requirements`, `irrigation_requirements`, `nutrient_requirements`, `maturity_indicators`, `pest_management`, `disease_management`.
2. **Duration Expression Recognition (`intentClassifier.js`)**:
   - Recognizes English, Tamil (`வெங்காயம் அறுவடைக்கு எத்தனை நாட்கள் ஆகும்?`), and Tanglish (`Vengayam valara ethana naal aagum?`, `Onion harvest aaga evlo naal aagum?`) duration expressions under `crop_duration_general`.
3. **Subtype Preservation & Verified Duration Lookup (`responseGenerator.js`)**:
   - Generic `onion` duration questions ask a focused `small_onion` vs `big_onion` subtype clarification and disclose that exact verified onion maturity days are not yet populated in the local KB.
   - Crops with verified duration in `krishiguard_crop_knowledge_v1.json` / `tnBatch1Crops.json` (`turmeric`: `270 days`, `groundnut`: `90–130 days`, `sorghum`: `100–110 days`, `paddy`: `105-150 days`, `maize`: `95-110 days`, `sugarcane`: `300-365 days`) return verified duration + source.
   - Crops lacking verified maturity days (`tomato`, `potato`, `carrot`, `garlic`, `small_onion`, `big_onion`) return an explicit KB limitation without fabricating numbers or returning planting-season/soil-pH passages.
4. **Attribute-Aware Filtering & Final Answer Validation (`hybridRetriever.js` & `responseGenerator.js`)**:
   - Rejects static passages lacking duration/day terms when `cultivation_duration` or `harvest_duration` is requested.

## 3. Verification Results
- `server/tests/chatbotAttributeRelevance.test.js`: **45 passed, 0 failed** (covering all 12 attributes, all 7 onion duration variants, 6 verified-duration crops, 4 KB-gap crops, and onion planting season).
- Regression suites passed (`exit code 0`):
  - `server/tests/marketDistrictScoping.test.js`: 9 passed, 0 failed
  - `server/tests/chatbotIntentContextFix.test.js`: 25 passed, 0 failed
  - `server/tests/ai7LiveAndMemory.test.js`: 14 passed, 0 failed
  - `server/tests/ai5LiveIntegration.test.js`: 27 passed, 0 failed
  - `server/tests/ai4_1CustomModel.test.js`: 3 passed, 0 failed
  - `server/tests/ai4ChatbotIntelligence.test.js`: 5 passed, 0 failed
- `mobile app`: `npx tsc --noEmit` exited with code `0`.
