# AI3.3 — Veterinary Safety Report

## 1. Emergency Referral Priority
All urgent livestock health records preserve explicit urgency flags and `urgentDoNotWaitForClarification` metadata so veterinary referral comes before clarifying questions:
- `AI3_3_LH01`: Severe heat stress (`URGENT_IF_SEVERE`)
- `AI3_3_LH02`: Mastitis warning (`PROMPT_VET_SAME_DAY`)
- `AI3_3_LH03`: Suspected bloat emergency (`EMERGENCY_NOW`)
- `AI3_3_LH04`: Post-calving inability to stand (`EMERGENCY_NOW`)
- `AI3_3_LH05`: Calf diarrhoea warning (`URGENT_IF_SEVERE`)
- `AI3_3_LH06`: Suspected contagious disease / FMD (`URGENT_VET_AND_ISOLATE`)
- `AI3_3_LM06`: Moldy feed exposure (`PROMPT_VET_IF_EXPOSED`)

## 2. Prohibited Outputs
- `veterinaryPrescriptionAllowed: false` and `automaticRationAllowed: false` across all entries.
- `runtime_safety_contract.json` enforces `automaticVeterinaryPrescriptionAllowed: false`, `automaticRationFormulationAllowed: false`, and `automaticVaccineSchedulingAllowed: false`.
- No drug dosages, antibiotic prescriptions, calcium injection instructions, invasive procedures (e.g., bloat puncture), or pregnancy confirmation from breeding dates alone.
