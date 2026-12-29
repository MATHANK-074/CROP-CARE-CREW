# AI5 Livestock Integration Report

## 1. Read-Only Livestock Summary (`get_livestock_summary`)
- Aggregates user-owned and farm-scoped counts from `Livestock`, `FeedStock`, `BreedingRecord`, and `MilkProductionRecord`.
- Reports animal count, feed stock count (including low-stock items where `quantity <= lowStockThreshold`), recent breeding record count, and recent milk log count.

## 2. Veterinary & Breeding Safety Guardrails
- Always attaches `NO_PREGNANCY_INFERENCE_FROM_BREEDING_DATES` and `NO_VETERINARY_PRESCRIPTIONS` to `safetyWarnings`.
- **Emergency Priority**: When `evaluateSafety` detects emergency veterinary signs (`livestock_emergency`, e.g., severe bloat, difficulty breathing, collapse), `localAssistantOrchestrator.js` skips `executeReadOnlyTool` and `responseGenerator.js` returns `URGENT_VETERINARY_REFERRAL` with `executeTool: false` and `CALL_VETERINARIAN` suggested action.
