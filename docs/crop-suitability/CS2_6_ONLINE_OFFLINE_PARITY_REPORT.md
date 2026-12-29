# CS2.6 — Online & Offline Result Parity Report

**Test Suite:** [cropSuitabilityParity.test.js](file:///e:/CROP-CARE-CREW/server/tests/cropSuitabilityParity.test.js)  
**Scenario Dataset:** 42 CS2.5 scenarios (`cropSuitabilityValidationScenarios.json`)

- **Scenarios Executed:** `42 / 42`
- **Parity Match Rate:** **`42 / 42` (100%)** across:
  - `status`, `zone`, `district`, `knowledgeBaseVersion`, `scoringConfigVersion`
  - All 12 crop `cropId` rankings, `suitabilityScore`, `dataCoveragePct`, `recommendationGroup`, `suitabilityCategory`, and `limitingFactors`.
