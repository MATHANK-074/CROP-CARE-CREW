# AI3.3 — Duplicate and Conflict Report

## 1. Overlapping / Supplemental Records (`18` detected)
- `18` of the `28` AI3.3 entries overlap existing entries in the `232`-record v3 index or existing livestock/irrigation records.
- All overlapping records are marked `supplementalEvidence: true` with `overlapsWithExistingIds` in `krishiguard_chatbot_knowledge_index_v4.json`.

## 2. Flagged Conflicts & Safety Guards (`3` recorded in `audit_overlap_and_conflicts.json`)
1. `AI3_3_CONFLICT_SENSOR_MOISTURE_THRESHOLD`: Relative IoT sensor moisture readings must not be treated as universal volumetric field-capacity thresholds across soil types.
2. `AI3_3_CONFLICT_PADDY_VS_DRYLAND_WATER`: Flooded paddy water budgeting (seepage/percolation) must not be conflated with dryland ETc formulas.
3. `AI3_3_CONFLICT_LIVESTOCK_PROTOTYPE_RATIONS`: Existing `cattle_feed_rules_v1` (`11` rules) and `tamil_nadu_cattle_feed_v1` (`30` feeds) are prototype references; never generate unvalidated exact animal rations or infer pregnancy from breeding dates alone.
