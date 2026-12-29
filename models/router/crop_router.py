"""Intelligent Multi-Model Crop Disease Router (Prototype).

Routes supported crops to verified local models (M02, M03, M04, M05) while
keeping M01 disabled and rejecting unsupported crops or invalid images.
"""

from __future__ import annotations

import gc
import io
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageOps, ImageStat, UnidentifiedImageError

from models.router.disease_mapping_engine import (
    MappingConfig,
    evaluate_smart_disease_mapping,
    load_compatibility_registry,
)

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
LOW_CONFIDENCE_THRESHOLD = 0.45
MESABO_MIN_CROP_CANDIDATE_SCORE = 0.35
MESABO_STRONG_MISMATCH_MASS_THRESHOLD = 0.20
MESABO_STRONG_MISMATCH_TOP1_THRESHOLD = 0.50
MESABO_CROP_MARGIN_THRESHOLD = 0.10
AMBIGUOUS_MARGIN_THRESHOLD = 0.12

DISEASE_AI_PROVIDER = os.getenv("DISEASE_AI_PROVIDER", "mesabo").strip().lower()
DISEASE_MESABO_ENABLED = os.getenv("DISEASE_MESABO_ENABLED", "true").strip().lower() != "false"
DISEASE_DINOV2_VERIFICATION_ENABLED = os.getenv("DISEASE_DINOV2_VERIFICATION_ENABLED", "false").strip().lower() == "true"
DISEASE_CROSS_CROP_AGGREGATION_ENABLED = os.getenv("DISEASE_CROSS_CROP_AGGREGATION_ENABLED", "false").strip().lower() == "true"

CROP_ALIASES = {
    "apple": "apple",
    "ஆப்பிள்": "apple",
    "blueberry": "blueberry",
    "புளூபெர்ரி": "blueberry",
    "cherry": "cherry",
    "cherry_(including_sour)": "cherry",
    "செர்ரி": "cherry",
    "corn": "corn",
    "maize": "corn",
    "corn_(maize)": "corn",
    "மக்காச்சோளம்": "corn",
    "grape": "grape",
    "grapes": "grape",
    "திராட்சை": "grape",
    "orange": "orange",
    "ஆரஞ்சு": "orange",
    "peach": "peach",
    "பீச்": "peach",
    "pepper,_bell": "pepper_bell",
    "pepper_bell": "pepper_bell",
    "bell pepper": "pepper_bell",
    "capsicum": "pepper_bell",
    "குடைமிளகாய்": "pepper_bell",
    "potato": "potato",
    "உருளைக்கிழங்கு": "potato",
    "raspberry": "raspberry",
    "ராஸ்பெர்ரி": "raspberry",
    "soybean": "soybean",
    "சோயாபீன்": "soybean",
    "squash": "squash",
    "பூசணி": "squash",
    "strawberry": "strawberry",
    "ஸ்ட்ராபெரி": "strawberry",
    "tomato": "tomato",
    "தக்காளி": "tomato",
    "chilli": "chilli",
    "chili": "chilli",
    "மிளகாய்": "chilli",
    "brinjal": "brinjal",
    "eggplant": "brinjal",
    "aubergine": "brinjal",
    "கத்தரிக்காய்": "brinjal",
    "okra": "okra",
    "ladies finger": "okra",
    "lady's finger": "okra",
    "bhindi": "okra",
    "வெண்டைக்காய்": "okra",
    "cassava": "cassava",
    "tapioca": "cassava",
    "மரவள்ளிக்கிழங்கு": "cassava",
}

MESABO_SUPPORTED_CROPS = {
    "apple",
    "blueberry",
    "cherry",
    "corn",
    "grape",
    "orange",
    "peach",
    "pepper_bell",
    "potato",
    "raspberry",
    "soybean",
    "squash",
    "strawberry",
    "tomato",
}

V3_APPROVED_CROPS = {"tomato", "potato", "chilli", "brinjal", "okra", "cassava"}

PREFERRED_ROUTES = {
    crop_id: ["M05"] for crop_id in sorted(MESABO_SUPPORTED_CROPS)
}

