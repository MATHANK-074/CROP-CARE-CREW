# CS2.3 — Crop Knowledge Coverage Report

**Dataset:** `server/data/crops/krishiguard_crop_knowledge_v1.json` (`schema_version: 1.0.0`)  
**Total Crops:** 12 | **Total Sources:** 22 | **Tracked Evidence Fields per Crop:** 11

| Crop ID | English / Tamil | Sowing Windows | Varieties | Present Fields (of 11) | Conflicting Evidence |
|---|---|---:|---:|---:|---|
| `turmeric` | Turmeric / மஞ்சள் | 1 | 0 (5 examples) | 6 (`temperature_c`, `rainfall_mm`, `soil_ph`, `soil_preference`, `risk_factors`, `documented_district_examples`) | No |
| `sugarcane` | Sugarcane / கரும்பு | 2 | 2 (`CO 86032`, `CO 419`) | 5 (`temperature_c`, `rainfall_mm`, `surface_or_crop_water_requirement_mm`, `risk_factors`, `documented_district_examples`) | No |
| `groundnut` | Groundnut / நிலக்கடலை | 3 | 0 (4 examples) | 4 (`temperature_c`, `rainfall_mm`, `surface_or_crop_water_requirement_mm`, `documented_district_examples`) | No |
| `rice` | Rice / Paddy / நெல் | 4 | 0 (4 examples) | 4 (`temperature_c`, `rainfall_mm`, `surface_or_crop_water_requirement_mm`, `documented_district_examples`) | No |
| `maize` | Maize / மக்காச்சோளம் | 3 | 2 (`CO 1`, `COH (M) 4`) | 4 (`temperature_c`, `rainfall_mm`, `surface_or_crop_water_requirement_mm`, `documented_district_examples`) | No |
| `sorghum` | Sorghum / சோளம் | 4 | 0 (3 examples) | 6 (`temperature_c`, `rainfall_mm`, `soil_preference`, `surface_or_crop_water_requirement_mm`, `documented_district_examples`, `fertilizer_dose_npk`) | No |
| `pearl_millet` | Pearl millet / கம்பு | 4 | 3 (`CO 7`, `CO (Cu) 9`, `ICMV 221`) | 5 (`temperature_c`, `rainfall_mm`, `soil_preference`, `surface_or_crop_water_requirement_mm`, `risk_factors`) | No |
| `finger_millet` | Finger millet / Ragi / கேழ்வரகு | 4 | 1 (`CO (Ra) 14`) | 5 (`temperature_c`, `rainfall_mm`, `soil_ph`, `surface_or_crop_water_requirement_mm`, `risk_factors`) | No |
| `little_millet` | Little millet / சாமை | 3 | 4 (`CO 3`, `CO (Samai) 4`, `Paiyur 1`, `Paiyur 2`) | 3 (`soil_preference`, `risk_factors`, `documented_district_examples`) | No |
| `foxtail_millet` | Foxtail millet / தினை | 4 | 2 (`CO 6`, `CO (Te) 7`) | 6 (`temperature_c`, `rainfall_mm`, `soil_preference`, `risk_factors`, `documented_district_examples`, `fertilizer_dose_npk`) | **Yes** |
| `kodo_millet` | Kodo millet / வரகு | 2 | 1 (`CO 3`) | 3 (`temperature_c`, `soil_preference`, `documented_district_examples`) | No |
| `barnyard_millet` | Barnyard millet / குதிரைவாலி | 2 | 1 (`CO 1`) | 3 (`temperature_c`, `risk_factors`, `documented_district_examples`) | No |

## Notes on Coverage
- **Horticulture & Hilly Crops:** Tomato, Onion, Potato, Garlic, Carrot, Chilli, Brinjal, Okra, Cassava, and `High Altitude & Hilly` (Nilgiris) crops are **not** in `v1.0.0`.
- **Distinct Millet Coverage:** All 7 millet species remain independent records with species-specific sowing windows, varieties, and durations.
