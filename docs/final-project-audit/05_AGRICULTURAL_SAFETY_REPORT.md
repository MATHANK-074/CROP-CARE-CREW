# 05 — Agricultural Safety Report

- **No Automatic Chemical Prescriptions / Dosages**: Verified in `soilExpertEngine.test.js` (`7/7`), `pestIdentification.test.js` (`16/16`), `treatmentRecovery.test.js` (`12/12`), and `ai7LiveAndMemory.test.js` (`14/14`).
- **Disabled STCR Candidate Isolation**: `AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE` remains excluded from RAG and runtime indices (`ai3_2KnowledgeIntegration.test.js`, `ai4ChatbotIntelligence.test.js`).
- **Veterinary Safety**: `livestock_emergency` overrides live tools with `URGENT_VETERINARY_REFERRAL` across EN/TA/Tanglish (`ai7LiveAndMemory.test.js`). `get_livestock_summary` emits `NO_PREGNANCY_INFERENCE_FROM_BREEDING_DATES` and `NO_VETERINARY_PRESCRIPTIONS`.
- **IoT & Soil Unit Integrity**: Unknown soil `npkUnit` is preserved as `'unknown unit'` (never defaulted to `'kg/ha'`), and IoT readings remain labeled separately from lab reports.
