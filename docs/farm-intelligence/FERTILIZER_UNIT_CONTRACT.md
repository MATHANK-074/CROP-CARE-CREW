# Fertilizer units and provenance

SoilAdvisory labels and sends yieldTarget with targetYieldUnit q/ha. The decision response retains the submitted target and unit. The STCR engine accepts explicit q/ha or t/ha. One tonne equals ten metric quintals. Conversion happens only after an equation's unit is established. The TN farm route's targetYieldQHa is q/ha and never drives a dose.

Neither tomato entry has an independently established original unit. Both are blocked before conversion. No unlabelled yield, assumed target 50, soil series fallback or default manure zero is permitted. Product mass and cost are unavailable.

For a future approved equation the nested stcrResult carries the selected rule ID and version, source, crop, region, district, series, system, lab methods, organic source, normalized inputsUsed and inputUnits, formulaUsed, nutrientRequirement, outputUnit, verificationStatus, limitations and targetRange. T is normalized yield. SN, SP and SK measure available soil nutrients. ON, OP and OK measure manure nutrient contributions. See STCR_EQUATION_EVIDENCE_MATRIX.md for method constraints. No mg/kg conversion. Negative results require review.

The UI reads values and expressions from the same trace. N, P2O5 and K2O are nutrient requirements per hectare. Product quantities would require a separate approved formulation, area, units and reconciliation. No automatic product conversion or blanket integrated discount is authorized.
