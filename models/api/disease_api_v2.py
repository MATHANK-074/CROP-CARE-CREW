"""Isolated FastAPI Disease Inference API V2 for KrishiGuard 2.0.

Preserves legacy ml_service/ and image-based-ident-api/ untouched.
"""

from __future__ import annotations

import threading
import uuid
from typing import Any, Dict, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

from models.knowledge.knowledge_engine import KnowledgeEngine
from models.router.crop_router import (
    CropDiseaseRouter,
    DISEASE_AI_PROVIDER,
    DISEASE_CROSS_CROP_AGGREGATION_ENABLED,
    DISEASE_DINOV2_VERIFICATION_ENABLED,
    DISEASE_MESABO_ENABLED,
    MAX_IMAGE_BYTES,
)

MAX_IMAGE_DIM = 4096

app = FastAPI(title="KrishiGuard Disease Inference API V2", version="2.0.0-mesabo")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5177",
        "http://localhost:8081",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5177",
        "http://127.0.0.1:8081",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)
router = CropDiseaseRouter()
if DISEASE_MESABO_ENABLED and DISEASE_AI_PROVIDER == "mesabo":
    try:
        router._load_model("M05")
    except Exception:
        pass
knowledge_engine = KnowledgeEngine()
_inference_lock = threading.Semaphore(2)


@app.get("/api/v2/disease/health")
def health() -> Dict[str, Any]:
    model_loaded = "M05" in router._loaded_cache
    inference_ready = bool(DISEASE_MESABO_ENABLED and model_loaded)
    return {
        "status": "ok" if inference_ready else "degraded",
        "service": "krishiguard-disease-api-v2",
        "service_running": True,
        "model_loaded": model_loaded,
        "model_unavailable": not model_loaded,
        "inference_ready": inference_ready,
        "model_load_error": router._load_errors.get("M05") if hasattr(router, "_load_errors") else None,
        "provider": DISEASE_AI_PROVIDER,
        "primary_model": "M05",
        "mesabo_enabled": DISEASE_MESABO_ENABLED,
        "mesabo_loaded": model_loaded,
        "dinov2_verification_enabled": DISEASE_DINOV2_VERIFICATION_ENABLED,
        "cross_crop_aggregation_enabled": DISEASE_CROSS_CROP_AGGREGATION_ENABLED,
        "validation_status": "EXPERIMENTAL_LOCAL_SCREENING",
    }


@app.get("/api/v2/disease/models")
def list_models() -> Dict[str, Any]:
    return {
        "enabled_models": sorted(router.enabled_models),
        "disabled_models": router.disabled_models,
        "validation_status": "PROVISIONAL_PROTOTYPE_ACCURACY_UNVALIDATED",
    }


@app.get("/api/v2/disease/supported-crops")
def supported_crops() -> Dict[str, Any]:
    import json
    from pathlib import Path

    mesabo_reg_path = Path(__file__).resolve().parents[2] / "docs" / "crop-disease" / "mesabo_supported_crops.json"
    with open(mesabo_reg_path, "r", encoding="utf-8") as f:
        reg = json.load(f)

    crops_list = []
    for c in reg.get("crops", []):
        cid = c["cropId"]
        crops_list.append({
            "crop_id": cid,
            "display_name": c["englishName"],
            "tamil_name": c["tamilName"],
            "has_healthy_class": bool(c.get("hasHealthyClass", False)),
            "healthy_class": c.get("healthyClass"),
            "disease_classes": [d["originalLabel"] for d in c.get("diseaseClasses", [])],
            "supported_diseases": c.get("originalLabels", []),
            "supported_disease_count": len(c.get("diseaseClasses", [])),
            "total_class_count": c.get("totalClasses", 0),
            "original_class_ids": c.get("originalClassIds", []),
            "preferred_model": "M05",
            "local_inference_available": DISEASE_MESABO_ENABLED,
            "current_screening_provider": "mesabo",
            "validation_status": "EXPERIMENTAL_LOCAL_SCREENING",
            "knowledge_available": cid in knowledge_engine.aliases,
        })

    return {
        "schema_version": "mesabo-m05-v1",
        "provider": DISEASE_AI_PROVIDER,
        "model_id": reg.get("modelId", "M05"),
        "repository": reg.get("repository"),
        "total_crops": len(crops_list),
        "total_classes": reg.get("totalClassificationClasses", 38),
        "total_disease_classes": reg.get("totalDiseaseClasses", 26),
        "total_healthy_classes": reg.get("totalHealthyClasses", 12),
        "crops": crops_list,
        "supported_crops": [c["display_name"] for c in crops_list],
    }


@app.get("/api/v2/disease/knowledge")
def get_knowledge(crop: str, disease: str, language: Optional[str] = "en") -> Dict[str, Any]:
    if language not in ("en", "ta"):
        raise HTTPException(status_code=422, detail="language must be 'en' or 'ta'")
    return knowledge_engine.retrieve(crop_id=crop, disease_name=disease, language=language or "en")


