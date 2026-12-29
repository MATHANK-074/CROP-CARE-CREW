# AI5 Regression Test Report

## 1. Backend Test Suites Executed (`BypassSandbox: true`)
All 11 executed backend test suites passed with 0 failures:
- `server/tests/ai5LiveIntegration.test.js`: 27 passed, 0 failed (dependency-injected / mocked unit & security tests)
- `server/tests/ai4_1CustomModel.test.js`: 3/3 passed
- `server/tests/ai4ChatbotIntelligence.test.js`: 5/5 passed
- `server/tests/ai3_4KnowledgeIntegration.test.js`: 6/6 passed
- `server/tests/ai3_3KnowledgeIntegration.test.js`: 6/6 passed
- `server/tests/ai3_2KnowledgeIntegration.test.js`: 12/12 passed
- `server/tests/ai3_1KnowledgeIntegration.test.js`: 4/4 passed
- `server/tests/ai1FloatingAssistant.test.js`: 2/2 passed
- `server/tests/treatmentRecovery.test.js`: 12/12 passed
- `server/tests/pestIdentification.test.js`: 16/16 passed
- `server/tests/soilExpertEngine.test.js`: 7/7 passed

## 2. Mobile TypeScript Check
- `npx tsc --noEmit` in `mobile app/`: exited with code 0 (zero TypeScript errors).
