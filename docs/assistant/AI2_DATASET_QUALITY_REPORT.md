# AI2 — Dataset Quality Report

## 1. Validation Script & Command
- Script: `server/scripts/validateAssistantDataset.js`
- Command: `node scripts/validateAssistantDataset.js`
- Exit Code: `0` (`VALIDATE_EXIT=0`)

## 2. Observed Validation Metrics
- `indexTotalRecords`: `183`
- `splits.train`: `441`
- `splits.validation`: `53`
- `splits.eval_heldout`: `56`
- `splits.total`: `550`
- `duplicateQuestionsCount`: `0`
- `piiViolationsCount`: `0`
- `missingEvidenceCount`: `0`
- `unverifiedDosageClaimsCount`: `0`
- `crossSplitGroupLeakageCount`: `0`
