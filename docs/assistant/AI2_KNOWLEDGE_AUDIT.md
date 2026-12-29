# AI2 — Agricultural Knowledge Audit

## 1. Existing Repository Knowledge Bases Inspected
| Domain | File Path | Observed Records | Verification Status |
|---|---|---:|---|
| Crop Suitability | `server/data/crops/krishiguard_crop_knowledge_v1.json` | 12 crops | Source-backed |
| Plant Disease Symptoms | `server/data/disease/disease_symptom_knowledge_v1.json` | 5 diseases | Screening-only |
| Disease Recovery | `server/services/treatmentRecoveryAdvisoryService.js` (`DISEASE_RECOVERY_RECORDS`) | 11 records | Source-backed screening |
| Pest Identification & Protection | `server/data/pests/krishiguard_pest_knowledge_v2.json` | 62 pests, 11 beneficial groups, 47 sources | Source-backed; chemical dosages withheld |
| Nutrient Deficiency | `server/data/nutrients/krishiguard_nutrient_deficiency_knowledge_v1.json` | 36 crop-nutrient rules | Visual screening / reference |
| Soil & Fertilizer STCR | `server/data/stcrRules.json` | 5 rule records | STCR-gated (`planAvailable: false` when absent) |
| Livestock Feed Rules | `server/data/livestock/cattle_feed_rules_v1.json` | 11 rules | Prototype reference |
| Tamil Nadu Cattle Feeds | `server/data/livestock/tamil_nadu_cattle_feed_v1.json` | 30 feeds | Reference-only |
| Crop Task Profiles & Rules | `server/knowledge/cropTaskKnowledge/` | 6 crop profiles, 8 rules | Deterministic task rules |
| Mobile Catalogues | `mobile app/data/fertilizerCatalogue.ts`, `toolsReferences.ts`, `soilHealthKnowledge.ts`, `cropCatalogue.ts`, `helpArticles.ts` | 30 chem, 15 org, 10 disease, 10 protection | Bundled client references |

## 2. Unified Knowledge Index Created
- File: `server/data/assistant/krishiguard_chatbot_knowledge_index_v1.json`
- Knowledge Version: `ai2_kb_v1.0.0`
- Total Normalized Records: **183**
