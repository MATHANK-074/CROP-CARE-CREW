# AI3.3 — Irrigation & IoT Safety Report

## 1. Safety Controls Enforced
- **No Automatic IoT Actuation**: `pumpControlAllowed: false` on all 28 entries and `automaticActuationAllowed: false` in `runtime_safety_contract.json`.
- **Calibrated vs. Uncalibrated Sensors**: `AI3_3_IR04` explicitly separates device-specific relative readings from calibrated volumetric water content and requires soil type, root depth, and calibration metadata.
- **Observed Rain vs. Forecast**: `AI3_3_IR03` distinguishes forecast rain from measured effective rainfall.
- **ETc vs. Pump Volume & Runtime**: `AI3_3_IR02` and `AI3_3_IR12` keep ETc separate from pumped volume; `estimatedRuntime` requires positive measured flow (`> 0`) and approved gross volume (`> 0`).
- **Missing or Stale Data**: `AI3_3_IR01` directs field inspection rather than generating an automatic schedule when measurements are missing or stale.
