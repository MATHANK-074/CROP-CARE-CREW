# P2 — Complete Pest Identification & Management Engine Implementation Report

## 1. Knowledge Base Coverage

- **File:** `server/data/pests/krishiguard_pest_knowledge_v1.json` (`version: 1.0.0-pilot`, `status: SOURCE_BACKED_DRAFT_NOT_FIELD_VALIDATED`)
- **Supported Crops (6):** `tomato`, `potato`, `onion`, `garlic`, `carrot`, `turmeric`
- **Total Records:** **15** crop-specific pest records
- **Screening-Eligible Records (`SOURCE_BACKED_SCREENING`):** **10**
  - Tomato (3): `tomato_fruit_borer`, `tomato_leafminer`, `tomato_whitefly`
  - Potato (3): `potato_tuber_moth`, `potato_aphid`, `potato_cutworm`
  - Onion (1): `onion_thrips`
  - Garlic (1): `garlic_thrips`
  - Carrot (0)
  - Turmeric (2): `turmeric_shoot_borer`, `turmeric_rhizome_scale`
- **Reference-Only Records (`REFERENCE_ONLY_LOCAL_REVIEW`):** **5**
  - `tomato_aphid`, `onion_leafminer`, `garlic_bulb_mite`, `carrot_aphid`, `carrot_root_knot`
- **Sources:** **16** agricultural references (`S1`–`S16`, TNAU & UC IPM)

## 2. Gemini Provider Configuration & Live Verification

- **Provider:** `gemini` (`enabled: true`, `configured: true`)
- **Model:** `gemini-3.5-flash-lite` (no secrets logged or stored in diagnosis records)
- **Safeguards:**
  - `sharp` preprocessing validates JPEG/PNG/WebP format, dimensions, and size (`GEMINI_MAX_IMAGE_MB`).
  - Prompt instructs visual screening only, treats image and farmer notes as untrusted input, forbids invented pesticide dosages/confidence percentages, and supplies crop-specific `SOURCE_BACKED_SCREENING` candidates without forcing a match.
  - Response validation in `server/services/toolsPestService.js` (`validateGeminiPestResponse`) handles malformed JSON, missing fields, and unsupported statuses.
- **Live Gemini Verification:**
  - Tested against `mobile app/assets/images/pest/pest-hero.webp` (caterpillar on leaf, crop `Tomato`, part `leaf`).
  - `preprocessImageForAi` succeeded (`image/jpeg`).
  - `analyzePestWithGemini` returned `possible_pest` (`Fruit borer larva` / `காய் துளைப்பான் லார்வா`).
  - `matchPestIdentification` matched canonical `tomato_fruit_borer` with `verifiedGuidanceAvailable: true`.
  - Note: Functional/live tests verify pipeline execution, not real-world diagnostic accuracy.

## 3. Knowledge Matching, Management Guidance & Beneficial Insects

- **Deterministic Matching (`server/services/pestKnowledgeService.js`):**
  - Matches Gemini output strictly by exact canonical `id`, exact `scientificName`, or explicitly approved aliases — no unrestricted cross-species fuzzy matching.
  - Rejects incompatible crop–pest predictions as `inconclusive` (`cropCompatibility: 'incompatible'`) without rewriting them to match the selected crop.
  - Enforces root-knot nematode (`carrot_root_knot`) leaf-photo safeguard (requires `root` observation).
  - External/unknown pests return `verifiedGuidanceAvailable: false` without fabricated treatments.
- **Management Guidance:**
  - **Organic:** Populated from `culturalMechanical` and `biological` KB entries with non-certification/no-dose disclaimer.
  - **Chemical:** All 15 records have `chemical: null` (`CURRENT_INDIA_LABEL_NOT_VERIFIED`); always returns `available: false` and displays *"Verified chemical treatment guidance is currently unavailable. Consult an agricultural officer before applying pesticides."* plus PPE/label/pollinator safety notes.
  - **IPM:** Populated from KB `inspection` and `ipm` fields.
- **Beneficial Insects:**
  - Handled separately (`beneficial_insect`), with natural-enemy conservation guidance, no insecticide recommendations, and `inconclusive` fallback if ambiguous.

## 4. Symptom-Based Assessment

