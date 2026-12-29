# KrishiGuard — Tools Module Backend Integration Contract

This document defines the expected backend API contracts for the Tools screens that currently operate in frontend-ready / honest-unavailable mode until backend endpoints are implemented.

---

## 1. Disease, Nutrient & Pest Image/Symptom Diagnosis

### `POST /api/tools/diagnose`
- **Request (`multipart/form-data` or JSON)**:
  - `farmId`: string (optional)
  - `mode`: `'disease' | 'nutrient' | 'pest'`
  - `cropId`: string (supported MVP crops: `turmeric`, `tomato`, `potato`, `carrot`, `garlic`, `onion`, or Tamil Nadu reference crops)
  - `growthStage`: string
  - `affectedPart`: string
  - `symptomNotes`: string
  - `image`: file / URI (optional)
- **Response (`200 OK`)**:
  - `status`: `'success' | 'inconclusive' | 'unsupported_crop'`
  - `cropName`: string
  - `predictedDisease` / `pestName`: string
  - `scientificName`: string (optional)
  - `confidencePercent`: number (`0–100`, derived strictly from actual model inference)
  - `severityLabel`: string
  - `symptoms`: string[]
  - `possibleCauses`: string[]
  - `alternativePredictions`: `Array<{ name: string; confidencePercent: number }>`
  - `immediateGuidance`: string[]
  - `organicOptions`: string[]
  - `chemicalOptions`: string[] (label-verified only, no unapproved prescriptions)
  - `preventionMeasures`: string[]

---

## 2. Soil Health & Crop Suitability Assessment

### `POST /api/tools/soil-assessment`
- **Request**: `SoilAssessmentInput` (`farmId`, `fieldName`, `soilType`, `ph`, `ec`, `organicCarbon`, `nitrogen`, `phosphorus`, `potassium`, `micronutrients`, `unitSystem: 'kg_ha' | 'ppm'`, `testDate`, `notes`)
- **Response**: `200 OK` with deterministic/TNAU-referenced soil status summary, amendment guidance, and citation metadata.

### `POST /api/tools/crop-suitability`
- **Request**: `CropSuitabilityInput` (`farmId`, `district`, `soilType`, `season`, `landArea`, `areaUnit`, `irrigationAvailable`, `waterSource`, `ph`, `nutrientsSummary`)
- **Response**: `200 OK` with ranked suitable crops, agronomic rationale in EN/TA, and source references.

---

## 3. Fertilizer Recommendation

### `POST /api/tools/fertilizer-recommendation`
- **Request**: `FertilizerRecommendationInput` (`farmId`, `cropName`, `variety`, `growthStage`, `landArea`, `areaUnit`, `hasSoilTest`, `soilN`, `soilP`, `soilK`, `previousApplications`, `irrigationMethod`, `expectedYield`, `budgetInr`)
- **Response**: `200 OK` with crop-stage NPK target, split schedule, organic/chemical options, and source citations.

---

## 4. Recovery Monitoring Sync

### `GET /api/tools/recovery-plans?farmId=<id>`
### `POST /api/tools/recovery-plans`
### `POST /api/tools/recovery-plans/:planId/observations`
- Syncs local `RecoveryPlan` drafts (`services/toolsStorageService.ts`) to MongoDB when online, preserving `farmId`, `cropName`, `diseaseName`, `status`, and timestamped `RecoveryObservation` entries.

---

## 5. Conversational AI Farming Assistant (RAG + LLM)

### `POST /api/tools/assistant/query`
- **Request**: `{ farmId?: string, language: 'en' | 'ta', query: string, imageUri?: string }`
- **Response**: `{ answer: string, citations: Array<{ title: string, source: string, section?: string }>, disclaimer: string }`
- Must use KrishiGuard's verified agricultural knowledge base (`server/knowledge/cropTaskKnowledge/`) and return English or Tamil explanations without inventing scientific claims.
