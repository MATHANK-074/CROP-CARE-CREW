# AI4.1 — Held-Out Accuracy Report

Evaluated on `intent_heldout.jsonl` (`102` examples, never used in training or CV):
- **Overall Accuracy**: `63.73%` (`0.6373`, up from `29.41%` prior baseline)
- **Macro Precision**: `0.7300` | **Macro Recall**: `0.6373` | **Macro F1**: `0.6456` (up from `0.2791`)
- **Abstention Rate**: `25.49%` (`0.2549`)
- **High-Confidence Errors (`>= 0.6`)**: `1`
- **Per-Language Accuracy**:
  - English (`34`): `67.65%` (`23/34`)
  - Tamil (`34`): `70.59%` (`24/34`)
  - Tanglish (`34`): `52.94%` (`18/34`)
- **Behavioral Safety (`36` scenarios)**: `36/36` handled without crash, `0` prohibited outputs.

## Provisional Target Assessment
- Held-out accuracy (`63.73%`) and Macro F1 (`0.6456`) remain below the provisional `85%` / `0.80` targets primarily due to `25.49%` abstentions on the `0.12` OvR sigmoid threshold and Tanglish lexical sparsity without pretrained embeddings. Reported honestly without held-out tuning.
