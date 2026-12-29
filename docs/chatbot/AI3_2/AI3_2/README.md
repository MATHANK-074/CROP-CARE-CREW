# KrishiGuard AI3.2 - Soil & fertilizer intelligence
Supplemental pack, version ai3_2_v1.0.0. Do not replace AI3.1 or existing 36 crop-nutrient rules, 5 legacy STCR rules, 30 chemical and 15 organic fertilizer catalogue records. The export shows automatic STCR dosage disabled and zero registered approved equations. Current repository state must be checked before integration.

## Content
Three searchable English PDFs, three structured JSON datasets with English/Tamil/Tanglish Q&A, JSONL RAG chunks, source registry, validation, a grade reference and an isolated STCR research candidate. Draft Tamil/Tanglish translations need review. General educational records have cropId null (not a wildcard recommendation).

## Integration and safety
1. Back up and deduplicate against existing records, preserving sources and more restrictive safety gates. Keep source IDs namespaced. Do not override crop-specific nutrient rules with general symptoms.
2. Ingest only reviewed rag_chunks.jsonl. Do not add the PDF copy as an independent corroborating reference. Refuse to invent diagnosis or dosage when required information is missing.
3. For personal questions retrieve the latest authorized farm soil report; honor ownership, date, lab units and lab-issued recommendation (display exactly with attribution). Do not convert raw sensor data into lab-equivalent NPK without validation. Match nutrient forms and methods.
4. The research candidate file is deliberately NOT part of RAG and MUST NOT be added to the production equation registry. Keep all enabled/validated/productionApproved flags false. Confirm exact publication, soil series, methods, target limits, organic input basis, caps, local relevance and agronomist sign-off before any consideration of enabling. Example values are not validated calibration ranges. No automatic dosage generation.
5. Product grades are composition only; never confuse nutrient percentage with kg/acre or kg/ha. Confirm product label. Organic inputs vary and are not guaranteed replacements. No recipe or treatment rate inferred.
6. Test missing data, mismatched units, wrong crop, stale/cross-farm reports, source coverage, translation quality, and dose gate. This package is data-only; no Gemini, Groq, live backend work, model training or production validation was performed.
