# AI7 Root Cause Analysis — Intent Classification & Context Defect

## 1. Observed Defect
- **Original Question**: `"What is the temperature now?"`
- **Normalized Question**: `"what is the temperature now?"`
- **Extracted Entities**: `{ crops: [], animals: [], nutrients: [], units: [], relativeDate: null, hasNegation: false }`
- **Predicted Intent**: `weather_now` (`similarityScore: 0.6037`, alternatives: `crop_cultivation: 0.051`, `market_price: 0.0417`)
- **Abstention Reason**: `missingContext: ['farmId']` -> `clarificationRequired: true` -> `CLARIFICATION_REQUIRED`

## 2. Exact Root Causes
1. **Context Key Mismatch (`intentClassifier.js` vs `localAssistantOrchestrator.js`)**:
   - `localAssistantOrchestrator.js` passed `effectiveCtx.activeFarmId`, whereas `intentClassifier.js` line 117 checked `if (requiredContext.includes('farmId') && !context.farmId)`. Because `context.farmId` was always `undefined`, every farm-scoped intent (`weather_now`, `weather_forecast`, `tasks_today`, `active_crops`, `soil_report`, `livestock_summary`) set `clarificationRequired = true` even when a farm was selected.
2. **NLU Rule & Synonym Gaps (`intentClassifier.js`)**:
   - `"How hot is it today?"`, `"Innaiku temperature evlo?"`, and `"Ippo veppanilai enna?"` failed to route to `weather_now` (`tasks_today` or `ambiguous_reference` won).
   - `"Potato leaves have dark water soaked spots in cool weather"` triggered `weather_now` due to `"weather"`, and `"What is the soil temperature?"` triggered `weather_now` before negative lookahead checked `"soil"`.

## 3. Fixes Applied
- `server/services/assistant/intentClassifier.js`: Checked `Boolean(context.activeFarmId || context.farmId)`, added multilingual rules distinguishing air weather, soil temperature, livestock fever/body temp, weather forecasts, and greetings/help, and added multi-turn carry-over for `"What about tomorrow?"` and `"What is the pH?"`.
- `server/services/assistant/localAssistantOrchestrator.js`: Cleared `lastIntent`, `currentTopic`, and `clarificationState` when `farmSwitched` is true.
- `server/services/assistant/responseGenerator.js`: Added dedicated thank-you response under `greeting`/`assistant_help`.
- `mobile app/services/homeDashboardUtils.ts` & `FloatingKrishiAI.tsx`: Guarded `partitionHomeTasks` against non-array inputs and shortened Tamil composer placeholder to prevent 320px 3-line clipping.
