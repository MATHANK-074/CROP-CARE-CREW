# TR1 — Agricultural Safety & Evidence Audit

1. **Chemical Fertilizer Quantities:** `CHEMICAL_FERTILIZERS` (30 items) lists verified grade compositions (`N-P2O5-K2O`) and general purpose without fabricating farm-specific kg/acre prescriptions. `tnFertilizerEngine.js` safely withholds STCR numeric dosages (`UNVERIFIED_EQUATION`) when verified equations are absent.
2. **Organic Fertilizer Variability:** `organic-fertilizers.tsx` explicitly displays a `ToolDisclaimer` noting that organic manure nutrient content varies by feedstock and composting method; no fabricated constant NPK percentages or unverified quotations are shown.
3. **Chemical Crop Protection Safety:** All 10 `CROP_PROTECTION_REFERENCES` and all 62 `krishiguard_pest_knowledge_v2.json` records withhold unverified chemical pesticide dosages (`chemicalGuidanceStatus: 'verified_pending_label_review'`). `crop-protection.tsx` surfaces a **Safety first** card covering label registration, target pest, PPE, PHI, REI, and environmental precautions.
4. **Recovery Guarantees:** `disease-recovery.tsx` and `toolsRecovery.js` avoid guaranteed cure or yield claims.
5. **Key Safety Gap:** `crop-protection-overview.tsx` ignores `params.focus` (`cultural | biological | chemical`), so farmers tapping "Chemical options" land on the generic overview rather than a dedicated label-safety & withheld-guidance view.
