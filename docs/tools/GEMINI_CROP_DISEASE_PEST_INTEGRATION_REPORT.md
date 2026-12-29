# KrishiGuard — Gemini AI Integration Report (Crop Disease Prediction & Pest Identification)

**Date:** 2026-12-25  
**Scope:** Backend `@google/genai` integration (`gemini-3.5-flash-lite`), MongoDB `AIAnalysisCache` + `AIUsageTracker`, Crop Disease Prediction primary provider + FastAPI V2 local fallback, Pest Identification backend & frontend, and EN/TA localization.

---

## 1. Gemini Model Verification & Environment Configuration

- **SDK**: `@google/genai` installed in `server/package.json`.
- **Model Selection**: Verified via `ai.models.list()`. `gemini-2.5-flash` returned HTTP `404` ("no longer available to new users; please use `models/gemini-3.5-flash-lite`"). Configured **`GEMINI_MODEL=gemini-3.5-flash-lite`** in `server/.env` and `server/.env.example`.
- **Environment Variables (`server/.env.example` safe placeholders)**:
  `GEMINI_ENABLED`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`, `GEMINI_MAX_OUTPUT_TOKENS`, `GEMINI_MAX_IMAGE_MB`, `GEMINI_CACHE_TTL_HOURS`, `GEMINI_MAX_RETRIES`, `GEMINI_DAILY_REQUEST_BUDGET`, `GEMINI_USER_DAILY_REQUEST_LIMIT`, `GEMINI_MIN_REQUEST_INTERVAL_MS`, `DISEASE_AI_PROVIDER`, `PEST_AI_PROVIDER`, `DISEASE_LOCAL_FALLBACK_ENABLED`.

---

## 2. Files Created & Modified

### Created
- `server/services/ai/geminiService.js` (shared `@google/genai` client, `preprocessImageForAi` with EXIF rotation/metadata stripping/1280px resize/blank-dark check/SHA-256, atomic quota reservation, cooldown/429 handling, in-flight deduplication, schema validation)
- `server/models/AIAnalysisCache.js` (TTL-indexed MongoDB cache scoped by user, farm, analysisType, imageSha256, crop, growthStage, observations, provider, model, promptVersion, schemaVersion)
- `server/models/AIUsageTracker.js` (persistent app & per-user daily outbound request counters, token counters, cache hits, rate-limit cooldown)
- `server/models/PestIdentification.js`
- `server/services/toolsPestService.js`
- `server/routes/toolsPest.js` (`POST /identify`, `GET /history`, `GET /history/:id`, `GET /history/:id/image`, `DELETE /history/:id`)
- `server/test-gemini-integration.js`
- `mobile app/services/toolsPestService.ts`
- `docs/tools/GEMINI_AI_DEMO_STARTUP_GUIDE.md`

### Modified
- `server/models/CropDiagnosis.js`, `server/services/toolsDiseaseService.js`, `server/routes/toolsDisease.js`, `server/server.js`, `server/.env.example`
- `mobile app/types/tools.ts`, `mobile app/services/toolsDiseaseService.ts`, `mobile app/app/tools/disease-prediction.tsx`, `mobile app/app/tools/disease-result.tsx`, `mobile app/app/tools/pest-identification.tsx`

---

## 3. Verification Results

### Mocked Automated Tests
- **Express Gemini & Disease Suites (`server/test-gemini-integration.js` + `server/test-tools-disease.js`)**: **11/11 passed** (missing key, invalid key 401, valid JSON, malformed JSON, invalid schema, HTTP 429 no-retry, cache key isolation, beneficial insect protection, blank image rejection, auth guards).
- **Farm Calculator Tests**: **6/6 passed**.
- **Mobile TypeScript (`npx tsc --noEmit`)**: **0 errors** (exit code `0`).

### Quota-Conscious Live API Smoke Test (`gemini-3.5-flash-lite`)
- **Live Disease Call (`18778e92.png`, Potato)**: `HTTP 200`, `provider: "gemini"`, `modelName: "gemini-3.5-flash-lite"`, `status: "no_obvious_disease"`, `disease: "Healthy plant"` (`"ஆரோக்கியமான தாவரம்"`), `certainty: "high"`, `cached: false`.
- **Cache Repeat Call (same `18778e92.png`)**: `HTTP 200`, `cached: true` (0 additional Gemini outbound calls).
- **Live Pest Call (`19a2c100.png`)**: `HTTP 200`, `provider: "gemini"`, `modelName: "gemini-3.5-flash-lite"`, `status: "possible_pest_damage"`, `pestName: {"en":"Early blight / Fungal spot damage","ta":"முன்காலை கருகல் நோய் / பூஞ்சை புள்ளி சேதம்"}`, `cached: false`.
- **Recorded `AIUsageTracker` Totals**: `totalOutboundRequests: 7` (5 earlier pre-switch probes + 2 live `gemini-3.5-flash-lite` successes), `successfulRequests: 2`, `cacheHits: 1`, `inputTokens: 2931`, `outputTokens: 707`.

---

## 4. Known Limitations & Pending Manual UI Verification
- Live smoke test was terminal-based on 2 sample images; it does not establish field-level diagnostic accuracy.
- Gemini API requires internet connectivity; offline mode relies on cached history or local FastAPI fallback (for supported crops when FastAPI is running on port `8000`).
- Browser/physical-device UI walkthrough remains for the project owner.