- Short 4-question deterministic workflow (`GET /api/tools/pest/symptoms/questions`, `POST /api/tools/pest/symptoms/assess`) supporting `"Not sure"` responses.
- Returns `inconclusive` on insufficient or conflicting observations, enforces root-only confirmation for `carrot_root_knot`, and never displays artificial confidence percentages.
- Activated via `mobile app/app/tools/pest-symptoms.tsx` and the **Identify from Symptoms** button on `pest-identification.tsx`.

## 5. Backend API & MongoDB Persistence

- **Routes (`server/routes/toolsPest.js`, mounted at `/api/tools/pest`):**
  - `POST /identify` (auth, idempotent, farm-linked or standalone crop)
  - `GET /crops` (auth)
  - `GET /library` (auth, searchable, paginated)
  - `GET /symptoms/questions` (auth, crop-specific)
  - `POST /symptoms/assess` (auth, idempotent, persisted)
  - `GET /history`, `GET /history/:id`, `GET /history/:id/image`, `DELETE /history/:id` (auth, user-owned, paginated)
- **Model (`server/models/PestIdentification.js`):**
  - Extended with optional `farmId`, `assessmentMethod` (`gemini` | `symptom_based`), `canonicalPestId`, `knowledgeBaseVersion`, `cropCompatibility`, `referenceOnly`, `verifiedGuidanceAvailable`, `managementGuidance`, `sourceReferences`, `originalAiPrediction`, and `symptomObservations`.

## 6. Mobile UI, Library, Recovery & Offline Handling

- Preserved P1 design (`pest-hero.webp`, `#194E32`, Sora Bold / Manrope / Noto Sans Tamil, 6-tab `KrishiBottomNav`).
- Fixed Quick Actions in `pest-identification.tsx`: `Pest Library` → `/tools/pest-library`, `Management` → `/tools/pest-library?tab=management`.
- Connected `pest-result.tsx` Organic/Chemical/IPM cards to `managementGuidance`, added expandable `Agricultural References`, and connected `Start Recovery Monitoring` to `/tools/recovery-create` (`problemCategory: 'pest_attack'`, `diagnosisId`, `conditionVerificationStatus`, `symptoms`, `notes`, including observation-only monitoring for inconclusive results and excluding beneficial insects).
- Offline support: caches pest history and pest library in `AsyncStorage`, preserves selected crop/image/notes on API errors, and provides `Save Assessment Draft`.

## 7. Verification Results

- **Pest Unit & Mocked Tests (`server/tests/pestIdentification.test.js`):** **14/14 passed** (KB integrity, screening vs reference-only, Gemini JSON validation, malformed JSON, compatible/incompatible/unknown pests, beneficial insects, inconclusive & root-knot safeguard, unsupported crop, symptom assessment, conflicting/missing symptoms, unverified chemical exclusion).
- **Nutrient Regression (`server/tests/nutrientDeficiency.test.js`):** **Passed** (`exit code 0`).
- **MongoDB Ownership, Idempotency & Live Gemini Check:** **Passed** (`exit code 0`).
- **Mobile TypeScript (`npx tsc --noEmit`):** **Passed** (`exit code 0`, 0 errors).

## 8. Files Created / Modified

- `server/data/pests/krishiguard_pest_knowledge_v1.json` (new)
- `server/services/pestKnowledgeService.js` (new)
- `server/services/toolsPestService.js` (modified)
- `server/models/PestIdentification.js` (modified)
- `server/routes/toolsPest.js` (modified)
- `server/tests/pestIdentification.test.js` (new)
- `mobile app/types/tools.ts` (modified)
- `mobile app/services/toolsPestService.ts` (modified)
- `mobile app/app/tools/pest-identification.tsx` (modified)
- `mobile app/app/tools/pest-result.tsx` (modified)
- `mobile app/app/tools/pest-library.tsx` (new)
- `mobile app/app/tools/pest-symptoms.tsx` (new)
- `mobile app/app/tools/recovery-create.tsx` (modified)

## 9. Remaining Limitations & Rollback

- **Limitations:** Real-world field accuracy is not established by functional tests; chemical labels remain unverified (`CURRENT_INDIA_LABEL_NOT_VERIFIED`); offline symptom assessment saves drafts locally when the backend is unreachable rather than duplicating the KB engine on-device.
- **Rollback:** Revert the modified files listed above and delete `krishiguard_pest_knowledge_v1.json`, `pestKnowledgeService.js`, `pest-library.tsx`, `pest-symptoms.tsx`, and `pestIdentification.test.js`; existing `PestIdentification` documents remain backward-compatible.
