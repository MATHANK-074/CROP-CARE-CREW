# CS2.4 — Automated Test Report

**Execution Date:** 2026-12-27

| Suite | Command | Result | Exit Code |
|---|---|---|---|
| CS2.4 Engine V2 Suite | `node --test tests/cropSuitabilityEngineV2.test.js` | **10/10 PASSED** | `0` |
| CS2.1/CS2.2 Regression Suite | `node --test tests/cropSuitability.test.js` | **22/22 PASSED** | `0` |
| CS2.3 Knowledge Base Suite | `node --test tests/cropKnowledge.test.js` | **14/14 PASSED** | `0` |
| Soil Expert Engine Suite | `node tests/soilExpertEngine.test.js` | **7/7 PASSED** | `0` |
| Mobile TypeScript Check | `npx tsc --noEmit` | **0 errors** | `0` |
| Soil Health API Integration | `node tests/soilHealth.test.js` | Failed (`500 !== 201` on live API `POST /soil-reports`) | `1` |

*Note on `soilHealth.test.js`:* `soilHealth.test.js` hits the live Express server's legacy `POST /api/farms/:farmId/soil-reports` endpoint and returned `500` in this run; `soilHealth.js` was not modified in CS2.4.
