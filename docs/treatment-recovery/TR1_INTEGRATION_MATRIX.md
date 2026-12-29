# TR1 — Cross-Module Integration Matrix

| Connected Module | Connection Point | Classification | Evidence |
|---|---|---|---|
| **Plant Disease Detection** | `disease-result.tsx` -> `/tools/disease-recovery` & `/tools/recovery-create` | **PARTIALLY_FUNCTIONAL** | `recovery-create` receives diagnosis context; `disease-recovery` link omits `cropId`/`diseaseId` params. |
| **Pest Identification** | `crop-protection-overview.tsx` -> `fetchPestLibrary` (`toolsPestService.ts`) | **FULLY_FUNCTIONAL** | Fetches V2 pest library (62 records) scoped to selected crop. |
| **Soil Health Intelligence** | `chemical-fertilizers.tsx` -> `/tools/soil-health` | **INFORMATIONAL_ONLY** | Redirects to Soil Health screen; does not compute personalized chemical fertilizer dosages. |
| **Soil Nutrient Management** | `fertilizer-assessment.tsx` -> `tnFertilizerEngine.js` | **PARTIALLY_FUNCTIONAL** | Displays real `N/P/K/pH/EC/OC` from `SoilTestRecord`, but `tnFertilizerEngine.js` returns `planAvailable: false`. |
| **Crop Suitability Intelligence** | Independent (`crop-suitability.tsx`) | **NOT_IMPLEMENTED** | No direct link from Treatment & Recovery guides to Suitability. |
| **My Crops** | `crop-protection.tsx` -> `useActiveFarmCrops()` | **FULLY_FUNCTIONAL** | Reads active farm cultivations to default `cropId`. |
| **Farm Tasks** | `toolsRecovery.js` -> `Task` generation | **FULLY_FUNCTIONAL** | Verified in `cropRecovery.test.js` (9/9 passed). |
| **Weather Intelligence** | Not connected in Treatment & Recovery guides | **NOT_IMPLEMENTED** | Spray/irrigation weather windows not integrated. |
| **Recovery Monitoring** | `disease-recovery.tsx` -> `/tools/recovery-monitoring` | **FULLY_FUNCTIONAL** | Opens live recovery monitoring dashboard (`toolsRecovery.js`). |
| **Notification Services** | Recovery task reminders (`toolsRecovery.js`) | **PARTIALLY_FUNCTIONAL** | In-app reminders exist; remote push not verified. |