# Isolated compatibility table for experimental cross-crop disease-level recognition.
# Explicitly compatible concepts share the same causal pathogen/symptom class;
# incompatible mappings (e.g. Apple Black_rot [Botryosphaeria obtusa] vs Grape Black_rot [Guignardia bidwellii]) are excluded.
COMPATIBLE_DISEASE_GROUPS = {
    "early_blight": {"potato___early_blight", "tomato___early_blight"},
    "late_blight": {"potato___late_blight", "tomato___late_blight"},
    "powdery_mildew": {"cherry_(including_sour)___powdery_mildew", "squash___powdery_mildew"},
    "bacterial_spot": {"peach___bacterial_spot", "pepper,_bell___bacterial_spot", "tomato___bacterial_spot"},
}
INCOMPATIBLE_DISEASE_MAPPINGS = {
    "black_rot": ["Apple___Black_rot", "Grape___Black_rot"],
}


def experimental_cross_crop_disease_evidence(
    all_preds: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Isolated experimental disease-level evidence aggregator (disabled in default production path).

    Parses crop and disease components from Mesabo labels while preserving original labels and
    unmodified probabilities. Never assumes similarly named diseases share identical pathogens.
    """
    parsed = []
    grouped: Dict[str, Dict[str, Any]] = {}
    for p in all_preds:
        lbl = str(p.get("disease") or "")
        if "___" in lbl:
            raw_crop, raw_cond = lbl.split("___", 1)
        else:
            raw_crop, raw_cond = "unknown", lbl
        item = {
            "original_label": lbl,
            "raw_crop": raw_crop,
            "raw_disease": raw_cond,
            "raw_score": p.get("raw_score", 0.0),
            "class_index": p.get("class_index"),
        }
        parsed.append(item)

        low_lbl = lbl.lower()
        for group_id, allowed_labels in COMPATIBLE_DISEASE_GROUPS.items():
            if low_lbl in allowed_labels:
                entry = grouped.setdefault(
                    group_id,
                    {"disease_group": group_id, "combined_raw_score": 0.0, "members": []},
                )
                entry["combined_raw_score"] = round(entry["combined_raw_score"] + float(item["raw_score"]), 6)
                entry["members"].append(item)

    return {
        "enabled": DISEASE_CROSS_CROP_AGGREGATION_ENABLED,
        "compatible_groups": sorted(grouped.values(), key=lambda x: x["combined_raw_score"], reverse=True),
        "incompatible_mappings_excluded": INCOMPATIBLE_DISEASE_MAPPINGS,
        "parsed_top5": parsed[:5],
    }


class CropDiseaseRouter:
    """Lazy-loading, safety-checked multi-model router (CD1.1 V3 benchmark scope)."""

    def __init__(self, models_root: Optional[str] = None) -> None:
        self.models_root = Path(models_root or Path(__file__).resolve().parents[1])
        self.registry = self._load_json(self.models_root / "model_registry.json")
        self.coverage = self._load_json(self.models_root / "model_class_coverage.json")
        self.enabled_models = {"M04", "M05", "M12"}
        self.disabled_models = {
            "M01": "RETIRED_OUT_OF_SCOPE",
            "M02": "RETIRED_OUT_OF_SCOPE",
            "M03": "RETIRED_OUT_OF_SCOPE",
            "M11": "RETIRED_OUT_OF_SCOPE",
        }
        self.enable_m05_gatekeeper = False
        self._loaded_cache: Dict[str, Tuple[Any, Any, List[str]]] = {}

    @staticmethod
    def _load_json(path: Path) -> Dict[str, Any]:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)

    def normalize_crop(self, crop: str) -> str:
        c = (crop or "").strip().lower()
        return CROP_ALIASES.get(c, c)

    def extract_predicted_crop(self, model_id: str, disease_label: str) -> Optional[str]:
        """Extract normalized crop name from a model's predicted class label."""
        if model_id == "M01":
            return "groundnut"
        if model_id == "M02":
            return "rice"
        if model_id == "M11":
            return "cucumber"
        if model_id == "M12":
            return "potato"
        lbl = (disease_label or "").strip()
        for sep in ("___", "__", "_"):
            if sep in lbl:
                prefix = lbl.split(sep, 1)[0].lower()
                if prefix in ("corn", "corn_(maize)", "maize"):
                    return "maize"
                return self.normalize_crop(prefix)
        return None

    def select_model_for_crop(self, crop: str) -> Tuple[Optional[str], List[str]]:
        """Select M05 Mesabo ResNet-50 for supported crops when Mesabo is active."""
        norm_crop = self.normalize_crop(crop)
        warnings: List[str] = []

        if DISEASE_MESABO_ENABLED and norm_crop in MESABO_SUPPORTED_CROPS and "M05" in self.enabled_models:
            return "M05", warnings

        if norm_crop not in MESABO_SUPPORTED_CROPS:
            warnings.append(f"Crop '{crop}' is not supported by the local Mesabo ResNet-50 model.")
            return None, warnings

        warnings.append(f"Local Mesabo screening is disabled or unavailable for '{norm_crop}'.")
        return None, warnings

    @staticmethod
    def validate_image_bytes(image_bytes: bytes) -> Image.Image:
        """Validate image size, format, and integrity."""
        if not image_bytes:
            raise ValueError("Empty image payload.")
        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise ValueError(f"Image exceeds max size of {MAX_IMAGE_BYTES} bytes.")
        try:
            img = Image.open(io.BytesIO(image_bytes))
            img.verify()
            img = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
            if img.width < 64 or img.height < 64:
                raise ValueError("Image resolution is too small (minimum 64x64 pixels).")
            return img
        except (UnidentifiedImageError, OSError) as exc:
            raise ValueError(f"Invalid or corrupted image: {exc}") from exc

    @staticmethod
    def assess_image_quality(img: Image.Image) -> Tuple[List[str], bool]:
        """Check image brightness and sharpness/uniformity; returns (warnings, is_low_quality)."""
        q_warnings: List[str] = []
        low_quality = False
        gray = img.convert("L")
        stat = ImageStat.Stat(gray)
        mean_luma = stat.mean[0]
        std_luma = stat.stddev[0]
        if mean_luma < 18.0:
            q_warnings.append("Image appears very dark; retake in natural daylight for better accuracy.")
            low_quality = True
        elif mean_luma > 242.0:
            q_warnings.append("Image appears overexposed; avoid harsh glare and retake in natural light.")
            low_quality = True
        if std_luma < 8.0:
            q_warnings.append("Image appears overly uniform or blurry; capture a sharp close-up of the leaf.")
            low_quality = True
        return q_warnings, low_quality

    def _get_model_entry(self, model_id: str) -> Dict[str, Any]:
        for m in self.registry.get("models", []):
            if m.get("model_id") == model_id:
                return m
        raise KeyError(f"Model {model_id} not found in model_registry.json")

    def _load_model(self, model_id: str) -> Tuple[Any, Any, List[str]]:
        if model_id in self._loaded_cache:
            return self._loaded_cache[model_id]
        if model_id in self.disabled_models:
            raise RuntimeError(f"Model {model_id} is disabled: {self.disabled_models[model_id]}")

        import torch
        import timm
        from safetensors.torch import load_file
        from transformers import AutoImageProcessor, AutoModelForImageClassification, ConvNextImageProcessor

        entry = self._get_model_entry(model_id)
        mdir = self.models_root / Path(entry["local_path"]).name
        with open(mdir / "config.json", "r", encoding="utf-8") as f:
            cfg = json.load(f)

        device = torch.device("cpu")
        if model_id in ("M03", "M05"):
            proc_cls = ConvNextImageProcessor if model_id == "M05" else AutoImageProcessor
            proc = proc_cls.from_pretrained(str(mdir), local_files_only=True, trust_remote_code=False)
            model, info = AutoModelForImageClassification.from_pretrained(
                str(mdir), local_files_only=True, trust_remote_code=False, output_loading_info=True
            )
            if info.get("missing_keys") or info.get("mismatched_keys"):
                raise RuntimeError(f"Strict HF load failed for {model_id}: {info}")
            model = model.to(device).eval()
            id2label = cfg.get("id2label", {})
            labels = [id2label[str(i)] for i in range(len(id2label))]
            self._loaded_cache[model_id] = (model, proc, labels)
            return self._loaded_cache[model_id]

        if model_id == "M01":
            import torch.nn as nn
            import torchvision.models as tv_models
            import torchvision.transforms as T

            labels = cfg["classes"]
            model = tv_models.resnet50(weights=None)
            model.fc = nn.Sequential(nn.Linear(2048, 512), nn.ReLU(), nn.Dropout(0.3), nn.Linear(512, len(labels)))
            model.load_state_dict(load_file(str(mdir / "fold0.safetensors")), strict=True)
            model = model.to(device).eval()
            tfm = T.Compose([T.Resize((448, 448), interpolation=T.InterpolationMode.BICUBIC), T.Resize((224, 224)), T.ToTensor(), T.Normalize(cfg["normalisation"]["mean"], cfg["normalisation"]["std"])])
            self._loaded_cache[model_id] = (model, tfm, labels)
            return self._loaded_cache[model_id]

        # TIMM models (M02, M04, M11, M12)
        labels = cfg["label_names"] if model_id in ("M02", "M11", "M12") else cfg["class_names"]
        model = timm.create_model(cfg["architecture"], pretrained=False, num_classes=len(labels))
        model.load_state_dict(load_file(str(mdir / "model.safetensors")), strict=True)
        model = model.to(device).eval()
        if model_id == "M04" and isinstance(cfg.get("input_size"), int):
            import torchvision.transforms as T
            sz = int(cfg["input_size"])
            norm = cfg.get("normalization", {})
            mean = norm.get("mean", [0.5, 0.5, 0.5])
            std = norm.get("std", [0.5, 0.5, 0.5])
            tfm = T.Compose([T.Resize((sz, sz)), T.ToTensor(), T.Normalize(mean, std)])
        elif model_id == "M12":
            import torchvision.transforms as T
            pcfg = cfg.get("pretrained_cfg", {})
            mean = pcfg.get("mean", [0.485, 0.456, 0.406])
            std = pcfg.get("std", [0.229, 0.224, 0.225])
            tfm = T.Compose([
                T.Resize((224, 224), interpolation=T.InterpolationMode.BILINEAR),
                T.ToTensor(),
                T.Normalize(mean, std),
            ])
        else:
            data_cfg = timm.data.resolve_model_data_config(model)
            tfm = timm.data.create_transform(**data_cfg, is_training=False)
        self._loaded_cache[model_id] = (model, tfm, labels)
        return self._loaded_cache[model_id]

    @staticmethod
    def _normalize_potato_condition(label: str) -> Optional[str]:
        low = (label or "").lower()
        if "potato" in low or low in ("early blight", "late blight", "healthy"):
            if "early" in low:
                return "early_blight"
            if "late" in low:
                return "late_blight"
            if "healthy" in low:
                return "healthy"
        return None

    def _run_full_probs(self, model_id: str, img: Image.Image) -> Tuple[List[Dict[str, Any]], float]:
        import torch

        model, prep, labels = self._load_model(model_id)
        device = next(model.parameters()).device
        t0 = time.perf_counter()
        with torch.inference_mode():
            if model_id in ("M03", "M05"):
                inp = prep(images=img, return_tensors="pt").to(device)
                logits = model(**inp).logits[0]
            else:
                x = prep(img).unsqueeze(0).to(device)
                logits = model(x)[0]
        inf_ms = (time.perf_counter() - t0) * 1000.0
        probs = torch.softmax(logits, dim=-1)
        all_preds = [
            {"class_index": i, "disease": labels[i], "raw_score": round(float(probs[i]), 6)}
            for i in range(len(labels))
        ]
        all_preds.sort(key=lambda p: p["raw_score"], reverse=True)
        return all_preds, round(inf_ms, 2)

    def _run_inference(self, model_id: str, img: Image.Image) -> Tuple[List[Dict[str, Any]], float]:
        all_preds, inf_ms = self._run_full_probs(model_id, img)
        return all_preds[:3], inf_ms

    @staticmethod
    def classify_detection_type(disease_label: Optional[str], crop_labels: Optional[List[str]] = None) -> str:
        if crop_labels:
            is_binary = all(l.lower().endswith("__diseased") or l.lower().endswith("__healthy") for l in crop_labels)
            return "BINARY_HEALTH_SCREENING" if is_binary else "SPECIFIC_DISEASE_CLASSIFICATION"
        lbl = (disease_label or "").strip().lower()
        if lbl.endswith("__diseased") or lbl.endswith("__healthy"):
            return "BINARY_HEALTH_SCREENING"
        return "SPECIFIC_DISEASE_CLASSIFICATION"

    def predict(self, crop: str, image_bytes: bytes) -> Dict[str, Any]:
        """Validate image, route to crop model, run inference, and return standard response."""
        warnings: List[str] = []
        try:
            img = self.validate_image_bytes(image_bytes)
        except ValueError as exc:
            return {
                "status": "INVALID_IMAGE",
                "crop": crop,
                "disease": None,
                "class_index": None,
                "model_id": None,
                "model_version": None,
                "raw_model_score": None,
                "top_predictions": [],
                "inference_time_ms": 0.0,
                "uncertainty_status": "INVALID_INPUT",
                "validation_status": "PROVISIONAL_PROTOTYPE_ACCURACY_UNVALIDATED",
                "warnings": [str(exc)],
            }

        model_id, route_warnings = self.select_model_for_crop(crop)
        warnings.extend(route_warnings)
        if not model_id:
            return {
                "status": "UNSUPPORTED_CROP",
                "crop": crop,
                "disease": None,
                "class_index": None,
                "model_id": None,
                "model_version": None,
                "raw_model_score": None,
                "top_predictions": [],
                "inference_time_ms": 0.0,
                "uncertainty_status": "EXPERT_REFERRAL_REQUIRED",
                "validation_status": "PROVISIONAL_PROTOTYPE_ACCURACY_UNVALIDATED",
                "warnings": warnings,
            }

        try:
            entry = self._get_model_entry(model_id)
            q_warnings, low_quality = self.assess_image_quality(img)
            warnings.extend(q_warnings)

            norm_req_crop = self.normalize_crop(crop)
            all_preds, inf_ms = self._run_full_probs(model_id, img)
            global_top1 = all_preds[0]
            global_top5 = all_preds[:5]
            preds = all_preds[:3]
            fallback_model_ids: List[str] = []
            all_crop_candidates = [
                p for p in all_preds if self.extract_predicted_crop(model_id, p["disease"]) == norm_req_crop
            ]
            crop_specific_candidates = all_crop_candidates[:3]
            selected_crop_prob_mass = round(sum(float(p["raw_score"]) for p in all_crop_candidates), 6)
            global_top1_crop = self.extract_predicted_crop(model_id, global_top1["disease"])
            crop_mismatch = (global_top1_crop is not None and global_top1_crop != norm_req_crop)
            model_agreement: Optional[str] = None

            if model_id == "M05":
                cross_crop_on = os.getenv("DISEASE_CROSS_CROP_AGGREGATION_ENABLED", "false").strip().lower() == "true"
                cfg = MappingConfig(
                    cross_crop_enabled=cross_crop_on,
                    aggregation_strategy="max",
                    native_min_score=MESABO_MIN_CROP_CANDIDATE_SCORE,
                    native_min_margin=MESABO_CROP_MARGIN_THRESHOLD,
                    min_compatible_evidence=0.40,
                    min_mapping_margin=0.10,
                    max_incompatible_evidence=0.45,
                    strong_mismatch_mass_threshold=MESABO_STRONG_MISMATCH_MASS_THRESHOLD,
                    strong_mismatch_top1_threshold=MESABO_STRONG_MISMATCH_TOP1_THRESHOLD,
                )
                reg = load_compatibility_registry()
                mapped = evaluate_smart_disease_mapping(
                    selected_crop=norm_req_crop,
                    all_preds=all_preds,
                    low_quality=low_quality,
                    quality_warnings=warnings,
                    compatibility_registry=reg,
                    config=cfg,
                )

                if mapped["recognitionMethod"] == "UNSUPPORTED_CROP":
                    return {
                        "status": "UNSUPPORTED_CROP",
                        "crop_id": norm_req_crop,
                        "crop": norm_req_crop,
                        "selected_crop": norm_req_crop,
                        "disease": None,
                        "class_index": None,
                        "model_id": model_id,
                        "primary_model_id": model_id,
                        "fallback_model_ids": [],
                        "model_version": entry.get("revision"),
                        "raw_model_score": mapped["originalModelConfidence"],
                        "original_model_score": mapped["originalModelConfidence"],
                        "global_top1": global_top1,
                        "global_top5": global_top5,
                        "top_predictions": global_top5,
                        "crop_specific_candidates": [],
                        "selected_crop_probability_mass": mapped["selectedCropProbabilityMass"],
                        "crop_mismatch": mapped["cropMismatch"],
                        "prediction_margin": mapped["predictionMargin"],
                        "uncertainty_reason": mapped["decisionReason"],
                        "model_agreement": mapped["recognitionMethod"],
                        "recognition_method": mapped["recognitionMethod"],
                        "cross_crop_mapping_applied": False,
                        "compatibility_rule_id": None,
                        "compatible_disease_evidence": 0.0,
                        "raw_predicted_crop": mapped["rawPredictedCrop"],
                        "raw_predicted_disease": mapped["rawPredictedDisease"],
                        "candidate_disease": None,
                        "screening_status": mapped["screeningStatus"],
                        "decision_reason": mapped["decisionReason"],
                        "compatibility_registry_version": mapped["compatibilityRegistryVersion"],
                        "inference_time_ms": inf_ms,
                        "uncertainty_status": mapped["uncertaintyStatus"],
                        "validation_status": "EXPERIMENTAL_LOCAL_SCREENING",
                        "warnings": mapped["warnings"],
                    }

                cand_label = mapped["candidateDisease"]
                cand_idx = next((p["class_index"] for p in all_preds if p["disease"] == cand_label), None) if cand_label else None
                status_out = "CROP_MISMATCH" if mapped["uncertaintyStatus"] == "CROP_MISMATCH" else "SUCCESS"
                crop_labels = [l for l in self._loaded_cache.get(model_id, (None, None, []))[2] if self.extract_predicted_crop(model_id, l) == norm_req_crop]
                return {
                    "status": status_out,
                    "crop_id": norm_req_crop,
                    "crop": norm_req_crop,
                    "selected_crop": norm_req_crop,
                    "disease": cand_label,
                    "detection_type": self.classify_detection_type(cand_label, crop_labels) if cand_label else "SPECIFIC_DISEASE_CLASSIFICATION",
                    "class_index": cand_idx,
                    "model_id": model_id,
                    "primary_model_id": model_id,
                    "fallback_model_ids": [],
                    "model_version": entry.get("revision"),
                    "raw_model_score": mapped["originalModelConfidence"],
                    "original_model_score": mapped["originalModelConfidence"],
                    "global_top1": global_top1,
                    "global_top5": global_top5,
                    "top_predictions": global_top5,
                    "crop_specific_candidates": crop_specific_candidates,
                    "selected_crop_probability_mass": mapped["selectedCropProbabilityMass"],
                    "crop_mismatch": mapped["cropMismatch"],
                    "prediction_margin": mapped["predictionMargin"],
                    "uncertainty_reason": None if mapped["uncertaintyStatus"] == "PROVISIONAL_OK" else mapped["decisionReason"],
                    "model_agreement": mapped["recognitionMethod"],
                    "recognition_method": mapped["recognitionMethod"],
                    "cross_crop_mapping_applied": mapped["crossCropMappingApplied"],
                    "compatibility_rule_id": mapped["compatibilityRuleId"],
                    "compatible_disease_evidence": mapped["compatibleDiseaseEvidence"],
                    "raw_predicted_crop": mapped["rawPredictedCrop"],
                    "raw_predicted_disease": mapped["rawPredictedDisease"],
                    "candidate_disease": cand_label,
                    "screening_status": mapped["screeningStatus"],
                    "decision_reason": mapped["decisionReason"],
                    "compatibility_registry_version": mapped["compatibilityRegistryVersion"],
                    "inference_time_ms": inf_ms,
                    "uncertainty_status": mapped["uncertaintyStatus"],
                    "validation_status": "EXPERIMENTAL_LOCAL_SCREENING",
                    "warnings": mapped["warnings"],
                }

            # M05 cross-crop gatekeeper disabled in CD1.1 due to PlantVillage domain-shift false rejections
            if self.enable_m05_gatekeeper and norm_req_crop == "potato" and model_id == "M12" and "M05" in self.enabled_models:
                try:
                    m05_all, m05_ms = self._run_full_probs("M05", img)
                    m05_preds = m05_all[:3]
                    inf_ms = round(inf_ms + m05_ms, 2)
                    fallback_model_ids.append("M05")
                    m05_top = m05_preds[0]
                    m05_crop = self.extract_predicted_crop("M05", m05_top["disease"])

                    if m05_crop is not None and m05_crop != "potato":
                        if m05_top["raw_score"] >= 0.85:
                            warnings.append(
                                f"Cross-crop check ({m05_top['disease']}, {round(m05_top['raw_score'] * 100, 1)}%) indicates image may not be potato."
                            )
                            return {
                                "status": "CROP_MISMATCH",
                                "crop_id": norm_req_crop,
                                "crop": norm_req_crop,
                                "selected_crop": norm_req_crop,
                                "disease": None,
                                "class_index": None,
                                "model_id": model_id,
                                "primary_model_id": model_id,
                                "fallback_model_ids": fallback_model_ids,
                                "model_version": entry.get("revision"),
                                "raw_model_score": m05_top["raw_score"],
                                "original_model_score": m05_top["raw_score"],
                                "top_predictions": m05_preds,
                                "crop_specific_candidates": crop_specific_candidates,
                                "crop_mismatch": True,
                                "uncertainty_reason": "CROP_MISMATCH",
                                "model_agreement": "DISAGREE",
                                "inference_time_ms": inf_ms,
                                "uncertainty_status": "CROP_MISMATCH",
                                "validation_status": "ACCURACY_UNVALIDATED",
                                "warnings": warnings,
                            }
                        if m05_top["raw_score"] >= 0.55 and "M04" in self.enabled_models:
                            m04_all, m04_ms = self._run_full_probs("M04", img)
                            m04_preds = m04_all[:3]
                            inf_ms = round(inf_ms + m04_ms, 2)
                            fallback_model_ids.append("M04")
                            m04_top = m04_preds[0]
                            m04_crop = self.extract_predicted_crop("M04", m04_top["disease"])
                            if m04_crop == "potato":
                                model_agreement = "CONFIRMED_BY_M04"
                            else:
                                warnings.append(
                                    f"Models disagree on crop identity (M05={m05_top['disease']}, M04={m04_top['disease']})."
                                )
                                return {
                                    "status": "CROP_MISMATCH",
                                    "crop_id": norm_req_crop,
                                    "crop": norm_req_crop,
                                    "selected_crop": norm_req_crop,
                                    "disease": None,
                                    "class_index": None,
                                    "model_id": model_id,
                                    "primary_model_id": model_id,
                                    "fallback_model_ids": fallback_model_ids,
                                    "model_version": entry.get("revision"),
                                    "raw_model_score": m05_top["raw_score"],
                                    "original_model_score": m05_top["raw_score"],
                                    "top_predictions": m05_preds,
                                    "crop_specific_candidates": crop_specific_candidates,
                                    "crop_mismatch": True,
                                    "uncertainty_reason": "CROP_MISMATCH",
                                    "model_agreement": "DISAGREE",
                                    "inference_time_ms": inf_ms,
                                    "uncertainty_status": "CROP_MISMATCH",
                                    "validation_status": "ACCURACY_UNVALIDATED",
                                    "warnings": warnings,
                                }
                        else:
                            model_agreement = "PRIMARY_SPECIALIST_M05_UNCERTAIN"
                    else:
                        model_agreement = "CONFIRMED_POTATO"

                    # Intra-crop condition agreement check (guards against M12 Late Blight bias)
                    m12_cond = self._normalize_potato_condition(top1["disease"])
                    m05_pot = [p for p in m05_all if self.extract_predicted_crop("M05", p["disease"]) == "potato"]
                    m05_cond = self._normalize_potato_condition(m05_pot[0]["disease"]) if m05_pot else None
                    if m12_cond and m05_cond and m12_cond != m05_cond and "M04" in self.enabled_models:
                        m04_all, m04_ms = self._run_full_probs("M04", img)
                        inf_ms = round(inf_ms + m04_ms, 2)
                        if "M04" not in fallback_model_ids:
                            fallback_model_ids.append("M04")
                        m04_pot = [p for p in m04_all if self.extract_predicted_crop("M04", p["disease"]) == "potato"]
                        m04_cond = self._normalize_potato_condition(m04_pot[0]["disease"]) if m04_pot else None
                        if m04_cond and m04_cond != m12_cond:
                            warnings.append(
                                f"Conflicting potato condition signals: M12={top1['disease']} ({round(top1['raw_score'] * 100, 1)}%), while M05/M04 favor {m04_pot[0]['disease']}."
                            )
                            return {
                                "status": "SUCCESS",
                                "crop_id": norm_req_crop,
                                "crop": norm_req_crop,
                                "selected_crop": norm_req_crop,
                                "disease": None,
                                "detection_type": "SPECIFIC_DISEASE_CLASSIFICATION",
                                "class_index": None,
                                "model_id": model_id,
                                "primary_model_id": model_id,
                                "fallback_model_ids": fallback_model_ids,
                                "model_version": entry.get("revision"),
                                "raw_model_score": top1["raw_score"],
                                "original_model_score": top1["raw_score"],
                                "top_predictions": preds,
                                "crop_specific_candidates": crop_specific_candidates,
                                "crop_mismatch": False,
                                "uncertainty_reason": "CONFLICTING_MODELS",
                                "model_agreement": "DISAGREE",
                                "inference_time_ms": inf_ms,
                                "uncertainty_status": "UNCERTAIN_PREDICTION",
                                "validation_status": "ACCURACY_UNVALIDATED",
                                "warnings": warnings,
                            }
                except Exception:
                    if not model_agreement:
                        model_agreement = "FALLBACK_UNAVAILABLE"

            if len(preds) > 1 and (top1["raw_score"] - preds[1]["raw_score"]) < AMBIGUOUS_MARGIN_THRESHOLD:
                warnings.append("Top predictions are close in score; treat as provisional and verify visually.")

            pred_crop = self.extract_predicted_crop(model_id, top1["disease"])
            if pred_crop is not None and pred_crop != norm_req_crop:
                warnings.append(
                    f"Crop mismatch: requested '{norm_req_crop}' but model {model_id} predicted '{top1['disease']}' ({pred_crop})."
                )
                return {
                    "status": "CROP_MISMATCH",
                    "crop_id": norm_req_crop,
                    "crop": norm_req_crop,
                    "selected_crop": norm_req_crop,
                    "disease": None,
                    "class_index": None,
                    "model_id": model_id,
                    "primary_model_id": model_id,
                    "fallback_model_ids": fallback_model_ids,
                    "model_version": entry.get("revision"),
                    "raw_model_score": top1["raw_score"],
                    "original_model_score": top1["raw_score"],
                    "top_predictions": preds,
                    "crop_specific_candidates": crop_specific_candidates,
                    "crop_mismatch": True,
                    "uncertainty_reason": "CROP_MISMATCH",
                    "model_agreement": model_agreement,
                    "inference_time_ms": inf_ms,
                    "uncertainty_status": "CROP_MISMATCH",
                    "validation_status": "ACCURACY_UNVALIDATED",
                    "warnings": warnings,
                }

            uncertainty_reason: Optional[str] = None
            if low_quality:
                uncertainty = "UNCERTAIN_PREDICTION"
                uncertainty_reason = "LOW_IMAGE_QUALITY"
            elif top1["raw_score"] < LOW_CONFIDENCE_THRESHOLD:
                uncertainty = "UNCERTAIN_PREDICTION"
                uncertainty_reason = "LOW_CONFIDENCE"
                warnings.append("Low raw model score; refer to agricultural expert for confirmation.")
            elif len(preds) > 1 and (top1["raw_score"] - preds[1]["raw_score"]) < AMBIGUOUS_MARGIN_THRESHOLD:
                uncertainty = "UNCERTAIN_PREDICTION"
                uncertainty_reason = "AMBIGUOUS_TOP_PREDICTIONS"
            else:
                uncertainty = "PROVISIONAL_OK"

            return {
                "status": "SUCCESS",
                "crop_id": norm_req_crop,
                "crop": norm_req_crop,
                "selected_crop": norm_req_crop,
                "disease": top1["disease"],
                "detection_type": self.classify_detection_type(top1["disease"], [l for l in self._loaded_cache.get(model_id, (None, None, []))[2] if self.extract_predicted_crop(model_id, l) == norm_req_crop]),
                "class_index": top1["class_index"],
                "model_id": model_id,
                "primary_model_id": model_id,
                "fallback_model_ids": fallback_model_ids,
                "model_version": entry.get("revision"),
                "raw_model_score": top1["raw_score"],
                "original_model_score": top1["raw_score"],
                "top_predictions": preds,
                "crop_specific_candidates": crop_specific_candidates,
                "crop_mismatch": False,
                "uncertainty_reason": uncertainty_reason,
                "model_agreement": model_agreement,
                "inference_time_ms": inf_ms,
                "uncertainty_status": uncertainty,
                "validation_status": "ACCURACY_UNVALIDATED",
                "warnings": warnings,
            }
        except Exception as exc:
            return {
                "status": "INFERENCE_ERROR",
                "crop": crop,
                "disease": None,
                "class_index": None,
                "model_id": model_id,
                "model_version": None,
                "raw_model_score": None,
                "top_predictions": [],
                "inference_time_ms": 0.0,
                "uncertainty_status": "EXPERT_REFERRAL_REQUIRED",
                "validation_status": "ACCURACY_UNVALIDATED",
                "warnings": warnings + [f"Inference failed: {exc}"],
            }

    def release_all(self) -> None:
        self._loaded_cache.clear()
        gc.collect()
