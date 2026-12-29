"""Deterministic local agricultural knowledge retrieval engine."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional


class KnowledgeEngine:
    """Retrieves verified educational disease guidance without external LLMs."""

    def __init__(self, knowledge_root: Optional[str] = None) -> None:
        root = Path(knowledge_root or Path(__file__).resolve().parent)
        with open(root / "disease_knowledge.json", "r", encoding="utf-8") as f:
            self.knowledge: Dict[str, Any] = json.load(f)
        with open(root / "disease_aliases.json", "r", encoding="utf-8") as f:
            self.aliases: Dict[str, Dict[str, str]] = json.load(f)
        with open(root / "source_registry.json", "r", encoding="utf-8") as f:
            self.sources: Dict[str, Any] = json.load(f).get("sources", {})

    def retrieve(
        self,
        crop_id: str,
        disease_name: Optional[str],
        prediction_status: str = "SUCCESS",
        validation_status: str = "ACCURACY_UNVALIDATED",
        language: str = "en",
    ) -> Dict[str, Any]:
        warnings: List[str] = [
            "Conditional educational guidance only; prototype model accuracy is unvalidated."
        ]
        if prediction_status in ("CROP_MISMATCH", "UNCERTAIN_PREDICTION", "UNSUPPORTED_CROP", "MODEL_UNAVAILABLE", "INVALID_IMAGE", "INFERENCE_ERROR"):
            return {
                "knowledge_status": "WITHHELD_UNSAFE_PREDICTION",
                "disease_information": None,
                "symptoms": None,
                "prevention": None,
                "organic_management": None,
                "chemical_management": None,
                "integrated_management": None,
                "expert_referral_required": True,
                "evidence_status": "WITHHELD",
                "sources": [],
                "warnings": warnings + [f"Knowledge withheld because prediction_status={prediction_status}."],
            }

        crop_key = (crop_id or "").strip().lower()
        if crop_key == "corn":
            crop_key = "maize"
        alias_map = self.aliases.get(crop_key, {})
        norm_disease = (disease_name or "").strip().lower()
        canonical_id = alias_map.get(norm_disease, norm_disease)

        record = self.knowledge.get(canonical_id)
        if not record or record.get("crop_id") != crop_key:
            return {
                "knowledge_status": "KNOWLEDGE_UNAVAILABLE",
                "disease_information": None,
                "symptoms": None,
                "prevention": None,
                "organic_management": None,
                "chemical_management": None,
                "integrated_management": None,
                "expert_referral_required": True,
                "evidence_status": "UNAVAILABLE",
                "sources": [],
                "warnings": warnings + [f"No verified knowledge record for crop='{crop_key}', disease='{disease_name}'."],
            }

        src_list = [self.sources[sid] for sid in record.get("source_ids", []) if sid in self.sources]
        return {
            "knowledge_status": "KNOWLEDGE_AVAILABLE",
            "disease_information": {
                "disease_id": record["disease_id"],
                "canonical_name": record["canonical_name"],
                "tamil_name": record["tamil_name"] if language == "ta" or record.get("tamil_name") else None,
                "disease_type": record["disease_type"],
                "causal_organism": record["causal_organism"],
            },
            "symptoms": record["symptoms"],
            "prevention": record["prevention"],
            "organic_management": record["biological_management"],
            "chemical_management": record["chemical_management"],
            "integrated_management": record["integrated_management"],
            "expert_referral_required": record["disease_type"] != "Healthy",
            "evidence_status": record["evidence_status"],
            "sources": src_list,
            "warnings": warnings,
        }
