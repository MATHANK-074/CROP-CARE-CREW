# Farm Digital Twin Architecture

- **Hierarchy:** `Farmer (User)` → `FarmPlot (farmId)` → `CropCycle (cropCycleId)`
- **Linked Records:** `SoilReport`, `SensorReading`, `WeatherSnapshot`, `DiseaseRecord`, `FarmActivity`, `RiskAssessment`, `Recommendation`, `PreventiveAlert` — all scoped by `userId` + `farmId` (and `cropCycleId` where crop-specific).
- **Provenance:** Every record stores `source_type` (`LAB_MANUAL`, `ESP32_SENSOR`, `REGIONAL_REFERENCE`), `verified`, and `recorded_at`.
