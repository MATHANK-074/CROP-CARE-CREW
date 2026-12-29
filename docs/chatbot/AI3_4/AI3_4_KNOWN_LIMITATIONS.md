# AI3.4 — Known Limitations

1. **Synthetic Intent & Draft Translations**: `intent_development.jsonl` (`102`) and `intent_heldout.jsonl` (`102`) are synthetic examples; Tamil and Tanglish translations are `DRAFT_UNREVIEWED`.
2. **Behavioral Cases `NOT_RUN`**: All `36` scenarios in `behavior_acceptance_cases.jsonl` are structurally validated only and remain `NOT_RUN` until AI4 runtime exists.
3. **Separate Livestock Sub-Endpoints**: `get_livestock_summary` maps to `/api/livestock`, whereas feed inventory (`/api/feed`) and breeding/reproduction (`/api/reproductive`) are separate routes requiring explicit sub-routing in AI4.
4. **No Retrieval Engine, Model Training, or UI Changes**: Deferred to AI4 pending approval.
