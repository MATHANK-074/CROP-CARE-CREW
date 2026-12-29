# AI2 — Evidence Gap Report

## 1. Preserved Agricultural Evidence Gaps
1. **Chemical Pesticide Dosages**: Withheld across all 62 Pest Knowledge V2 records and Crop Protection references pending CIB&RC / TNAU product-label verification.
2. **STCR Fertilizer Equations**: Missing for several crop/region combinations; dataset examples explicitly teach the assistant to withhold numeric kg/acre dosages when `SoilTestRecord` or verified STCR equations are absent.
3. **Organic Manure Nutrient Composition**: Exact NPK percentages are not fabricated due to feedstock and composting variability.
4. **Veterinary Clinical Diagnosis**: Cattle care and feed rules are prototype references and must defer to a veterinarian for clinical diagnosis or ration formulation.
5. **Limited Tamil Translations on Some Technical Fields**: Where verified Tamil text is absent in upstream JSONs, Tamil templates preserve safe summaries and explicitly cite the source rather than inventing unverified technical claims.
