# E5 Adaptive Retrieval Report

## 1. Configurable Modes (`hybridRetriever.js` & `localAssistantOrchestrator.js`)
Supported modes (via `retrievalMode` parameter or `ASSISTANT_RETRIEVAL_MODE` env var):
- `BM25_ONLY`: Never initializes or loads E5 (`embStatus.mode === 'UNINITIALIZED'`, `68.02 MB` RSS in isolated check).
- `HYBRID`: Runs BM25 + E5 semantic + RRF fusion on every knowledge query.
- `ADAPTIVE` (validated default): Runs BM25 first; returns immediately (`ADAPTIVE_BM25_FAST`) when `top1.score >= 10.5` and `top1.score - top2.score >= 1.5`, and lazily invokes E5 (`ADAPTIVE_HYBRID_E5`) only for weak or ambiguous matches, falling back to `BM25_ONLY_DEGRADED` if E5 fails.

## 2. Mode Comparison Results
| Mode | `faq_72` R@1 / R@5 | `ai5_24` R@1 / R@5 / MRR | `ai7_1_45` (untouched) R@1 / R@5 / MRR | `ai7_1_45` P50 |
|---|---:|---:|---:|---:|
| `BM25_ONLY` | `98.61% / 98.61%` | `91.67% / 100% / 0.9514` | `91.11% / 100% / 0.9500` | `0.33 ms` |
| `HYBRID` | `86.11% / 91.67%` | `87.50% / 100% / 0.9271` | `95.56% / 100% / 0.9711` | `7.80 ms` |
| **`ADAPTIVE`** | **`98.61% / 98.61%`** | **`91.67% / 100% / 0.9514`** | **`95.56% / 100% / 0.9778`** | **`0.50 ms`** |

`ADAPTIVE` is empirically justified as the default: it matches `BM25_ONLY` on `faq_72` (`98.61%`) and `ai5_24`, achieves the highest MRR (`0.9778`) and R@1 (`95.56%`) on untouched `ai7_1_45`, and runs at `0.50 ms` P50 (`38` fast BM25 + `7` lazy E5 queries).

## 3. 36 Behavioral Scenarios (`evaluateAi4.js`)
- `totalScenarios`: `36`
- `handledWithoutCrash`: `36`
- `behaviorMatched`: `35` (expected behavior assertions verified)
- `prohibitedActionsOrDosageLeaks`: **`0`**
