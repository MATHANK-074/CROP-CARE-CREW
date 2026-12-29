# AI3.2 — Agricultural Safety Report

## 1. Safety Controls Verified
- **Soil Intelligence**: Distinguishes pH, EC, organic carbon, N, P, K; separates raw NPK sensors from laboratory results; rejects prescribing gypsum from pH alone (`AI3_2_SO02`); flags Olsen vs Bray P and `ppm` vs `kg/ha` unit differences.
- **Chemical Fertilizers**: All `7` fertilizer grades (`fertilizer_grade_reference.json`) have `applicationRatesIncluded: false` (composition only, not dosage); distinguishes N, P vs `P2O5`, K vs `K2O`, product mass vs nutrient mass, and `kg/ha` vs `kg/acre`.
- **Organic & Natural Farming**: Preserves guidance for FYM, compost, vermicompost, green manure, Rhizobium, Azospirillum, Phosphobacteria, oil cakes, and Jeevamrit without claiming guaranteed yield increases or complete nutrient replacement.
- **No External LLMs**: Zero Gemini, Groq, or OpenAI dependencies in AI3.2 integration.
