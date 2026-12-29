# Adaptive Crop Engine approved roadmap

This sequence supersedes earlier phase assignments in CROP_TASK_ENGINE_AUDIT.md. Preserve the audits as historical findings. Each phase requires explicit approval.

| Phase | Scope |
|---|---|
| A | Repository audit |
| B | Agricultural research |
| C.0 | Evidence remediation and knowledge consolidation |
| C.1 | Formal knowledge schemas |
| C.2 | Versioned JSON knowledge-base construction in server/knowledge/cropTaskKnowledge/ |
| C.3 | Independent validation |
| C.4 | Acceptance review |
| D | Crop lifecycle engine with farmer-confirmed stages |
| E | Base cultivation planner |
| F | Adaptive planning and event-driven revisions |
| G | Existing module integration including diagnostics, weather, soil and optional sensors |
| H | MongoDB and APIs with idempotent writes and Asia/Kolkata scheduling |
| I | Task UI integration across Today, Farm Tasks and Calendar |
| J | Testing and agricultural validation |
| Future K | Offline execution and sync, deferred |

## Superseded historical outline

# Adaptive Crop Engine — Implementation Roadmap

- **Phase A (Complete):** Existing architecture audit & documentation.
- **Phase B:** Authoritative agricultural research (TNAU / ICAR / IMD) for all 6 crops.
- **Phase C:** Versioned JSON knowledge base (`cropTaskKnowledge/`) with schema validation.
- **Phase D:** Crop lifecycle engine (estimated + farmer-confirmed stages).
- **Phase E:** Base cultivation planner.
- **Phase F:** Adaptive planning & event-driven revision engine.
- **Phase G:** Plant Diagnostic, Weather, Soil & optional IoT integration.
- **Phase H:** MongoDB persistence, idempotent upserts, `Asia/Kolkata` scheduling.
- **Phase I:** Today's Tasks, Farm Tasks & Farm Calendar unification.
- **Phase J:** Automated test suite across all 6 crops & edge cases.
- **Future Phase K:** Offline-first execution & sync.
