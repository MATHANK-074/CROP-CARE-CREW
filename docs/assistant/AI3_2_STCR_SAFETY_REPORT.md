# AI3.2 — STCR Safety Report

## 1. Strict Research Candidate Isolation
File: `server/data/assistant/ai3_2/stcr_research_candidates_DO_NOT_EXECUTE.json`
Candidate: `AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE` (Rice, SRI, Noyyal soil series, Kharif, 80 q/ha target)

Enforced flags:
- `enabled: false`
- `validated: false`
- `productionApproved: false`
- `indexInRAG: false`
- `automaticDosageGenerationEnabled: false`

## 2. Verification
- Automated test (`ai3_2KnowledgeIntegration.test.js`, Test 9) verifies that neither `rag_chunks.jsonl` nor `krishiguard_chatbot_knowledge_index_v3.json` contains `AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE` or its numerical coefficients (`4.33`).
- `tnFertilizerEngine.recommendFertilizer` continues to return `planAvailable: false` without verified STCR equations.
