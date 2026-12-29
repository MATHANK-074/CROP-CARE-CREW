# KrishiGuard — Soil Health Knowledge Source Registry

**Rule Bundle Version:** `1.0.0`  
**Last Reviewed:** `2026-12-25`  
**Rule Review Policy:** `explicit_approval_required`

## 1. Verified Primary Sources

| Source ID | Organization / Portal | URL | Scope |
|---|---|---|---|
| `shc_da_fw_india` | Soil Health Card Scheme — Dept. of Agriculture & Farmers Welfare, Govt. of India | https://soilhealth.dac.gov.in/ | 12-parameter standard soil testing, sampling protocol, EC/S/B/Mn critical limits |
| `tnau_agritech_soil` | TNAU Agritech Portal — Soil Health & Nutrient Management | https://agritech.tnau.ac.in/agriculture/agri_soil_index.html | Tamil Nadu N/P/K/Zn/Fe/Cu limits, organic/biofertilizer & split nutrient guidance |
| `tn_mannvalam` | Tamil Mannvalam — Dept. of Agriculture, Govt. of Tamil Nadu | https://tnagriculture.in/ | Tamil Nadu village-level soil fertility reference & soil testing lab network |
| `icar_iiss_stcr` | ICAR-IISS AICRP on Soil Test Crop Response (STCR-IPNS) | https://iiss.icar.gov.in/ | Future STCR-IPNS equation interface (`automaticDosageGenerationEnabled: false`) |

## 2. Active vs. Pending-Review Rules

| Rule ID | Parameter | Unit | Status | Notes |
|---|---|---|---|---|
| `n_alkaline_permanganate_kg_ha` | N | kg/ha | `approved` | Low < 280, Medium 280–450, High > 450 |
| `p_olsen_bray_kg_ha` | P | kg/ha | `approved` | Low < 11, Medium 11–22, High > 22 |
| `k_neutral_nh4oac_kg_ha` | K | kg/ha | `approved` | Low < 118, Medium 118–280, High > 280 |
| `ec_salinity_ds_m` | EC | dS/m | `approved` | Normal < 1.0, Critical 1.0–2.0, High Saline > 2.0 |
| `s_available_ppm` | S | ppm | `approved` | Deficient < 10, Sufficient >= 10 |
| `zn_dtpa_ppm` | Zn | ppm | `approved` | Deficient < 1.2, Sufficient >= 1.2 |
| `b_hot_water_ppm` | B | ppm | `approved` | Deficient < 0.5, Sufficient >= 0.5 |
| `fe_dtpa_ppm` | Fe | ppm | `approved` | Deficient < 3.7 (non-calcareous general DTPA limit) |
| `mn_dtpa_ppm` | Mn | ppm | `approved` | Deficient < 2.0, Sufficient >= 2.0 |
| `cu_dtpa_ppm` | Cu | ppm | `approved` | Deficient < 1.2, Sufficient >= 1.2 |
| `oc_tnau_ambiguous` | OC | % | `pending_review` (disabled) | Source ambiguity: medium upper bound 7.5% conflicts with high > 0.75% |
| `ph_tnau_ambiguous` | pH | pH | `pending_review` (disabled) | Source gap: pH 8.5–8.9 unmapped in reference table |

