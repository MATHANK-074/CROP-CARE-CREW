# Agricultural knowledge ownership

| Owner | Responsibility and boundary |
|---|---|
| docs/farm-intelligence/crop-research/source_registry.json | Claim evidence, scope and limitations for this research baseline |
| server/knowledge/cropTaskKnowledge/ | Canonical versioned JSON for future task knowledge. Current profiles are drafts. Reference research IDs and retain source scope. |
| server/data/agriKnowledgeBase.json and server/services/ragService.js | Retrieve supporting explanations. No task generation or approval authority. |
| server/data/tnBatch1Crops.json and tnCropRecommendationEngine.js | Regional crop suitability. Reconcile turmeric identity via cropId before reuse. |
| server/data/stcrRules.json and stcrEngine.js | Existing equation catalog and calculator pending separate safety review |
| fertilizerDecisionEngine.js and tnFertilizerEngine.js | Separate existing pathways. Neither authorizes adaptive prescriptions. |
| models/knowledge/ and models/router/crop_router.py | Disease terminology and existing model selection. Labels are observations, never treatment authorization. |
| soilInterpretationService.js and soilDiseaseRiskEngine.js | Soil measurement context and risk signals. Preserve units, age and source. |
| MongoDB | Authoritative online operational state. No new collections in C.0. |

Service basenames refer to server/services/. Use lowercase turmeric, tomato, potato, carrot, garlic, onion. Require a separate onion subtype. Keep unknown values unresolved. Avoid parallel profiles in JavaScript and never infer approval from retrieval, class availability or a source ID.
