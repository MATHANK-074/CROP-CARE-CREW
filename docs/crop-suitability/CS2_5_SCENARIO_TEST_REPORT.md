# CS2.5 — Scenario Test Report

**Dataset:** [cropSuitabilityValidationScenarios.json](file:///e:/CROP-CARE-CREW/server/data/crops/cropSuitabilityValidationScenarios.json) (`synthetic_validation_scenarios_not_field_observations`)  
**Total Scenarios:** 42 (`22` development: `S01–S22`; `20` held-out: `S23–S42`)  
**Districts Covered:** Karur, Erode, Coimbatore, Salem, Namakkal, Dharmapuri, Thanjavur, Tiruchirappalli, Dindigul, Madurai, Ramanathapuram, Tirunelveli (+ Nilgiris unsupported-region test).

## 1. Validation Metrics
- **Top-3 Acceptable Crop Inclusion Rate:** `39 / 39` (`100%` of eligible scenarios)
- **Critical Constraint Detection Rate:** `6 / 6` (`S05`, `S13`, `S14`, `S29`, `S37`, `S38`)
- **Unsupported Rejection Count:** `0` (`S15` `finger_millet` at pH `7.8` is no longer hard-rejected)
- **Missing-Data Handling Pass Rate:** `2 / 2` (`S18` missing pH, `S39` missing soilType -> `INSUFFICIENT_DATA`)
- **Source-Reference Coverage:** `39 / 39` top recommendations carry verified TNAU/IIMR/PPQS citations.

## 2. All Executed Test Suites
| Suite | Result | Exit Code |
|---|---|---|
| `node --test tests/cropSuitabilityValidation.test.js` | **2/2 PASSED** | `0` |
| `node --test tests/cropSuitabilitySensitivity.test.js` | **2/2 PASSED** | `0` |
| `node --test tests/cropSuitabilityEngineV2.test.js` | **10/10 PASSED** | `0` |
| `node --test tests/cropSuitability.test.js` | **22/22 PASSED** | `0` |
| `node --test tests/cropKnowledge.test.js` | **14/14 PASSED** | `0` |
| `node tests/cropSuitabilityE2E.test.js` | **PASSED** | `0` |
| `node tests/soilExpertEngine.test.js` | **7/7 PASSED** | `0` |
| `node tests/soilHealth.test.js` | **PASSED** | `0` |
