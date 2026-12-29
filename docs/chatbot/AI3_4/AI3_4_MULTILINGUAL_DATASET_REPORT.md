# AI3.4 — Multilingual Dataset Report

## 1. Counts & Disjointness
- **Development Set (`intent_development.jsonl`)**: `102` examples (`split: "development"`)
- **Held-Out Set (`intent_heldout.jsonl`)**: `102` examples (`split: "heldout"`, `doNotTrain: true`)
- **Normalized Utterance Overlap**: `0` (`devHeldoutOverlapCount: 0`)
- **Glossary (`tamil_tanglish_glossary.json`)**: `81` terms covering crops, crop subtypes (`chinna vengayam` vs `periya vengayam`), soil, nutrients, fertilizers, symptoms, pests, livestock, weather, market, and app terms, with ambiguity notes preserved.
- **FAQ Aliases (`general_farming_qa.json`)**: `24` aliases × 3 languages = `72` pairs; all `24` `targetRecordId` links resolve cleanly in the `260`-record `v4` index (`0` invalid targets).

## 2. Translation Status
- All Tamil Unicode and Tanglish entries are marked `DRAFT_UNREVIEWED` until independently reviewed by a Tamil agricultural linguist.
