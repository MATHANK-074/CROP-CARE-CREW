# Urgent fertilizer safety findings

Static trace on 21 December 2026. Request separate approval for containment and correction before farmer use. Deployment, live traffic and actual farmer exposure remain unknown. No runtime change or API request was made.

## 1. Soil Advisory can show equations different from the computation

app/src/components/SoilAdvisory.jsx:288 calls POST /api/fertilizer/recommend (server/server.js:104, server/routes/fertilizer.js). The separate POST /api/soil/fertilizer-recommendation in server/routes/soil.js also uses server/services/fertilizerDecisionEngine.js. Chemical and integrated paths with NPK can reach calculateSTCR. The caller defaults missing context to rainfed, Irugur and target 50 and checks unvalidated sensor input. This does not establish laboratory provenance for every calculation.

server/services/stcrEngine.js:56-105 selects a validated crop/system/soil entry but always computes the three rainfed Irugur maize expressions. The CALCULATED response reports the selected record's formulaUsed and formulaVersion. Four of five records in server/data/stcrRules.json differ from those coefficients (irrigated Red maize, Alluvial rice and both irrigated tomato entries). Integrated processing also applies a 25% reduction.

The UI shows “STCR Fertilizer Calculation Complete”, “Per-Hectare Nutrient Requirements (STCR Target Yield)” and “STCR Target Yield Equations” and displays q/ha at line 1088. Both tomato records specify t/ha. The calculation and explanation can disagree even with a successful lookup.

The registry's tomato index URL could not be opened. The [maize page](https://agritech.tnau.ac.in/agriculture/agri_nutrientmgt_maize.html) and [rice page](https://agritech.tnau.ac.in/agriculture/agri_nutrientmgt_rice.html) opened, but the inspected material did not establish the five exact coefficient sets and units. Internal validated flags and STCR_EQUATION_VERIFICATION.md do not certify them. No other target crop has a registry equation.

## 2. Example baseline exposed through a separate API

server/server.js:73 mounts server/routes/tnFertilizer.js. GET /api/fertilizers/supported-methods lists modes only. Authenticated POST /api/farms/:farmId/fertilizer-recommendation verifies farm ownership, takes the latest SoilReport and passes buildSoilContext output to the sole located caller of recommendFertilizer in server/services/tnFertilizerEngine.js. Organic returns GENERAL_GUIDANCE_ONLY. Other modes without laboratory NPK return INSUFFICIENT_SOIL_DATA.

With laboratory NPK, lines 46-68 use fixed baselines 120, 60 and 50 and subtraction factors 0.3, 0.5 and 0.2 with conversions 2.29 and 1.2. Crop and target yield do not determine the coefficients. Area can default to one acre. The response advertises PERSONALIZED_PLAN_AVAILABLE with nutrientRequirementKgHa and farm totals for urea, SSP and MOP. A local-officer warning and general soil-testing links do not validate those equations.

app/src/services/farmIntelligenceApi.js:28 exposes getTnFertilizerRecommendation. SoilAdvisory.jsx:32 imports it but no invocation or UI rendering of that API status was found. The visible STCR labels above belong to the other path. The example is reachable in mounted code. Production exposure is unconfirmed.

## Separate remediation request

With approval, suppress unsupported quantitative output, require documented context and unit checks, verify each equation independently and test calculation against displayed provenance for every supported combination. Keep both paths outside adaptive planning pending review.
