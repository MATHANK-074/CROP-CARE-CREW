# Phase B.2 to C.0 change record

21 December 2026. Original research activities, triggers and identifiers retained. Version 0.2.0 standardizes cropId, evidenceStatus, expert review and explicit denial of both execution gates. Candidate source changes reflect narrower evidence. Missing generic recovery references remain empty. Original tomato and potato mapping named agromind_nfnet_f1 only. Original six research sources contained id, org, crop and SOURCE_VERIFIED alone. Draft manifest formerly counted 4/2/1 research records as physical and claimed VALIDATED_DISABLED.

## Prior metadata by candidate

~~~json
{
  "TOM-IRR-001": {
    "cropField": "crop",
    "sourceIds": [
      "TNAU-TOM-01"
    ],
    "verificationStatus": "SOURCE_VERIFIED",
    "approvalFieldPresent": false
  },
  "ONI-IRR-001": {
    "cropField": "crop",
    "sourceIds": [
      "TNAU-ONI-01"
    ],
    "verificationStatus": "SOURCE_VERIFIED",
    "approvalFieldPresent": false
  },
  "ONI-HAR-001": {
    "cropField": "crop",
    "sourceIds": [
      "TNAU-ONI-01"
    ],
    "verificationStatus": "SOURCE_VERIFIED",
    "approvalFieldPresent": false
  },
  "CAR-NUT-001": {
    "cropField": "crop",
    "sourceIds": [
      "TNAU-CAR-01"
    ],
    "verificationStatus": "SOURCE_VERIFIED",
    "approvalFieldPresent": false
  },
  "TOM-ADP-001": {
    "cropField": "crop",
    "sourceIds": [
      "TNAU-TOM-01"
    ],
    "verificationStatus": "SOURCE_VERIFIED",
    "approvalFieldPresent": false
  },
  "TUR-ADP-001": {
    "cropField": "crop",
    "sourceIds": [
      "TNAU-TUR-01"
    ],
    "verificationStatus": "SOURCE_VERIFIED",
    "approvalFieldPresent": false
  },
  "REC-GEN-001": {
    "cropField": "cropId",
    "sourceIds": [],
    "verificationStatus": null,
    "approvalFieldPresent": true
  },
  "CONF-IRR-001": {
    "cropField": "cropId",
    "sourceIds": [
      "TNAU-ONI-01"
    ],
    "verificationStatus": null,
    "approvalFieldPresent": true
  }
}
~~~

## Files and reasons

- docs/farm-intelligence/crop-research/source_registry.json - record evidence and unresolved access
- docs/farm-intelligence/crop-research/cultivation_rule_candidates.json - normalize approval and scope metadata
- docs/farm-intelligence/crop-research/adaptive_rule_candidates.json - normalize approval and scope metadata
- docs/farm-intelligence/crop-research/recovery_rule_candidates.json - normalize approval and scope metadata
- docs/farm-intelligence/crop-research/task_conflict_candidates.json - normalize approval and scope metadata
- docs/farm-intelligence/crop-research/model_disease_mapping.json - preserve exact enabled labels and routes
- server/knowledge/cropTaskKnowledge/manifest.json - separate physical counts from research
- server/knowledge/cropTaskKnowledge/sourceRegistry.json - restrict draft pointers to scoped evidence
- AGENTS.md - record project guardrails
- docs/farm-intelligence/IMPLEMENTATION_ROADMAP.md - identify approved sequence and retain history
- docs/farm-intelligence/CORRECTED_CROP_COVERAGE_MATRIX.md - Evidence coverage on 21 December 2026
- docs/farm-intelligence/FERTILIZER_SAFETY_AUDIT.md - Urgent fertilizer safety findings
- docs/farm-intelligence/KNOWLEDGE_OWNERSHIP_MAP.md - Agricultural knowledge ownership
- docs/farm-intelligence/MODEL_MAPPING_CORRECTION_REPORT.md - Disease model evidence correction
- docs/farm-intelligence/PHASE_C1_READINESS_REPORT.md - C.1 readiness decision
- docs/farm-intelligence/AGRICULTURAL_SOURCE_TRACEABILITY.md - Agricultural evidence ledger
- docs/farm-intelligence/PHASE_C0_REMEDIATION_REPORT.md - Phase C.0 handoff — 21 December 2026
- docs/farm-intelligence/CROP_TASK_ENGINE_AUDIT.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/CROP_COVERAGE_MATRIX.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/SOURCE_REGISTRY.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/SOURCE_VERIFICATION_REPORT.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/AGRICULTURAL_KNOWLEDGE_GAPS.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/RESEARCH_METHODOLOGY.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/TASK_CONFLICT_RESEARCH.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/IRRIGATION_RESEARCH.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/NUTRIENT_MANAGEMENT_RESEARCH.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/RECOVERY_MANAGEMENT_RESEARCH.md - flag historical assumptions and link corrections
- docs/farm-intelligence/crop-research/CONFLICTING_EVIDENCE_REPORT.md - flag historical assumptions and link corrections
- docs/farm-intelligence/RESEARCH_BASELINE_CHANGELOG.md - preserve correction history
