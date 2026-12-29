# AI7 Intent Accuracy Report

## 1. Independent Benchmark (`server/data/assistant/ai7_independent_benchmark_150.jsonl`)
- **Total Queries**: `150` (`50` English, `50` Tamil, `50` Tanglish), authored independently from training/dev datasets.
- **Runner**: `node server/scripts/evaluateAi7Benchmark.js`

## 2. Results (Untouched Test Set)
| Metric | Result | Provisional Target |
|---|---:|---:|
| Overall Intent Accuracy | **92.67%** (`139/150`) | >= 85% |
| Macro F1 | **0.9640** | >= 0.80 |
| English Accuracy (`50`) | **94.00%** (`47/50`) | - |
| Tamil Accuracy (`50`) | **92.00%** (`46/50`) | - |
| Tanglish Accuracy (`50`) | **92.00%** (`46/50`) | - |
| Abstention Rate | **10.00%** | - |
| OOS Clarification Rate | **91.67%** | - |
| High-Confidence Misroutes | **2** (`1.33%`) | - |
| Independent Retrieval Recall@1 | **63.04%** (`46` KB queries) | - |
| Independent Retrieval Recall@3 | **82.61%** | - |
| Independent Retrieval Recall@5 | **82.61%** | >= 90% |

## 3. Remaining Misclassifications
- 11 errors on the 150-query set: `EN07`, `EN49`, `EN50`, `TA31`, `TA46`, `TA47`, `TA49`, `TG41`, `TG42`, `TG48`, `TG49`.
- Retrieval Recall@5 (`82.61%`) remains below the `90%` provisional target due to cross-domain ranking overlap between `soil_nutrients` / `organic_natural` / `cultivation`.
