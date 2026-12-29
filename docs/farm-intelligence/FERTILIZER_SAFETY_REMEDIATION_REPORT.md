# Hotfix S1 | 21 December 2026

The original calculator selected one record for display and applied rainfed maize arithmetic to all five. The caller guessed missing context, applied an integrated discount and converted outputs to products. The TN route separately advertised example calculations as personalized plans. All five production contexts now withhold quantities. No agricultural approval was issued.

## Edited files

- server/data/stcrRules.json and server/services/stcrEngine.js quarantine the catalog and use numeric terms for both arithmetic and display. No executable formula strings. Only rainfed Irugur coefficients were corroborated.
- server/services/fertilizerDecisionEngine.js removes inferred context, integrated discount, automatic product conversion, misleading sources and quantitative retrieval text. server/services/tnFertilizerEngine.js removes the example calculation.
- server/routes/fertilizer.js and server/routes/soil.js skip saving unavailable results.
- app/src/components/SoilAdvisory.jsx and app/src/services/fertilizerSafety.mjs check result provenance, supply units, select the requested pathway directly and explain unavailable results in English and Tamil including speech. Existing farm imports were preserved.
- server/test-production-fertilizer-engine.js updates unsafe expectations. server/test-fertilizer-s1.js adds focused tests.
- The six S1 documents comprise this report, STCR_EQUATION_EVIDENCE_MATRIX.md, FERTILIZER_UNIT_CONTRACT.md, FERTILIZER_API_COMPATIBILITY_REPORT.md, FERTILIZER_REGRESSION_TEST_REPORT.md and REMAINING_AGRICULTURAL_SAFETY_ISSUES.md. Historical FERTILIZER_CALCULATION_TESTS.md, FERTILIZER_CROP_COVERAGE_MATRIX.md and STCR_EQUATION_VERIFICATION.md carry supersession notices.

## Further inspection and scope

Reviewed AGENTS.md, FERTILIZER_SAFETY_AUDIT.md, FERTILIZER_SOURCE_REGISTRY.json, server/server.js, server/routes/tnFertilizer.js, server/middleware/auth.js, server/services/{soilInterpretationService,nutrientValidationService,fertilizerCalculator,ragService,soilDecisionEngine}.js, server/data/agriKnowledgeBase.json, app/src/services/farmIntelligenceApi.js and server/test-fertilizer-advisory.js. Existing Soil Advisory edits consisted of farm imports. No competing changes were observed during the scoped edits. No external coordination channel or exclusive lock was available.

No production records, dependencies, offline stores, adaptive code or research candidates changed. Phase C.1 remains separately gated. See the companion reports for evidence, tests and remaining limitations.
