# AI4 — Known Limitations

1. **E5 ONNX LFS Provisioning Blocked on Current Network**: `us.aws.cdn.hf.co` failed DNS resolution (`ENOTFOUND`), so semantic embeddings are unavailable and the engine runs in explicit `BM25_ONLY_DEGRADED` mode.
2. **Provisional Held-Out Targets Not Yet Met in Degraded Mode**: Held-out intent accuracy is `29.41%` (target `85%`) and retrieval Recall@5 is `73.61%` (target `90%`) due to `BM25_ONLY_DEGRADED` mode and only `3` development examples per intent.
3. **Deterministic Passage Generation**: Without a generative LLM, open-ended conversational paraphrasing is intentionally limited to curated passages and templates.
4. **Live Tool Execution Deferred to AI5**: Dynamic queries return structured `routingDecision` metadata (`executeTool: false`).
