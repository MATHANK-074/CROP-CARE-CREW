# KrishiGuard | Hotfix S2 and Phase C acceptance

21 December 2026 · Online first · MongoDB remains authoritative

**Decision.** S2 and C.1–C.4 passed local software checks. The knowledge is suitable for review. No crop is cleared for automatic stage progression, scheduling, diagnosis or treatment. Phase D has not started. After separate approval, its safe scope would be manual stage confirmation and explicit unknown states only.

## S2 irrigation safety

The daily generator now offers a medium-priority bilingual soil assessment for growing crops with insufficient evidence, subject to existing task limits. Completing it records soil maintenance, never watering. Typed activity history and crop irrigation events distinguish UNKNOWN, INVALID, RECORDED and TODAY. A valid same-day record suppresses the assessment. A date, temperature or missing sensor value never establishes dry soil. There is no pump action, moisture threshold or crop watering interval.

The secondary recommendation generator no longer schedules seedling, fruiting or forecast irrigation. Its heat message no longer suggests watering. The AI prompt and text filter discourage competing suggestions. A text filter cannot prove the safety of arbitrary generated language. The daily assessment is deterministic.

Asia/Kolkata day boundaries are shared by the tracker, daily generation, completion accounting and today/upcoming queries. The existing MongoDB tracker index remains. Concurrent requests coalesce per owner and business day in one process. Stored tracker reads filter by owner. Multiple independent workers racing before tracker insertion remain a deployment risk. No cross-worker transaction was added.

**Historical reconciliation, proposed only.** On rollout, review legacy midnight boundaries and first-day tracker overlap. Produce a read-only owner/crop/date list of pending system-generated legacy watering tasks with the old urgent title and fallback text. A five-day value alone cannot prove missing history. Check actual records and farmer edits. Exclude manual, completed, skipped and ambiguous tasks. Obtain owner confirmation and separate authorization before any conditional replacement, preserve original IDs and audit snapshots, and provide rollback. Existing pending entries may remain visible. No historical records were changed.

## C.1–C.3 knowledge

Draft-07 schemas cover profiles, source evidence, lifecycle entries, disease/pest conditions, environmental observations, model labels, approval metadata and a shared discriminated rule shape for cultivation, adaptive, recovery and conflict proposals. Separate event, field, operator and action lists constrain declarations. The validator uses existing Ajv from the workspace (currently app/node_modules). No package was installed. Run from a checkout with those dependencies and the local model metadata available.

| Physical inventory | Count |
|---|---:|
| Research sources | 19 |
| Passage verified / conditional / unverified | 15 / 3 / 1 |
| Profiles / lifecycle entries / disease and pest entries | 6 / 16 / 9 |
| Research candidates | 8 |
| Materialized review rules | 8 |
| Cultivation / adaptive / recovery / conflict | 4 / 2 / 1 / 1 |
| Expert approved / production approved / enabled | 0 / 0 / 0 |

The materialized records correspond one-to-one to candidates. Original triggers are research metadata only. Actions are confined to requests for observation or expert review. No chemical quantities, automated resumption or cancellation were authorized. Null evidence age means no freshness policy is established. Unknown, stale and invalid evidence blocks use. Base cultivation and adaptive changes remain distinct. No evaluator or persistence was connected.

The 17 original citations were retained. Newly opened TNAU guides for [potato](https://agritech.tnau.ac.in/horticulture/horti_vegetables_potato.html) and [carrot](https://agritech.tnau.ac.in/horticulture/horti_vegetables_carrot.html) support limited planting, cultivation and pest context. Historical treatment instructions were excluded. The canonical research source registry holds passage details. The knowledge source index points to those records. Existing variety lists remain partial, including a carrot spelling discrepancy.

## C.4 crop readiness

P = partial, G = evidence gap, U = unverified proposal. Stage counts include operations and observations, not validated transitions. All recovery coverage is a single shared unverified inspection proposal.

| Crop | Identity | Lifecycle | Cultivation | Disease/pest | Adaptive | Recovery | Traceability and limiting context |
|---|---|---|---|---|---|---|---|
| Turmeric | P | P (2) | P | P | P | U | BSR 3 May–June and traditional organic October–November separated. No general season or duration. |
| Tomato | P | P (3) | P | P | U | U | Hybrid references scoped. Original soil guide inaccessible. Cracking trigger unresolved. |
| Potato | P | P (2) | P | P | G | U | Seed tubers and sorting observations. Maturity criteria missing. |
| Carrot | P | P (2) | P | P | G | U | Sowing and thinning. Nutrient timing cannot prove a growth stage. |
| Garlic | P | P (2) | P | G | G | U | Cloves and drying tops. No complete stage sequence. |
| Onion | P | P (5) | P | G | P | U | Small and Bellary contexts separated. Conventional and mixed fertigation windows unresolved across methods. |

All crops accept manual observations and expert confirmation as distinct channels. The validator compares the existing research mapping with local model metadata and 29 exact enabled class rows. Tomato prefers M05 over M04. Potato uses coverage fallback M03, M04, M05. Four other crops remain unsupported, including turmeric. Predictions never confirm disease. No M10 activation.

## Verification and change scope

| Local command | Result |
|---|---|
| node --test server/test-irrigation-s2.js | 6 passed |
| node --test server/test-crop-knowledge.js | 31 passed including negative fixtures |
| node --test server/test-fertilizer-s1.js | 12 passed |
| node server/test-production-fertilizer-engine.js | 21 passed |
| node server/knowledge/cropTaskKnowledge/validateKnowledgeBase.js | Physical counts and structural checks passed |

70 checks passed. No live database, browser, hardware, multi-worker or field validation. All five STCR production pathways remain blocked. Existing legacy non-irrigation task templates are outside this approval. Offline infrastructure, farmer records and completed tasks were untouched.

- S2 changed server/services/dailyGeneration.js, server/utils/taskRecommendationGenerator.js, server/models/Task.js and server/routes/tasks.js. Added server/utils/irrigationSafety.js and server/test-irrigation-s2.js.
- Knowledge changes under server/knowledge/cropTaskKnowledge/ cover schemas.js, rules.json, validateKnowledgeBase.js, manifest.json, sourceRegistry.json, shared/eventTypes.json and crops/{turmeric,tomato,potato,carrot,garlic,onion}/cropProfile.json.
- Added server/test-crop-knowledge.js, extended docs/farm-intelligence/crop-research/source_registry.json and created this report. No Git staging or commit.
