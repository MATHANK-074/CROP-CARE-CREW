# E5 Hybrid Retrieval Comparison

Evaluated independently across three retrieval modes (`bm25`, `semantic`, `hybrid` RRF) without tuning on the test sets:

## 1. `ai7_1_final_retrieval_eval.jsonl` (45 untouched queries: 15 EN, 15 TA, 15 Tanglish)
| Mode | Recall@1 | Recall@3 | Recall@5 | MRR | Wrong-Crop | P50 (ms) | P95 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `bm25` | `91.11%` | `97.78%` | `100.00%` | `0.9500` | `0` | `0.75` | `1.59` |
| `semantic` (E5) | `95.56%` | `97.78%` | `97.78%` | `0.9667` | `0` | `7.68` | `9.89` |
| `hybrid` (BM25+E5 RRF) | **`95.56%`** | **`97.78%`** | **`100.00%`** | **`0.9711`** | **`0`** | `7.17` | `9.38` |

Per-language Recall@1 on `ai7_1_final_retrieval_eval.jsonl`:
- `bm25`: EN `100%`, TA `80.00%`, Tanglish `93.33%`
- `semantic`: EN `93.33%`, TA `93.33%`, Tanglish `100%`
- `hybrid`: EN `93.33%`, TA `93.33%`, Tanglish `100%`

## 2. `ai5_independent_retrieval_eval.jsonl` (24 queries)
- `bm25`: `R@1 = 91.67%`, `R@3 = 100%`, `R@5 = 100%`, `MRR = 0.9514` (`P50 = 0.77 ms`)
- `semantic`: `R@1 = 87.50%`, `R@3 = 91.67%`, `R@5 = 95.83%`, `MRR = 0.9063` (`P50 = 7.97 ms`)
- `hybrid`: `R@1 = 87.50%`, `R@3 = 95.83%`, `R@5 = 100%`, `MRR = 0.9271` (`P50 = 7.22 ms`)

## 3. `ai3_4/general_farming_qa.json` (72 FAQ queries in `evaluateAi4.js`)
- `bm25`: `R@1 = 98.61%`, `R@5 = 98.61%`, `MRR = 0.9861` (FAQ aliases are indexed directly in BM25)
- `hybrid`: `R@1 = 86.11%`, `R@5 = 90.28%`, `MRR = 0.8796`

## 4. Selection Conclusion
- `hybrid` improves Recall@1 on unseen Tamil/Tanglish natural phrasing (`ai7_1_45`: `91.11% -> 95.56%`, `MRR 0.9500 -> 0.9711`, `100% R@5`, `0` wrong-crop) while `bm25` remains faster (`<1 ms`) and uses `~387 MB` less RAM. Both modes are supported cleanly.
