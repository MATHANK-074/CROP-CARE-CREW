# CS2.5 — Evidence Coverage Report

- **Crops Validated:** 12 (`turmeric`, `sugarcane`, `groundnut`, `rice`, `maize`, `sorghum`, `pearl_millet`, `finger_millet`, `little_millet`, `foxtail_millet`, `kodo_millet`, `barnyard_millet`).
- **Authoritative Sources:** 22 (`TNAU Agritech`, `TNAU Crop Production Guide 2020`, `ICAR-IIMR`, `GoI PPQS`).
- **Nutrient Safety Verified:** `soil_available_npk` (`null` for all 12 crops) is never compared against informational `fertilizer_dose_npk` (`sorghum`, `foxtail_millet`).
- **Rainfall vs. Water Requirement Separation:** Annual/seasonal/unspecified `rainfall_mm` is never compared directly against `surface_or_crop_water_requirement_mm`.
- **Conflicting Evidence Preserved:** `foxtail_millet` `conflicting_season_evidence` (`IIMR_GAP` vs `TNAU_THINAI`) is flagged as a manageable risk (`CONFLICTING_SEASON_EVIDENCE`) rather than averaged.
