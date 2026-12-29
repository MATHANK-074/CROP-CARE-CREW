# TR2 — Knowledge Integration Report

## 1. Summary
TR2 integrated the existing KrishiGuard agricultural catalogues and knowledge bases into the unified Treatment & Crop Recovery Advisory Engine (`server/services/treatmentRecoveryAdvisoryService.js`, `KNOWLEDGE_VERSION = "tr_unified_v1.0.0"`) without deleting, overwriting, or inflating any baseline dataset counts.

## 2. Preserved Baseline Record Counts
Verified by `server/tests/treatmentRecovery.test.js` (Test 1):
- **Chemical Fertilizers (`CHEMICAL_FERTILIZERS`)**: `30` records preserved
- **Organic Fertilizers (`ORGANIC_FERTILIZERS`)**: `15` records preserved
- **Disease Advisories (`DISEASE_ADVISORIES`)**: `10` records preserved
- **Crop Protection References (`CROP_PROTECTION_REFERENCES`)**: `10` records preserved
- **Pest Knowledge V2 (`server/data/pests/krishiguard_pest_knowledge_v2.json`)**: `62` pest records + `11` beneficial organism groups preserved

## 3. Connected Engines & Services
- **Fertilizer & STCR Engine**: `server/services/tnFertilizerEngine.js` (`recommendFertilizer`)
- **Crop Knowledge Service**: `server/services/cropKnowledgeService.js` (`getCropByAlias`)
- **Pest Knowledge V2**: `server/data/pests/krishiguard_pest_knowledge_v2.json` (`records`, `beneficialOrganisms`, `sources`)
- **Soil Health**: `SoilTestRecord` integration with `ppm` unit-mismatch flagging and `planAvailable: false` preservation when STCR equations are unavailable.
