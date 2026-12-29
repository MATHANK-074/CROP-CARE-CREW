# AI4.1 — Known Limitations

1. **Held-Out Intent Target Gap**: Custom Logistic Regression achieved `63.73%` accuracy (`0.6456` Macro F1) on the `102`-example held-out set, below the `85%` / `0.80` provisional targets (`25.49%` abstention rate under OvR sigmoid `< 0.12`, and `52.94%` on Tanglish).
2. **Synthetic Training & Draft Translations**: `1,111` development examples are synthetic and Tamil/Tanglish translations are unreviewed drafts.
3. **No Pretrained Semantic Embeddings Active**: `Xenova/multilingual-e5-small` ONNX download remains blocked on `us.aws.cdn.hf.co`, so retrieval operates in `BM25_ONLY_DEGRADED` mode (not transformer embeddings).
4. **Live Tool Execution Deferred to AI5**: Waiting for review before proceeding to AI5.
