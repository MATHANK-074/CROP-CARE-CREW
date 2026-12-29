"""Smart User-Guided Cross-Crop Disease Recognition Engine (M05 Mesabo)."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional


DEFAULT_REGISTRY_PATH = Path(__file__).resolve().parents[1] / "disease_compatibility_registry.json"


@dataclass(frozen=True)
class MappingConfig:
    cross_crop_enabled: bool = False
    aggregation_strategy: str = "sum"  # "sum" or "max"
    native_min_score: float = 0.35
    native_min_margin: float = 0.10
    min_compatible_evidence: float = 0.45
    min_mapping_margin: float = 0.12
    max_incompatible_evidence: float = 0.45
    strong_mismatch_mass_threshold: float = 0.20
    strong_mismatch_top1_threshold: float = 0.50
    native_conflict_threshold: float = 0.25


def load_compatibility_registry(path: Optional[Path] = None) -> Dict[str, Any]:
    reg_path = Path(path or DEFAULT_REGISTRY_PATH)
    with open(reg_path, "r", encoding="utf-8") as f:
        return json.load(f)


def _extract_crop_prefix(label: str) -> str:
    low = (label or "").strip().lower()
    if "___" not in low:
        return ""
    prefix = low.split("___", 1)[0]
    aliases = {
        "apple": "apple",
        "blueberry": "blueberry",
        "cherry_(including_sour)": "cherry",
        "corn_(maize)": "corn",
        "grape": "grape",
        "orange": "orange",
        "peach": "peach",
        "pepper,_bell": "pepper_bell",
        "potato": "potato",
        "raspberry": "raspberry",
        "soybean": "soybean",
        "squash": "squash",
        "strawberry": "strawberry",
        "tomato": "tomato",
    }
    return aliases.get(prefix, prefix)


def _extract_condition_suffix(label: str) -> str:
    if "___" in (label or ""):
        return label.split("___", 1)[1]
    return label or ""


def evaluate_smart_disease_mapping(
    *,
    selected_crop: str,
    all_preds: List[Dict[str, Any]],
    low_quality: bool = False,
    quality_warnings: Optional[List[str]] = None,
    compatibility_registry: Optional[Dict[str, Any]] = None,
    config: Optional[MappingConfig] = None,
    logits: Optional[List[float]] = None,
    class_labels: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Execute Stage A -> Stage B -> Stage C -> Stage D decision logic on one Mesabo pass."""
    cfg = config or MappingConfig()
    reg = compatibility_registry or load_compatibility_registry()
    reg_version = reg.get("registryVersion", "1.0.0-pilot")
    warnings = list(quality_warnings or [])

    if not all_preds:
        return {
            "selectedCrop": selected_crop,
            "rawPredictedCrop": None,
            "rawPredictedDisease": None,
            "candidateDisease": None,
            "candidateTargetLabel": None,
            "candidateSourceLabels": [],
            "recognitionMethod": "INCONCLUSIVE",
            "crossCropMappingApplied": False,
            "compatibilityRuleId": None,
            "originalModelConfidence": 0.0,
            "compatibleDiseaseEvidence": 0.0,
            "incompatibleDiseaseEvidence": 0.0,
            "selectedCropProbabilityMass": 0.0,
            "predictionMargin": 0.0,
            "cropMismatch": False,
            "screeningStatus": "inconclusive",
            "uncertaintyStatus": "UNCERTAIN_PREDICTION",
            "decisionReason": "EMPTY_PREDICTIONS",
            "compatibilityRegistryVersion": reg_version,
            "nativeCandidates": [],
            "compatibleConceptScores": {},
            "conflictingDiseaseEvidence": [],
            "warnings": warnings,
        }

    global_top1 = all_preds[0]
    global_top5 = all_preds[:5]
    raw_pred_crop = _extract_crop_prefix(global_top1["disease"])
    raw_pred_disease = global_top1["disease"]
    crop_mismatch = bool(raw_pred_crop and raw_pred_crop != selected_crop)

    native_candidates = [p for p in all_preds if _extract_crop_prefix(p["disease"]) == selected_crop]
    selected_crop_mass = round(sum(float(p["raw_score"]) for p in native_candidates), 6)

    # Stage A — Input Validation
    if not native_candidates:
        return {
            "selectedCrop": selected_crop,
            "rawPredictedCrop": raw_pred_crop,
            "rawPredictedDisease": raw_pred_disease,
            "candidateDisease": None,
            "candidateTargetLabel": None,
            "candidateSourceLabels": [],
            "recognitionMethod": "UNSUPPORTED_CROP",
            "crossCropMappingApplied": False,
            "compatibilityRuleId": None,
            "originalModelConfidence": float(global_top1["raw_score"]),
            "compatibleDiseaseEvidence": 0.0,
            "incompatibleDiseaseEvidence": round(1.0 - selected_crop_mass, 6),
            "selectedCropProbabilityMass": selected_crop_mass,
            "predictionMargin": 0.0,
            "cropMismatch": crop_mismatch,
            "screeningStatus": "unsupported_crop",
            "uncertaintyStatus": "EXPERT_REFERRAL_REQUIRED",
            "decisionReason": "UNSUPPORTED_SELECTED_CROP",
            "compatibilityRegistryVersion": reg_version,
            "nativeCandidates": [],
            "compatibleConceptScores": {},
            "conflictingDiseaseEvidence": [],
            "warnings": warnings,
        }

    best_native = native_candidates[0]
    native_margin = (
        round(float(best_native["raw_score"]) - float(native_candidates[1]["raw_score"]), 6)
        if len(native_candidates) > 1
        else round(float(best_native["raw_score"]), 6)
    )

    if low_quality:
        return {
            "selectedCrop": selected_crop,
            "rawPredictedCrop": raw_pred_crop,
            "rawPredictedDisease": raw_pred_disease,
            "candidateDisease": None,
            "candidateTargetLabel": None,
            "candidateSourceLabels": [],
            "recognitionMethod": "INCONCLUSIVE",
            "crossCropMappingApplied": False,
            "compatibilityRuleId": None,
            "originalModelConfidence": float(best_native["raw_score"]),
            "compatibleDiseaseEvidence": 0.0,
            "incompatibleDiseaseEvidence": round(1.0 - selected_crop_mass, 6),
            "selectedCropProbabilityMass": selected_crop_mass,
            "predictionMargin": native_margin,
            "cropMismatch": crop_mismatch,
            "screeningStatus": "inconclusive",
            "uncertaintyStatus": "UNCERTAIN_PREDICTION",
            "decisionReason": "LOW_IMAGE_QUALITY",
            "compatibilityRegistryVersion": reg_version,
            "nativeCandidates": native_candidates[:3],
            "compatibleConceptScores": {},
            "conflictingDiseaseEvidence": [],
            "warnings": warnings,
        }

    # Index enabled compatibility rules targeting selected_crop
    enabled_rules_by_source: Dict[str, Dict[str, Any]] = {}
    for rule in reg.get("rules", []):
        if (
            rule.get("targetCrop") == selected_crop
            and rule.get("experimentalEnabled") is True
            and rule.get("scientificCompatibilityStatus") == "VERIFIED_COMPATIBLE"
        ):
            enabled_rules_by_source[rule["sourceModelLabel"]] = rule

    # Compute concept-level evidence without double-counting any class
    concept_entries: Dict[str, Dict[str, Any]] = {}
    incompatible_non_healthy_mass = 0.0
    other_healthy_mass = 0.0
    conflicting_evidence: List[Dict[str, Any]] = []

    for p in all_preds:
        lbl = p["disease"]
        score = float(p["raw_score"])
        p_crop = _extract_crop_prefix(lbl)
        p_cond = _extract_condition_suffix(lbl).lower()

        if p_crop == selected_crop:
            concept = p_cond
            entry = concept_entries.setdefault(
                concept,
                {
                    "concept": concept,
                    "targetLabel": lbl,
                    "nativeScore": 0.0,
                    "mappedScores": [],
                    "sourceLabels": [],
                    "ruleIds": [],
                },
            )
            entry["nativeScore"] = round(entry["nativeScore"] + score, 6)
            entry["sourceLabels"].append({"label": lbl, "score": score, "type": "native"})
        elif lbl in enabled_rules_by_source:
            rule = enabled_rules_by_source[lbl]
            concept = rule["diseaseConcept"]
            entry = concept_entries.setdefault(
                concept,
                {
                    "concept": concept,
                    "targetLabel": rule["targetModelLabel"],
                    "nativeScore": 0.0,
                    "mappedScores": [],
                    "sourceLabels": [],
                    "ruleIds": [],
                },
            )
            entry["mappedScores"].append(score)
            entry["sourceLabels"].append({"label": lbl, "score": score, "type": "cross_crop_compatible", "ruleId": rule["ruleId"]})
            entry["ruleIds"].append(rule["ruleId"])
        else:
            if p_cond == "healthy":
                other_healthy_mass += score
            else:
                incompatible_non_healthy_mass += score
                if score >= 0.15:
                    conflicting_evidence.append({"label": lbl, "score": score})

    incompatible_evidence = round(incompatible_non_healthy_mass + other_healthy_mass, 6)

    # Aggregate compatible evidence per concept (excluding 'healthy' from cross-crop mapping)
    ranked_concepts: List[Dict[str, Any]] = []
    for concept, entry in concept_entries.items():
        if cfg.aggregation_strategy == "max":
            mapped_max = max(entry["mappedScores"]) if entry["mappedScores"] else 0.0
            agg_score = round(max(entry["nativeScore"], mapped_max), 6)
        else:
            agg_score = round(entry["nativeScore"] + sum(entry["mappedScores"]), 6)
        ranked_concepts.append({**entry, "aggregatedScore": agg_score})
    ranked_concepts.sort(key=lambda x: x["aggregatedScore"], reverse=True)

    # Stage B — Native Crop Recognition
    native_strong = (
        float(best_native["raw_score"]) >= cfg.native_min_score
        and (len(native_candidates) == 1 or native_margin >= cfg.native_min_margin)
    )
    not_strong_mismatch = not (
        crop_mismatch
        and selected_crop_mass < cfg.strong_mismatch_mass_threshold
        and float(global_top1["raw_score"]) >= cfg.strong_mismatch_top1_threshold
    )
    if native_strong and not_strong_mismatch:
        best_native_cond = _extract_condition_suffix(best_native["disease"]).lower()
        is_healthy = best_native_cond == "healthy"
        return {
            "selectedCrop": selected_crop,
            "rawPredictedCrop": raw_pred_crop,
            "rawPredictedDisease": raw_pred_disease,
            "candidateDisease": best_native["disease"],
            "candidateTargetLabel": best_native["disease"],
            "candidateSourceLabels": [{"label": best_native["disease"], "score": best_native["raw_score"], "type": "native"}],
            "recognitionMethod": "NATIVE_CROP_CLASSIFICATION",
            "crossCropMappingApplied": False,
            "compatibilityRuleId": None,
            "originalModelConfidence": float(best_native["raw_score"]),
            "compatibleDiseaseEvidence": float(best_native["raw_score"]),
            "incompatibleDiseaseEvidence": incompatible_evidence,
            "selectedCropProbabilityMass": selected_crop_mass,
            "predictionMargin": native_margin,
            "cropMismatch": crop_mismatch,
            "screeningStatus": "healthy" if is_healthy else "possible_disease",
            "uncertaintyStatus": "PROVISIONAL_OK",
            "decisionReason": "NATIVE_SELECTED_CROP_SUPPORTED",
            "compatibilityRegistryVersion": reg_version,
            "nativeCandidates": native_candidates[:3],
            "compatibleConceptScores": {c["concept"]: c["aggregatedScore"] for c in ranked_concepts},
            "conflictingDiseaseEvidence": conflicting_evidence[:5],
            "warnings": warnings,
        }

    # Stage C — Compatible Cross-Crop Recognition (only when enabled)
    if cfg.cross_crop_enabled and ranked_concepts:
        top_concept = ranked_concepts[0]
        runner_up_score = ranked_concepts[1]["aggregatedScore"] if len(ranked_concepts) > 1 else 0.0
        concept_margin = round(top_concept["aggregatedScore"] - runner_up_score, 6)

        has_mapped_rule = len(top_concept["ruleIds"]) > 0
        best_native_cond = _extract_condition_suffix(best_native["disease"]).lower()
        native_conflicts = (
            float(best_native["raw_score"]) >= cfg.native_conflict_threshold
            and best_native_cond != top_concept["concept"]
        )

        if (
            has_mapped_rule
            and top_concept["concept"] != "healthy"
            and top_concept["aggregatedScore"] >= cfg.min_compatible_evidence
            and concept_margin >= cfg.min_mapping_margin
            and incompatible_evidence <= cfg.max_incompatible_evidence
            and not native_conflicts
        ):
            rule_id = top_concept["ruleIds"][0]
            best_source_score = max(
                (s["score"] for s in top_concept["sourceLabels"]),
                default=float(global_top1["raw_score"]),
            )
            warnings.append(
                f"User-guided cross-crop screening ({rule_id}): raw Mesabo Top-1 '{raw_pred_disease}' mapped to compatible '{top_concept['targetLabel']}'."
            )
            return {
                "selectedCrop": selected_crop,
                "rawPredictedCrop": raw_pred_crop,
                "rawPredictedDisease": raw_pred_disease,
                "candidateDisease": top_concept["targetLabel"],
                "candidateTargetLabel": top_concept["targetLabel"],
                "candidateSourceLabels": top_concept["sourceLabels"],
                "recognitionMethod": "COMPATIBLE_CROSS_CROP_MAPPING",
                "crossCropMappingApplied": True,
                "compatibilityRuleId": rule_id,
                "originalModelConfidence": round(best_source_score, 6),
                "compatibleDiseaseEvidence": top_concept["aggregatedScore"],
                "incompatibleDiseaseEvidence": incompatible_evidence,
                "selectedCropProbabilityMass": selected_crop_mass,
                "predictionMargin": concept_margin,
                "cropMismatch": crop_mismatch,
                "screeningStatus": "possible_disease",
                "uncertaintyStatus": "PROVISIONAL_OK",
                "decisionReason": "COMPATIBLE_CROSS_CROP_EVIDENCE_ACCEPTED",
                "compatibilityRegistryVersion": reg_version,
                "nativeCandidates": native_candidates[:3],
                "compatibleConceptScores": {c["concept"]: c["aggregatedScore"] for c in ranked_concepts},
                "conflictingDiseaseEvidence": conflicting_evidence[:5],
                "warnings": warnings,
            }

    # Stage D — Inconclusive or Crop Mismatch
    if not not_strong_mismatch:
        reason = "CROP_MISMATCH"
        u_status = "CROP_MISMATCH"
        s_status = "crop_mismatch"
    elif float(best_native["raw_score"]) < cfg.native_min_score:
        reason = "INSUFFICIENT_DISEASE_EVIDENCE"
        u_status = "UNCERTAIN_PREDICTION"
        s_status = "inconclusive"
    else:
        reason = "AMBIGUOUS_OR_CONFLICTING_EVIDENCE"
        u_status = "UNCERTAIN_PREDICTION"
        s_status = "inconclusive"

    return {
        "selectedCrop": selected_crop,
        "rawPredictedCrop": raw_pred_crop,
        "rawPredictedDisease": raw_pred_disease,
        "candidateDisease": None,
        "candidateTargetLabel": None,
        "candidateSourceLabels": [],
        "recognitionMethod": "INCONCLUSIVE",
        "crossCropMappingApplied": False,
        "compatibilityRuleId": None,
        "originalModelConfidence": float(best_native["raw_score"]),
        "compatibleDiseaseEvidence": ranked_concepts[0]["aggregatedScore"] if ranked_concepts else 0.0,
        "incompatibleDiseaseEvidence": incompatible_evidence,
        "selectedCropProbabilityMass": selected_crop_mass,
        "predictionMargin": native_margin,
        "cropMismatch": crop_mismatch,
        "screeningStatus": s_status,
        "uncertaintyStatus": u_status,
        "decisionReason": reason,
        "compatibilityRegistryVersion": reg_version,
        "nativeCandidates": native_candidates[:3],
        "compatibleConceptScores": {c["concept"]: c["aggregatedScore"] for c in ranked_concepts},
        "conflictingDiseaseEvidence": conflicting_evidence[:5],
        "warnings": warnings,
    }