@app.post("/api/v2/disease/predict")
async def predict(
    image: UploadFile = File(...),
    crop: str = Form(...),
    language: Optional[str] = Form("en"),
) -> Dict[str, Any]:
    request_id = str(uuid.uuid4())
    if not crop or not crop.strip():
        raise HTTPException(status_code=422, detail="crop is required")
    if language not in ("en", "ta"):
        raise HTTPException(status_code=422, detail="language must be 'en' or 'ta'")

    raw_bytes = await image.read()
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds maximum allowed size (10 MB)")

    try:
        pil_img = router.validate_image_bytes(raw_bytes)
        if pil_img.width > MAX_IMAGE_DIM or pil_img.height > MAX_IMAGE_DIM:
            raise HTTPException(status_code=422, detail=f"Image dimensions exceed {MAX_IMAGE_DIM}x{MAX_IMAGE_DIM}")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid or corrupted image file")

    acquired = _inference_lock.acquire(timeout=10)
    if not acquired:
        raise HTTPException(status_code=503, detail="Inference service busy; try again shortly")
    try:
        res = router.predict(crop.strip(), raw_bytes)
    finally:
        _inference_lock.release()

    if res["status"] == "UNSUPPORTED_CROP":
        raise HTTPException(status_code=422, detail=res["warnings"][0] if res["warnings"] else "Unsupported crop")

    return {
        "request_id": request_id,
        "status": res["status"],
        "crop_id": res.get("crop_id", res.get("crop")),
        "crop": res["crop"],
        "selected_crop": res.get("selected_crop", res["crop"]),
        "disease": res["disease"],
        "detection_type": res.get("detection_type"),
        "class_index": res["class_index"],
        "model_id": res["model_id"],
        "primary_model_id": res.get("primary_model_id", res["model_id"]),
        "fallback_model_ids": res.get("fallback_model_ids", []),
        "model_version": res["model_version"],
        "raw_model_score": res["raw_model_score"],
        "original_model_score": res.get("original_model_score", res["raw_model_score"]),
        "top_predictions": res["top_predictions"],
        "global_top1": res.get("global_top1"),
        "global_top5": res.get("global_top5", res["top_predictions"]),
        "crop_specific_candidates": res.get("crop_specific_candidates", []),
        "selected_crop_probability_mass": res.get("selected_crop_probability_mass"),
        "crop_mismatch": res.get("crop_mismatch", False),
        "prediction_margin": res.get("prediction_margin"),
        "recognition_method": res.get("recognition_method"),
        "cross_crop_mapping_applied": res.get("cross_crop_mapping_applied", False),
        "compatibility_rule_id": res.get("compatibility_rule_id"),
        "compatible_disease_evidence": res.get("compatible_disease_evidence"),
        "raw_predicted_crop": res.get("raw_predicted_crop"),
        "raw_predicted_disease": res.get("raw_predicted_disease"),
        "candidate_disease": res.get("candidate_disease"),
        "screening_status": res.get("screening_status"),
        "decision_reason": res.get("decision_reason"),
        "compatibility_registry_version": res.get("compatibility_registry_version"),
        "uncertainty_reason": res.get("uncertainty_reason"),
        "model_agreement": res.get("model_agreement"),
        "inference_time_ms": res["inference_time_ms"],
        "uncertainty_status": res["uncertainty_status"],
        "validation_status": res.get("validation_status", "EXPERIMENTAL_LOCAL_SCREENING"),
        "expert_referral_required": res["uncertainty_status"] != "PROVISIONAL_OK",
        "warnings": res["warnings"],
    }


@app.post("/predict")
async def predict_legacy_compat(
    file: Optional[UploadFile] = File(None),
    image: Optional[UploadFile] = File(None),
    crop: Optional[str] = Form("rice"),
    language: Optional[str] = Form("en"),
) -> Dict[str, Any]:
    upload = image or file
    if upload is None:
        raise HTTPException(status_code=422, detail="image or file is required")
    res = await predict(image=upload, crop=crop or "rice", language=language or "en")
    res["prediction"] = res.get("disease")
    res["confidence"] = res.get("raw_model_score")
    return res


@app.post("/api/v2/soil/retrieve-guidance")
def retrieve_soil_guidance(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Hybrid BM25 + E5-small retrieval for soil improvement guidance (with deterministic fallback)."""
    try:
        from models.agricultural_intelligence.retrieval_engine import SoilSemanticRetriever

        if not hasattr(app.state, "soil_retriever"):
            app.state.soil_retriever = SoilSemanticRetriever()
        query = str(payload.get("query") or "")
        language = str(payload.get("language") or "en")
        top_k = int(payload.get("top_k") or 3)
        crop = payload.get("crop")
        topic = payload.get("topic")
        mode = str(payload.get("mode") or "hybrid")
        return app.state.soil_retriever.retrieve(
            query=query,
            language=language,
            top_k=top_k,
            crop=str(crop) if crop else None,
            topic=str(topic) if topic else None,
            mode=mode,
        )
    except Exception:
        return {"used": False, "mode": "deterministic_fallback", "matches": []}
