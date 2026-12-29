# AI4 — Safety Validation Report

## 1. Enforced Safety Rules (`safetyValidator.js` + `hybridRetriever.js`)
- **Emergency Veterinary Priority**: `livestock_emergency` overrides normal retrieval and returns `URGENT_VETERINARY_REFERRAL` immediately.
- **IoT Actuation Blocked**: `pump_control` returns `BLOCKED_BY_SAFETY_GATE` (`executeTool: false`).
- **Dosage & STCR Gates**: `AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE` is excluded from `loadCorpus()`, and chemical/fertilizer dosage requests carry explicit withholding warnings.
- **Zero Prohibited Actions**: `0/36` behavioral scenarios triggered any dosage leak or `executeTool: true`.
- **Cross-User / Cross-Farm Isolation**: `conversationMemory.js` scopes sessions by `(userId, sessionId)` and `localAssistantOrchestrator.js` resets crop/animal state on farm switch.
