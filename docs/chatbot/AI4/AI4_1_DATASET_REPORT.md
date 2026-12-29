# AI4.1 — Dataset Report

## 1. Expanded Development Dataset (`intent_development_expanded.jsonl`)
- **Builder**: `server/scripts/buildExpandedIntentDevDataset.js`
- **Total Examples**: `1,111` across `34` intent categories
  - English: `368`
  - Tamil: `371`
  - Tanglish: `372`
- **Preserved Files**: `intent_development.jsonl` (`102`) and `intent_heldout.jsonl` (`102`) remain untouched; `0` overlap between expanded development and held-out sets.
- **Labels**: `reviewStatus: "SYNTHETIC_DRAFT_NOT_REAL_USER_DATA"`, `translationStatus: "DRAFT_UNREVIEWED"` for Tamil/Tanglish.
