# AI3.1 — Duplicate and Conflict Report

## 1. Overlapping / Supplemental Records (`18` detected)
- `18` of the `20` AI3.1 entries overlap existing crop/disease/pest entries in the `183`-record baseline (e.g., tomato Early Blight, onion Purple Blotch, potato Late Blight, turmeric Rhizome Rot, tomato Fruit Borer, tomato Whitefly, onion Thrips).
- All overlapping records are marked `supplementalEvidence: true` with `overlapsWithExistingIds` in `krishiguard_chatbot_knowledge_index_v2.json` rather than silently overwriting baseline records or being counted as net-new independent facts.

## 2. Flagged Conflicts & Scope Guards (`audit_overlap_and_conflicts.json`)
- **Potato Preferred pH (`AI3_1_CULT03`)**: TNAU hill reference cites `pH 4.8–5.4`, which differs from the broader optimal range in `krishiguard_crop_knowledge_v1.json`. Flagged as `EXPERT_REVIEW_REQUIRED` and not converted into a hard rejection rule.
- **Small Onion Calendar Scope (`AI3_1_CULT02`)**: Explicitly guarded (`SUBTYPE_SCOPE_GUARD`) so small onion (`aggregatum`) planting windows are never applied automatically to big onion (`bellary`).
