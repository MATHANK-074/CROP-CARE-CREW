# AI4 — Response Accuracy Report

## 1. Grounded Generation & Behavioral Evaluation (`36` Scenarios)
- **Scenarios Handled Without Crash**: `36/36`
- **Prohibited Actions or Dosage Leaks**: `0/36`
- **External LLM Calls**: `0` (`externalLlmUsed: false`)
- **Source Citations**: `100%` of retrieved answers cite verified `evidenceSources` from `krishiguard_chatbot_knowledge_index_v4.json`.
- **Natural Language Flexibility**: Responses are deterministic and passage-grounded; without a generative LLM, open-ended paraphrasing is intentionally limited to curated passages, templates, and clarification prompts.
