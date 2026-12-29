# AI6 Regression Test Report

## 1. Backend Regression Suites (All Executed After Final Edit, Exit Code 0)
- `server/tests/ai6LiveE2E.test.js`: **24 passed, 0 failed** (live local MongoDB `krishiguard_ai6_e2e_test` + Express HTTP; Open-Meteo unreachable -> `WEATHER_PROVIDER_UNAVAILABLE`)
- `server/tests/ai5LiveIntegration.test.js`: **27 passed, 0 failed**
- `server/tests/ai4_1CustomModel.test.js`: **3/3 passed**
- `server/tests/ai4ChatbotIntelligence.test.js`: **5/5 passed**
- `server/tests/ai3_4KnowledgeIntegration.test.js`: **6/6 passed**
- `server/tests/ai3_3KnowledgeIntegration.test.js`: **6/6 passed**
- `server/tests/ai3_2KnowledgeIntegration.test.js`: **12/12 passed**
- `server/tests/ai3_1KnowledgeIntegration.test.js`: **4/4 passed**
- `server/tests/ai1FloatingAssistant.test.js`: **2/2 passed**
- `server/tests/treatmentRecovery.test.js`: **12/12 passed**
- `server/tests/pestIdentification.test.js`: **16/16 passed**
- `server/tests/soilExpertEngine.test.js`: **7/7 passed**

## 2. Mobile TypeScript Check
- `npx tsc --noEmit` (`mobile app/`): **exited with code 0** (0 errors).
