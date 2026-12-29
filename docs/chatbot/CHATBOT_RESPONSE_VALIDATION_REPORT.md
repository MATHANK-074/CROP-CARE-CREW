# Chatbot Response Validation Report

## 1. End-to-End Verification (`server/tests/chatbotIntentContextFix.test.js`)
**25 passed, 0 failed**:
- `"how much days after the potato cultivation"` -> `crop_duration_ambiguous`, asks `"Do you mean how many days your potato has been growing, or how long it takes until harvest?"` (zero nematode/rotation passages).
- `"is planting in a morning or evening better"` -> `planting_time`, returns heat-stress morning/evening guidance + explicit KB limitation (zero `undefined`, zero `disease_screening`).
- Personal crop age (`"How old is my potato crop?"`, `"En potato nattu ethana naal aachu?"`, `"உருளைக்கிழங்கு நட்டு எத்தனை நாட்கள் ஆகிறது?"`) -> computes exact `Asia/Kolkata` elapsed days (`32 days`) from `CultivationCycle.plantingDate`.
- General duration: Turmeric (`270 days` from `krishiguard_crop_knowledge_v1.json`); Potato (honest KB limitation, zero fabricated maturity days).
- Missing planting date & multiple active crop records handled accurately.
- Multi-turn sequence (`How old is my potato crop?` -> `Is planting in the morning or evening better?`) retains `potato` context without triggering `disease_screening`.
- Farm switching clears previous farm's `selectedCrop` & `lastIntent`.
- Malformed evidence (`undefined`, `[object Object]`, `Invalid Date`) is filtered out by `loadCorpus()` and `generateGroundedResponse()`.
- Irrigation timing (`"When should I irrigate using drip irrigation?"`) remains `irrigation_guidance`.

## 2. Regression Suites & TypeScript
All 9 executed chatbot/RAG regression suites (`chatbotIntentContextFix`, `ai7LiveAndMemory`, `ai6LiveE2E`, `ai5LiveIntegration`, `ai4_1CustomModel`, `ai4ChatbotIntelligence`, `ai3_4KnowledgeIntegration`, `ai1FloatingAssistant`, `agriRag`) passed (`exit code 0`), and `npx tsc --noEmit` in `mobile app/` exited with code `0`.

## 3. Unresolved Limitations
- Verified maturity day counts in `krishiguard_crop_knowledge_v1.json` currently cover `turmeric`, `groundnut`, and `sorghum`; crops without verified duration entries (`potato`, `tomato`, etc.) return an explicit KB limitation unless the user has recorded an `expectedHarvestDate` on their `CultivationCycle`.
- No crop-specific time-of-day field trials exist in the local KB, so `planting_time` provides general heat-stress guidance while explicitly disclosing that limitation.
