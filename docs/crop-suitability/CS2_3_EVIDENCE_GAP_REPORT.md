# CS2.3 — Agricultural Evidence Gap & Conflict Report

**Dataset:** `server/data/crops/krishiguard_crop_knowledge_v1.json` (`research_seed_requires_local_agronomist_validation`)

## 1. Universal Evidence Gaps (0/12 Crops Populated)
- `soil_available_npk`: `null` across all 12 crops (soil fertility thresholds are not established here).
- `relative_humidity_percent`: `null` across all 12 crops.
- `soil_moisture_sensor_threshold_percent`: `null` across all 12 crops (no uncalibrated sensor thresholds).

## 2. Partial Evidence Gaps by Field
- `soil_ph`: Only **2/12** crops have documented pH (`turmeric`: `4.5–7.5`, `finger_millet`: `4.5–7.5`); `null` for the other 10 crops.
- `soil_preference`: Missing (`null`) for **6/12** crops (`sugarcane`, `groundnut`, `rice`, `maize`, `finger_millet`, `barnyard_millet`).
- `surface_or_crop_water_requirement_mm`: Missing (`null`) for **5/12** crops (`turmeric`, `little_millet`, `foxtail_millet`, `kodo_millet`, `barnyard_millet`).
- `rainfall_mm`: Missing (`null`) for **3/12** crops (`little_millet`, `kodo_millet`, `barnyard_millet`). Furthermore, `groundnut`, `rice`, `maize`, `pearl_millet`, `finger_millet`, and `foxtail_millet` have `period: "unspecified"`; `sugarcane` has `"total rainfall; source does not explicitly label period"`.
- `temperature_c`: Missing (`null`) for **1/12** crop (`little_millet`); `barnyard_millet` uses distinct `day`/`night` ranges; `sugarcane` is germination optimum only.
- `risk_factors`: Missing (`null`) for **5/12** crops (`groundnut`, `rice`, `maize`, `sorghum`, `kodo_millet`).
- `documented_district_examples`: Missing (`null`) for **2/12** crops (`pearl_millet`, `finger_millet`).
- `fertilizer_dose_npk`: Present as informational blanket examples only on **2/12** crops (`sorghum`, `foxtail_millet` where `K2O_kg_ha` is `null`); `null` on the remaining 10 crops.

## 3. Conflicting Evidence
- **`foxtail_millet` (`conflicting_season_evidence`):** ICAR-IIMR (`IIMR_GAP`) reports `rainfed_months: [8, 9]`, `kharif_irrigated_months: [6, 7]`, and `summer_irrigated_months: [1]`, which differs from locality-specific TNAU windows (`[6, 7]`, `[9, 10]`, `[2, 3]`). Both are preserved separately without merging or averaging.
