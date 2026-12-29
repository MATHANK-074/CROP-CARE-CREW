> Historical record superseded by [Hotfix S1](FERTILIZER_SAFETY_REMEDIATION_REPORT.md). No quantitative production plan is approved.

# STCR Equation Verification
- Exact chemical dosage requires `sourceType === 'LABORATORY_TEST'` with measured `n`, `p`, and `k`.
- `IOT_SENSOR` and `REGIONAL_REFERENCE` return `INSUFFICIENT_SOIL_DATA` for exact dosage.
- Negative nutrient requirements are clamped to `0`.
