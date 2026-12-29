# TR1 — Combined Knowledge Coverage Report

| Module | Dataset Path | Records | Supported Crops | Disease/Pest/Nutrient Coverage |
|---|---|---|---|---|
| Disease Recovery Advisory | `mobile app/data/toolsReferences.ts` (`DISEASE_ADVISORIES`) | **10** | Core TN crops (`TARGET_TOOL_CROPS`) | 10 disease advisories (symptoms, cultural, biological, prevention, `referenceSource`) |
| Chemical Fertilizer Guide | `mobile app/data/fertilizerCatalogue.ts` (`CHEMICAL_FERTILIZERS`) | **30** | General crop catalogue | Nitrogen, Phosphorus, Potassium, NPK/Specialty, Secondary, Micronutrients |
| Organic Fertilizer Guide | `mobile app/data/fertilizerCatalogue.ts` (`ORGANIC_FERTILIZERS`) | **15** | General crop catalogue | Organic manures, oil cakes, green manures, biofertilizers |
| Crop Protection Advisory | `mobile app/data/toolsReferences.ts` (`CROP_PROTECTION_REFERENCES`) | **10** | Core TN crops | 10 protection references (`chemicalGuidanceStatus: 'verified_pending_label_review'`) |
| Pest Knowledge V2 (Connected) | `server/data/pests/krishiguard_pest_knowledge_v2.json` | **62** | Tomato (14), Potato (11), Onion (10), Garlic (10), Carrot (5), Turmeric (12) | 62 pests, 11 beneficial organism groups, 47 sources |
| Nutrient Deficiency (Connected) | `server/data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json` | **36** | Tomato, Potato, Onion, Garlic, Carrot, Turmeric | 6 nutrients (26 enabled, 8 reference-only, 2 unavailable) |

## Architectural Recommendation
Consolidate mobile static references (`toolsReferences.ts`, `fertilizerCatalogue.ts`) with a centralized, versioned source registry (`server/data/sources/`) without deleting working local offline catalogues, so citations, Tamil translations, and label-verification statuses stay synchronized across modules.
