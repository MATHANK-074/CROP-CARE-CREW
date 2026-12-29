"""Focused 20-Case Regression Suite for Smart Cross-Crop Disease Recognition Engine."""

from __future__ import annotations

import io
import json
from pathlib import Path
from typing import Dict, List

from PIL import Image

from models.knowledge.knowledge_engine import KnowledgeEngine
from models.router.crop_router import CropDiseaseRouter
from models.router.disease_mapping_engine import (
    MappingConfig,
    evaluate_smart_disease_mapping,
    load_compatibility_registry,
)

ROOT = Path(__file__).resolve().parents[2]


def make_preds(scores: Dict[str, float]) -> List[Dict]:
    items = [
        {"class_index": i, "disease": lbl, "raw_score": sc}
        for i, (lbl, sc) in enumerate(scores.items())
    ]
    items.sort(key=lambda x: x["raw_score"], reverse=True)
    return items


def run_all_tests() -> None:
    reg = load_compatibility_registry()
    cfg_on = MappingConfig(cross_crop_enabled=True, aggregation_strategy="max", min_compatible_evidence=0.40, min_mapping_margin=0.10, max_incompatible_evidence=0.45)
    cfg_off = MappingConfig(cross_crop_enabled=False)

    # 1. Tomato Early Blight -> Potato Early Blight compatibility
    p1 = make_preds({"Tomato___Early_blight": 0.62, "Potato___Early_blight": 0.14, "Potato___Late_blight": 0.05, "Potato___healthy": 0.02, "Tomato___Late_blight": 0.10})
    r1 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p1, compatibility_registry=reg, config=cfg_on)
    assert r1["recognitionMethod"] == "COMPATIBLE_CROSS_CROP_MAPPING"
    assert r1["candidateDisease"] == "Potato___Early_blight"
    assert r1["compatibilityRuleId"] == "RULE_EB_TOM_TO_POT"

    # 2. Potato Early Blight -> Tomato Early Blight compatibility
    p2 = make_preds({"Potato___Early_blight": 0.65, "Tomato___Early_blight": 0.12, "Tomato___Late_blight": 0.08, "Tomato___healthy": 0.03})
    r2 = evaluate_smart_disease_mapping(selected_crop="tomato", all_preds=p2, compatibility_registry=reg, config=cfg_on)
    assert r2["recognitionMethod"] == "COMPATIBLE_CROSS_CROP_MAPPING"
    assert r2["candidateDisease"] == "Tomato___Early_blight"
    assert r2["compatibilityRuleId"] == "RULE_EB_POT_TO_TOM"

    # 3. Tomato Late Blight -> Potato Late Blight compatibility
    p3 = make_preds({"Tomato___Late_blight": 0.64, "Potato___Late_blight": 0.12, "Potato___Early_blight": 0.04, "Potato___healthy": 0.02})
    r3 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p3, compatibility_registry=reg, config=cfg_on)
    assert r3["recognitionMethod"] == "COMPATIBLE_CROSS_CROP_MAPPING"
    assert r3["candidateDisease"] == "Potato___Late_blight"
    assert r3["compatibilityRuleId"] == "RULE_LB_TOM_TO_POT"

    # 4. Potato Late Blight -> Tomato Late Blight compatibility
    p4 = make_preds({"Potato___Late_blight": 0.61, "Tomato___Late_blight": 0.15, "Tomato___Early_blight": 0.05, "Tomato___healthy": 0.03})
    r4 = evaluate_smart_disease_mapping(selected_crop="tomato", all_preds=p4, compatibility_registry=reg, config=cfg_on)
    assert r4["recognitionMethod"] == "COMPATIBLE_CROSS_CROP_MAPPING"
    assert r4["candidateDisease"] == "Tomato___Late_blight"
    assert r4["compatibilityRuleId"] == "RULE_LB_POT_TO_TOM"

    # 5. Apple Black Rot -> Grape Black Rot rejection
    p5 = make_preds({"Apple___Black_rot": 0.78, "Grape___Black_rot": 0.05, "Grape___healthy": 0.02})
    r5 = evaluate_smart_disease_mapping(selected_crop="grape", all_preds=p5, compatibility_registry=reg, config=cfg_on)
    assert r5["crossCropMappingApplied"] is False
    assert r5["uncertaintyStatus"] != "PROVISIONAL_OK"

    # 6. Unrelated disease mapping rejection (Tomato Mosaic Virus -> Potato)
    p6 = make_preds({"Tomato___Tomato_mosaic_virus": 0.75, "Potato___Early_blight": 0.05, "Potato___healthy": 0.05})
    r6 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p6, compatibility_registry=reg, config=cfg_on)
    assert r6["crossCropMappingApplied"] is False
    assert r6["candidateDisease"] is None

    # 7. Cross-crop healthy mapping rejection (Tomato healthy -> Potato healthy)
    p7 = make_preds({"Tomato___healthy": 0.82, "Potato___healthy": 0.08, "Potato___Late_blight": 0.02})
    r7 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p7, compatibility_registry=reg, config=cfg_on)
    assert r7["crossCropMappingApplied"] is False
    assert r7["candidateDisease"] is None

    # 8. Weak disease evidence rejection
    p8 = make_preds({"Tomato___Early_blight": 0.28, "Potato___Early_blight": 0.10, "Potato___Late_blight": 0.10, "Potato___healthy": 0.10})
    r8 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p8, compatibility_registry=reg, config=cfg_on)
    assert r8["uncertaintyStatus"] == "UNCERTAIN_PREDICTION"
    assert r8["candidateDisease"] is None

    # 9. Conflicting disease evidence rejection (strong native Late Blight vs mapped Early Blight)
    p9 = make_preds({"Tomato___Early_blight": 0.48, "Potato___Late_blight": 0.30, "Potato___Early_blight": 0.05, "Potato___healthy": 0.02})
    r9 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p9, compatibility_registry=reg, config=cfg_on)
    assert r9["crossCropMappingApplied"] is False

    # 10. Original probability preservation & 11. No probability double-counting
    p10 = make_preds({"Tomato___Early_blight": 0.55, "Potato___Early_blight": 0.20, "Tomato___Late_blight": 0.10, "Potato___Late_blight": 0.05, "Potato___healthy": 0.10})
    cfg_sum = MappingConfig(cross_crop_enabled=True, aggregation_strategy="sum")
    r10 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p10, compatibility_registry=reg, config=cfg_sum)
    assert r10["originalModelConfidence"] == 0.55
    assert r10["compatibleDiseaseEvidence"] == 0.75
    assert r10["compatibleConceptScores"]["early_blight"] == 0.75

    # 12. Invalid image rejection via router
    router = CropDiseaseRouter()
    inv = router.predict("potato", b"not_an_image")
    assert inv["status"] == "INVALID_IMAGE"

    # 13. Native prediction preservation
    p13 = make_preds({"Potato___Late_blight": 0.72, "Potato___Early_blight": 0.10, "Potato___healthy": 0.05})
    r13 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p13, compatibility_registry=reg, config=cfg_on)
    assert r13["recognitionMethod"] == "NATIVE_CROP_CLASSIFICATION"
    assert r13["crossCropMappingApplied"] is False
    assert r13["candidateDisease"] == "Potato___Late_blight"

    # 14. Feature flag disabled behavior & 15. Experimental feature flag enabled behavior
    r14 = evaluate_smart_disease_mapping(selected_crop="potato", all_preds=p1, compatibility_registry=reg, config=cfg_off)
    assert r14["crossCropMappingApplied"] is False
    assert r14["candidateDisease"] is None
    assert r1["crossCropMappingApplied"] is True

    # 16. Correct selected-crop advisory lookup
    ke = KnowledgeEngine()
    adv = ke.retrieve(crop_id="potato", disease_name=r1["candidateDisease"], language="en")
    assert adv["disease_information"]["disease_id"].startswith("potato")

    # 17. Unsupported crop handling
    r17 = evaluate_smart_disease_mapping(selected_crop="brinjal", all_preds=p1, compatibility_registry=reg, config=cfg_on)
    assert r17["screeningStatus"] == "unsupported_crop"

    # 18. Raw prediction preservation
    assert r1["rawPredictedCrop"] == "tomato"
    assert r1["rawPredictedDisease"] == "Tomato___Early_blight"
    assert r1["selectedCrop"] == "potato"

    # 19 & 20. Router end-to-end + backend response compatibility
    buf = io.BytesIO()
    Image.new("RGB", (224, 224), color=(50, 120, 40)).save(buf, format="JPEG")
    res_router = router.predict("potato", buf.getvalue())
    for k in ("selected_crop", "raw_predicted_crop", "raw_predicted_disease", "recognition_method", "cross_crop_mapping_applied", "compatibility_registry_version"):
        assert k in res_router, f"Missing key {k}"

    print("PASS: All 20 Smart Cross-Crop Disease Mapping regression tests passed.")


if __name__ == "__main__":
    run_all_tests()
