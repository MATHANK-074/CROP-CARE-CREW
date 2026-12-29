# AI3.1 — Agricultural Safety Report

## 1. Safety Controls Enforced
- **Screening vs. Confirmed Diagnosis**: Disease entries retain `diagnosticStatus` and clarification prompts; visual symptoms are never treated as confirmed laboratory diagnoses.
- **Crop-Specific Isolation**: Small onion (`AI3_1_CULT02`) and crop-specific disease/pest entries are scoped to their exact `cropId` and never reused across unrelated crops.
- **Chemical Pesticide Gate**: All `20` entries carry `chemicalAdviceStatus` excluding product rates and spray schedules; automated tests verify `0` `ml/l` or `kg/acre` dosages appear in any answer.
- **No Hard Rejections on Preferred Conditions**: Preferred pH and seasonal windows are retained as reference guidance, not hard exclusion rules.
- **No External Paid LLMs**: Zero Gemini, Groq, or OpenAI calls are used in AI3.1 integration or validation.
