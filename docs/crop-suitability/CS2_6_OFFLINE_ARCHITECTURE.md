# CS2.6 — Offline Architecture

1. **Single Source of Truth:** Both Node.js Express (`server/services/tnCropRecommendationEngine.js`) and React Native Metro (`mobile app/services/cropSuitabilityService.ts`) execute `mobile app/services/cropSuitabilityCore/index.js`.
2. **Bundled Assets (~49 KB total):**
   - `krishiguard_crop_knowledge_v1.json` (42.7 KB)
   - `tnBatch1Crops.json` (5.1 KB)
   - `cropSuitabilityScoringConfig.json` (0.8 KB)
   - `districtAgroClimaticMapping.json` (0.7 KB)
3. **Local Data Flow (Offline):**
   - Farm context from `FarmContext` (`activeFarm`)
   - Latest soil test from `soilHealthService` cache or manual override
   - Cached weather from `weatherCache` (`getCachedFarmWeather`) with staleness flag
   - Active KB from `cropSuitabilityKnowledgeStore` (cached validated update or bundled default)
   - Deterministic evaluation -> saved to user-scoped `AsyncStorage` + enqueued in `farmOutboxService`.
4. **Auth & Error Boundary:** Offline fallback triggers ONLY on offline device state, network/timeout errors, or `5xx` server unavailability — never on `400/401/403/404/422`.
