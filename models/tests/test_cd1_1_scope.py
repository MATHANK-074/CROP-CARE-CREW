"""Targeted verification for CD1.1 Crop Disease AI V3 Scope Migration."""

from __future__ import annotations

import json
from pathlib import Path
from models.router.crop_router import CropDiseaseRouter

MODELS_ROOT = Path(__file__).resolve().parents[1]


def run() -> None:
    reg = json.loads((MODELS_ROOT / "disease_v3_crop_registry.json").read_text(encoding="utf-8"))
    approved = reg["approvedCrops"]
    assert len(approved) == 6
    ids = {c["cropId"] for c in approved}
    assert ids == {"tomato", "potato", "chilli", "brinjal", "okra", "cassava"}

    # Check Chilli, Brinjal, Okra, Cassava are NOT falsely marked locally inference-ready
    for c in approved:
        assert c["localInferenceAvailable"] is False
        if c["cropId"] in ("chilli", "brinjal", "okra", "cassava"):
            assert c["modelReadiness"] == "NOT_TRAINED"

    # Check active model registry excludes M06-M09 and retired M01-M03, M11
    mreg = json.loads((MODELS_ROOT / "model_registry.json").read_text(encoding="utf-8"))
    active_ids = {m["model_id"] for m in mreg["models"]}
    assert active_ids == {"M04", "M05", "M12"}

    arch = json.loads((MODELS_ROOT / "model_registry_archived.json").read_text(encoding="utf-8"))
    arch_ids = {m["model_id"] for m in arch["archivedModels"]}
    assert {"M01", "M02", "M03", "M06", "M07", "M08", "M09", "M11"}.issubset(arch_ids)

    # Check router behavior
    router = CropDiseaseRouter()
    assert router.enable_m05_gatekeeper is False
    assert "M01" in router.disabled_models
    assert "M02" in router.disabled_models
    assert "M03" in router.disabled_models
    assert "M11" in router.disabled_models

    # Removed crops rejected
    for removed in ("onion", "garlic", "carrot", "turmeric"):
        mid, warns = router.select_model_for_crop(removed)
        assert mid is None, f"Removed crop {removed} must not route to a model"

    # Chilli, Brinjal, Okra, Cassava must NOT route to unvalidated local models
    for not_ready in ("chilli", "brinjal", "okra", "cassava"):
        mid, warns = router.select_model_for_crop(not_ready)
        assert mid is None, f"{not_ready} must not be declared locally supported"

    # Tomato & Potato retain benchmark candidates
    assert router.select_model_for_crop("tomato")[0] in ("M04", "M05")
    assert router.select_model_for_crop("potato")[0] == "M12"

    print("PASS: All CD1.1 Python registry & router checks passed.")


if __name__ == "__main__":
    run()
