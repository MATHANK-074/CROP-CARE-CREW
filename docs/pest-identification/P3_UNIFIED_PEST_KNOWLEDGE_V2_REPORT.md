# P3 — Unified Pest Knowledge Engine V2 Report

## 1. Knowledge Base V2 Coverage & Compatibility

- **File:** `server/data/pests/krishiguard_pest_knowledge_v2.json` (`version: 2.0.0-pilot`, `status: SOURCE_BACKED_EXPANSION_NOT_FIELD_VALIDATED`)
- **Rollback File Preserved:** `server/data/pests/krishiguard_pest_knowledge_v1.json` (`1.0.0-pilot`) remains untouched.
- **Crop Coverage (62 records across 6 crops):**
  - Tomato: **14**, Potato: **11**, Onion: **10**, Garlic: **10**, Carrot: **5**, Turmeric: **12**
- **Eligibility Breakdown:**
  - `SOURCE_BACKED_SCREENING` (`localManagementEligible: true`): **21**
  - `REFERENCE_ONLY_LOCAL_REVIEW` (`localManagementEligible: false`): **41**
- **Original V1 Compatibility:** All **15** original V1 pest IDs are preserved and validated on load.
- **Beneficial Organism Coverage:** **11** beneficial organism groups (`beneficialOrganisms`, `BENEFICIAL_REFERENCE_ONLY`, `pesticideRecommendation: null`).
- **Sources:** **47** agricultural source references (`TNAU`, `NIPHM`, `UC IPM`, `EPPO`).

## 2. Regional Verification & Colorado Potato Beetle Handling

- Separated biological host compatibility, visual identification, `regionalStatus`, `localManagementEligible`, and `status`:
  - `TN_EXTENSION_HOST_REFERENCE` (22)
  - `INDIA_HOST_REFERENCE_LOCAL_REVIEW` (22)
  - `INTERNATIONAL_REFERENCE_LOCAL_STATUS_UNKNOWN` (17)
  - `INDIA_REPORTED_ABSENT` (1 — `potato_colorado_potato_beetle`, *Leptinotarsa decemlineata*)
- **Colorado Potato Beetle (`Leptinotarsa decemlineata`):**
  - Preserves `INDIA_REPORTED_ABSENT` and `localManagementEligible: false`.
  - Displays possible identification, scientific name, V2 `overview`, `possibleImpact`, visible characteristics, EPPO regional absence warning, and instructs not to move the specimen and to contact a local plant-health official — with zero local pesticide recommendations.

## 3. Overview Improvements & Management Restrictions

- **Result Screen (`mobile app/app/tools/pest-result.tsx`):**
  - Populates **About this Pest** and **Possible Impact** from V2 `overview` and `possibleImpact` (including for reference-only and `INDIA_REPORTED_ABSENT` matches).
  - Separates **Key Observations (From Photo)** (`visibleCharacteristics` from Gemini) from **General Reference Symptoms (Knowledge Base)** (`kbSymptoms` from V2).
  - Unmatched/unknown pests outside V2 clearly display unverified AI observations without fabricated management guidance.
- **Management Eligibility:**
  - Chemical treatment guidance remains withheld (`CURRENT_INDIA_LABEL_NOT_VERIFIED`) across all 62 V2 records.
  - Reference-only and `INDIA_REPORTED_ABSENT` entries withhold local treatment (`organic.available: false`, `chemical.available: false`).
  - Beneficial organisms display conservation guidance and explicitly forbid insecticide sprays.

## 4. Pest Library, Symptom Assessment, Crop Protection, History & Recovery

- **Pest Library (`mobile app/app/tools/pest-library.tsx`):** Supports search by English/Tamil name, scientific name, and aliases; crop filter + **Beneficial** filter (11 groups); and regional filters (`Tamil Nadu`, `India Reference`, `International`).
- **Symptom Assessment (`server/services/pestKnowledgeService.js`):** Uses eligible screening records + root/below-ground safeguards (`carrot_root_knot`, conflict detection, insufficient-evidence `inconclusive`).
- **Crop Protection Integration (`crop-protection.tsx`, `crop-protection-overview.tsx`, `crop-protection-detail.tsx`):**
  - `Biological Control` connects to `/tools/pest-library?filter=beneficial`.
  - `crop-protection-overview.tsx` separates `localManagementEligible` screening pests from `Reference-Only Pest Entries (Local Review Needed)`.
- **History & Recovery Compatibility:**
  - `serializePestRecord` attaches `updatedV2Reference` (`version: 2.0.0-pilot`) separately for historical V1 MongoDB documents without rewriting original diagnosis snapshots.
  - Observation-only recovery monitoring (`/tools/recovery-create`, `unverified_monitoring`) is permitted for international/reference-only/inconclusive records and withheld for beneficial organisms.
- **Offline Cache:** `toolsPestService.ts` uses version-aware `@krishiguard/tools_pest_library_v2` and removes obsolete `@krishiguard/tools_pest_library_v1` upon successful V2 sync.

## 5. Verification Results

- **Pest Knowledge Engine V2 Tests (`server/tests/pestIdentification.test.js`):** **16/16 passed**.
- **Nutrient Deficiency Regression (`server/tests/nutrientDeficiency.test.js`):** **Passed** (`exit code 0`).
- **Live Gemini V2 Verification:** Tested with `mobile app/assets/images/pest/pest-hero.webp` (generated caterpillar-on-leaf image, not an independently verified field specimen; crop `Tomato`, part `leaf`). Gemini (`gemini-3.5-flash-lite`) returned `possible_pest` and V2 matched `tomato_leaf_eating_caterpillar` (`2.0.0-pilot`, `TN_EXTENSION_HOST_REFERENCE`, `overview` populated). Functional execution only — not proof of field diagnostic accuracy.
- **Mobile TypeScript (`npx tsc --noEmit`):** **Passed** (`exit code 0`, 0 errors).

## 6. Files Created / Modified

- `server/data/pests/krishiguard_pest_knowledge_v2.json` (new)
- `server/services/pestKnowledgeService.js` (modified)
- `server/models/PestIdentification.js` (modified)
- `server/routes/toolsPest.js` (modified)
- `server/tests/pestIdentification.test.js` (modified)
- `mobile app/types/tools.ts` (modified)
- `mobile app/services/toolsPestService.ts` (modified)
- `mobile app/app/tools/pest-result.tsx` (modified)
- `mobile app/app/tools/pest-library.tsx` (modified)
- `mobile app/app/tools/crop-protection.tsx` (modified)
- `mobile app/app/tools/crop-protection-overview.tsx` (modified)

## 7. Remaining Limitations & Rollback

- **Limitations:** Chemical label verification remains pending; Tamil names are working translations pending official review; functional tests do not establish field diagnostic accuracy.
- **Rollback:** Point `KB_V2_PATH` in `pestKnowledgeService.js` back to `krishiguard_pest_knowledge_v1.json` (or restore pre-P3 `pestKnowledgeService.js`, `toolsPest.js`, `PestIdentification.js`, and mobile files). Existing MongoDB documents remain compatible.
