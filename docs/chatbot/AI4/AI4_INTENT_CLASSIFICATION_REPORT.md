# AI4 — Intent Classification Report

## 1. Held-Out Evaluation Results (`intent_heldout.jsonl`, `102` examples)
- **Overall Accuracy**: `29.41%` (`0.2941`)
- **Macro Precision**: `0.3272` | **Macro Recall**: `0.2941` | **Macro F1**: `0.2791`
- **Abstention Rate**: `2.94%` (`0.0294`)
- **High-Confidence Errors (`>= 0.6`)**: `1`
- **Per-Language Accuracy**:
  - English (`34`): `35.29%` (`12/34`)
  - Tamil (`34`): `26.47%` (`9/34`)
  - Tanglish (`34`): `26.47%` (`9/34`)

## 2. Gap Analysis vs. 85% Provisional Target
- Held-out accuracy is below the 85% target because:
  1. `intent_development.jsonl` has only **3** examples per intent (1 EN, 1 TA, 1 Tanglish across 34 intents).
  2. `Xenova/multilingual-e5-small` ONNX LFS files could not be downloaded on the current network (`BM25_ONLY_DEGRADED`), removing cross-lingual semantic similarity.
- Held-out examples were strictly not tuned on. Provisioning E5 ONNX and expanding `intent_development.jsonl` are recommended next steps.
