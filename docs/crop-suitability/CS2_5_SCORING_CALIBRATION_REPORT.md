# CS2.5 — Scoring Calibration & Sensitivity Analysis Report

**Test File:** [cropSuitabilitySensitivity.test.js](file:///e:/CROP-CARE-CREW/server/tests/cropSuitabilitySensitivity.test.js)  
**Active Config:** [cropSuitabilityScoringConfig.json](file:///e:/CROP-CARE-CREW/server/config/cropSuitabilityScoringConfig.json) (`cs2_4_provisional_v1.0.0`)

## 1. Weight Configurations Evaluated (Held-Out Split, n = 19)
| Configuration | Weights (`Soil/Climate/Water/Season/Regional/Nutrient`) | Held-Out Top-3 Inclusion | Critical Constraints Preserved |
|---|---|---:|---|
| `baseline` | `25 / 25 / 20 / 15 / 10 / 5` | `19 / 19` | Yes (`S13`, `S14`) |
| `water_season_priority` | `20 / 20 / 25 / 20 / 10 / 5` | `19 / 19` | Yes (`S13`, `S14`) |
| `soil_region_priority` | `30 / 15 / 20 / 15 / 15 / 5` | `19 / 19` | Yes (`S13`, `S14`) |
| `equal_core` | `20 / 20 / 20 / 20 / 15 / 5` | `19 / 19` | Yes (`S13`, `S14`) |

## 2. Calibration Decision
Because all four weight configurations achieve identical held-out Top-3 inclusion (`19/19`) and `krishiguard_crop_knowledge_v1.json` is a `research_seed` without empirical multi-season Tamil Nadu yield trial data, **no empirical evidence justifies altering the provisional `25/25/20/15/10/5` weights**. The `cs2_4_provisional_v1.0.0` configuration is preserved and documented as provisional.
