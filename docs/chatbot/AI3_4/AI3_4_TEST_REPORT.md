# AI3.4 — Test Report

## 1. Backend Test Suites Executed
- `node --test tests/ai3_4KnowledgeIntegration.test.js`: **6/6 passed** (`AI3_4_EXIT=0`)
- `node --test tests/ai3_3KnowledgeIntegration.test.js`: **6/6 passed** (`AI3_3_EXIT=0`)
- `node --test tests/ai3_2KnowledgeIntegration.test.js`: **12/12 passed** (`AI3_2_EXIT=0`)
- `node --test tests/ai3_1KnowledgeIntegration.test.js`: **4/4 passed** (`AI3_1_EXIT=0`)
- `node --test tests/ai1FloatingAssistant.test.js`: **2/2 passed** (`AI1_EXIT=0`)
- `node --test tests/treatmentRecovery.test.js`: **12/12 passed** (`TR_EXIT=0`)
- `node tests/pestIdentification.test.js`: **16/16 passed** (`PEST_EXIT=0`)
- `node tests/soilExpertEngine.test.js`: **7/7 passed** (`SOIL_EXIT=0`)

## 2. Behavioral Acceptance Cases
- `36` cases in `behavior_acceptance_cases.jsonl`: **NOT_RUN** (no runtime chatbot engine exists yet in AI3.4).

## 3. Mobile TypeScript Typecheck
- `npx tsc --noEmit` (in `mobile app`): **0 errors** (`TSC_EXIT=0`; no mobile files were modified in AI3.4).
