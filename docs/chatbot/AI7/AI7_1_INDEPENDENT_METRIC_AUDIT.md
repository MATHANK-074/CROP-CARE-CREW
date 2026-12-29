# AI7.1 Independent Metric Audit

## 1. Macro F1 & Class Inclusion Audit (`evaluateAi7Benchmark.js`)
- **Finding**: `evaluateAi7Benchmark.js` filtered `f1List` using `perIntent[k]?.total > 0`. This excluded `ambiguous_reference` (which had `tp = 0, fp = 8, fn = 0, total = 0` in ground truth, i.e., `F1 = 0`), inflating Macro F1 from `0.9283` to `0.9640`.
- **Corrected Full Confusion Matrix (27 classes including `ambiguous_reference`)**:
  - Overall Intent Accuracy (`150` queries): **`92.67%`** (`139/150`)
  - Corrected Macro F1 (all 27 classes): **`0.9283`** (still above `>= 0.80` target)
  - `ambiguous_reference` F1: `0.0000` (because `unknown_or_out_of_scope` ground-truth abstentions predicted `ambiguous_reference`)

## 2. Dataset Independence & Leakage Audit
- Checked `ai7_independent_benchmark_150.jsonl` (`150` queries) against `ai3_4/intent_development.jsonl` (`102` queries) and `ai3_4/general_farming_qa.json` (`24` records).
- **FAQ Overlap**: `0` exact normalized overlaps.
- **Dev Set Overlap**: `10` exact normalized overlaps (`EN05`, `EN22`, `EN24`, `EN34`, `EN44`, `TA05`, `TA18`, `TA22`, `TG05`, `TG49`).
- **Non-Leaked Subset (`140` queries)**: Intent Accuracy = **`92.86%`** (`130/140`), Corrected Macro F1 = **`0.9280`**.
