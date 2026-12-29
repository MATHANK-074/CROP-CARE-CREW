# AI4.1 — Model Comparison Report (5-Fold Development CV)

| Model | Accuracy | Macro Precision | Macro Recall | Macro F1 | CV Time |
|---|---:|---:|---:|---:|---:|
| Multinomial Naive Bayes (`mnb`) | 0.6805 (68.05%) | 0.6788 | 0.6798 | 0.6609 | 304.8 ms |
| Logistic Regression (`logreg`) | **0.7147 (71.47%)** | **0.7129** | **0.7146** | **0.7101** | 6,629.5 ms |
| Linear SVM (`svm`) | 0.7147 (71.47%) | 0.7068 | 0.7148 | 0.7027 | 9,455.0 ms |

- **Selected Model**: `logreg` (highest 5-fold CV Macro F1 at `0.7101`, faster CV than `svm`).
