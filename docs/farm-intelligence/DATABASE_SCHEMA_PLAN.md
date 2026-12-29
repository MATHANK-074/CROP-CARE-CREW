# Database Schema Plan (MongoDB / Mongoose)

- `FarmPlot`: `userId`, `name`, `district`, `agroClimaticZone`, `areaAcres`, `soilType`, `irrigationSource`
- `SoilReport`: `farmId`, `sourceType` (`LAB_MANUAL` | `ESP32_SENSOR` | `REGIONAL_REFERENCE`), `ph`, `n`, `p`, `k`, `ec`, `moisture`, `recordedAt`
- `CropCycle`: `farmId`, `cropId`, `sowingDate`, `growthStage`, `previousCropId`, `status`
- `DiseaseRecord`: `farmId`, `cropCycleId`, `modelId`, `predictedLabel`, `rawScore`, `validationStatus`, `recordedAt`
