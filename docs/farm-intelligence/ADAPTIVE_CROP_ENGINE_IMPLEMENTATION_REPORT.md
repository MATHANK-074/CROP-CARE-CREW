# Adaptive Crop Intelligence Engine | D–J preview acceptance

**Decision — isolated preview only.** Local gates passed. Both switches default off. No deployment, production DB writes, agricultural activation or Phase K work. Six profiles, 19 sources, eight materialized rules, **zero enabled and zero production-approved**. The preview offers observations, not a cultivation schedule.

| Phase | Delivered | Boundary |
|---|---|---|
| D | Versioned identity, method, subtype, dates, stage history, corrections and confidence | No calendar estimates. Farmer input cannot grant expert status. Inactive crops cannot advance. |
| E | Deterministic base snapshot, category vocabulary, scoped manual task references, missing evidence, blocked reasons and bilingual observation requests | Only a stage observation when a compatible stage exists. No invented deadlines or prescriptions. |
| F | Allowlisted three-valued conditions, freshness and approval gates, protected tasks, recovery checks, explainable versioned proposals | No execution of proposals. Missing and stale evidence block decisions. Priority is medium for an unknown-stage observation with an explicit reason. |
| G | Registered coordinates through fetchWeatherData, current versus forecast, buildSoilContext, irrigation history, existing disease V2 routing and label metadata | Unbound sensors remain unknown. Forecast retrieval time does not establish observation freshness. No lab-to-moisture conversion. Untrusted predictions only prompt review. No LLM decision path. |
| H | Authenticated farm binding, append-only versions, request replay protection and controlled irrigation reconciliation | No live operations. An authorized owner selects a farm because Crop has no reliable FarmPlot reference. |
| I | Today's Tasks, Farm Tasks, monthly calendar observations and Crop Details with English/Tamil controls, stage correction, symptom notes, optional local photo assessment, complete/skip and refresh | Preview entries are separate from legacy tasks. Pending carryovers use Asia/Kolkata dates. Calendar observations are a month list, not synthetic calendar entries. |
| J | 87 passing local tests, preview build, scoped checks and isolated browser smoke | No live deployment, agronomic certification or end-to-end DB test. |

## Integration and storage

For a separately approved isolated environment, server ADAPTIVE_CROP_PREVIEW=true and client VITE_ADAPTIVE_CROP_PREVIEW=true must both be set. The authenticated /api/tasks/adaptive-preview router exposes GET /, GET /:crop and POST /:crop/events. The server checks owner, active farm, crop, version and embedded assessment identity. POST needs farmId, eventId, current version and event. Repeated identical requests are idempotent. Conflicts return 409. Registration fixes method, subtype and farm. A linked farm cannot be changed by a later event.

One new AdaptiveRevision collection holds immutable crop snapshots. Crop ID plus version forms the MongoDB _id, with a unique owner/crop/event index. Each insert commits the observation, plan, proposal and assessment together. Embedded assessment IDs derive from owner, farm, crop, business date and category. Completion changes the next snapshot only, without a watering Activity. This avoids exposing unapproved preview tasks to legacy schedulers or hardware. Existing Crop, FarmPlot, Activity, Task and SoilReport remain authoritative inputs. No migration or automatic historical edits.

The operator-only irrigationReconciliation service defaults to dry run. It requires the tracker link, legacy signature, owner and crop match, pending system origin and absence of irrigation history. Before any separately approved apply, independently verify complete history and farmer consent, retain a rollback snapshot and recheck the owner, exact task ID and updatedAt. No public apply route. No reconciliation was run on real data.

## Files

- New server/services/{cropLifecycle,cultivationPlanner,adaptivePlanning,adaptiveEvidence,adaptivePreview,irrigationReconciliation}.js, server/models/AdaptiveRevision.js, server/routes/adaptivePreview.js and server/test-adaptive.js.
- Updated server/routes/tasks.js and server/knowledge/cropTaskKnowledge/{schemas.js,shared/eventTypes.json} for the gated mount and event vocabulary.
- New app/src/components/tasks/AdaptivePreview.jsx and app/src/services/adaptivePreview.mjs. Updated app/src/utils/weatherUtils.js, app/src/components/home/HomeTodayTasks.jsx, crops/CropDetails.jsx and tasks/{Calendar,CropTaskSelector,TaskDashboard}.jsx under app/src/components. Preserved existing collaborator changes and default generation authority.

## Verification and remaining work

- node --test server/test-adaptive.js server/test-crop-knowledge.js server/test-irrigation-s2.js server/test-fertilizer-s1.js passed 66/66. node server/test-production-fertilizer-engine.js passed 21/21. The 17 new checks use isolated fixtures, including simulated competing inserts, routing, protection, lifecycle and frontend refresh. Knowledge validator, focused ESLint and scoped Git whitespace checks passed.
- Vite preview-enabled production build passed in a temporary directory with a large chunk warning. Headless Edge with mocked API responses verified details, completion, refresh and manual notes. No actual photo inference, external weather request, device or production session tested.
- Before rollout, verify unique indexes and retries across real workers on an isolated MongoDB, test authenticated dashboard flows and farm reassignment policy, review snapshot retention and query costs, and provide trusted expert identity and event producers. The vocabulary supports privileged events but the farmer API rejects them. Weather and soil refresh on preview events, without background subscriptions. Device ownership, calibration and freshness policy remain prerequisites for live telemetry. Verify packaging of shared weather and knowledge files on the server.
- Resolve stage transitions and missing crop-specific evidence, onion method conflicts, turmeric contexts, recovery clearance and model organ/accuracy limits. No approved schedule, automatic treatment, product conversion or pump operation. Keep S1 and S2 protections and independently review legacy generators before any switch of production authority.
