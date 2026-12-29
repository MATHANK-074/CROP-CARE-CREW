"""Mesabo ResNet-50 (M05) Restoration Validation & Before/After Benchmark."""

from __future__ import annotations

import io
import json
import os
import statistics
import time
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List

import psutil
from PIL import Image

from models.router.crop_router import (
    CropDiseaseRouter,
    DISEASE_CROSS_CROP_AGGREGATION_ENABLED,
    DISEASE_DINOV2_VERIFICATION_ENABLED,
    MESABO_SUPPORTED_CROPS,
    experimental_cross_crop_disease_evidence,
)

ROOT = Path(__file__).resolve().parents[2]
DOCS_DIR = ROOT / "docs" / "crop-disease"
DS_ROOT = ROOT / "models" / "disease_v3_datasets"
MANIFEST_PATH = DOCS_DIR / "cd2_3b_dataset_manifest.json"
proc = psutil.Process(os.getpid())


def norm_cond(label: str) -> str:
    low = (label or "").lower()
    if "___" in low:
        low = low.split("___", 1)[1]
    if "early_blight" in low:
        return "early_blight"
    if "late_blight" in low:
        return "late_blight"
    if "bacterial_spot" in low:
        return "bacterial_spot"
    if "healthy" in low:
        return "healthy"
    return low


def cond_match(gt_cond: str, pred_label: str | None) -> bool:
    if not pred_label:
        return False
    pc = norm_cond(pred_label)
    if gt_cond == pc:
        return True
    if gt_cond == "early_blight_fungi" and pc == "early_blight":
        return True
    return False


def eval_cohort(
    router: CropDiseaseRouter,
    records: List[Dict[str, Any]],
    neg_records: List[Dict[str, Any]],
) -> Dict[str, Any]:
    total = len(records)
    orig_strict_ok = 0
    orig_disease_only_ok = 0
    orig_wrong_crop = 0
    orig_healthy_total = 0
    orig_healthy_fp = 0

    filt_accepted = 0
    filt_accepted_ok = 0
    filt_overall_ok = 0
    filt_wrong_crop = 0
    filt_healthy_fp = 0
    latencies = []

    for r in records:
        raw_bytes = (DS_ROOT / r["relativePath"]).read_bytes()
        img = router.validate_image_bytes(raw_bytes)
        all_preds, inf_ms = router._run_full_probs("M05", img)
        latencies.append(inf_ms)

        g1 = all_preds[0]
        g1_crop = router.extract_predicted_crop("M05", g1["disease"])
        if g1_crop != r["crop"]:
            orig_wrong_crop += 1
        if cond_match(r["condition"], g1["disease"]):
            orig_disease_only_ok += 1
            if g1_crop == r["crop"]:
                orig_strict_ok += 1
        if r["condition"] == "healthy":
            orig_healthy_total += 1
            if not (g1_crop == r["crop"] and norm_cond(g1["disease"]) == "healthy"):
                orig_healthy_fp += 1

        res = router.predict(r["crop"], raw_bytes)
        if res["status"] == "SUCCESS" and res["uncertainty_status"] == "PROVISIONAL_OK" and res["disease"]:
            filt_accepted += 1
            if cond_match(r["condition"], res["disease"]):
                filt_accepted_ok += 1
                filt_overall_ok += 1
            if r["condition"] == "healthy" and norm_cond(res["disease"]) != "healthy":
                filt_healthy_fp += 1
        elif res["status"] == "CROP_MISMATCH":
            filt_wrong_crop += 1

    neg_accepted = 0
    for nr in neg_records:
        raw_bytes = (DS_ROOT / nr["relativePath"]).read_bytes()
        res = router.predict("potato", raw_bytes)
        if res["status"] == "SUCCESS" and res["uncertainty_status"] == "PROVISIONAL_OK":
            neg_accepted += 1

    return {
        "sample_count": total,
        "original_top1": {
            "strict_crop_and_disease_accuracy": round(orig_strict_ok / max(1, total), 4),
            "disease_name_only_accuracy": round(orig_disease_only_ok / max(1, total), 4),
            "wrong_crop_errors": orig_wrong_crop,
            "healthy_to_disease_errors": orig_healthy_fp,
            "healthy_to_disease_fpr": round(orig_healthy_fp / max(1, orig_healthy_total), 4) if orig_healthy_total else 0.0,
        },
        "crop_filtered": {
            "accepted_count": filt_accepted,
            "abstained_count": total - filt_accepted,
            "abstention_rate": round((total - filt_accepted) / max(1, total), 4),
            "accepted_accuracy": round(filt_accepted_ok / max(1, filt_accepted), 4) if filt_accepted else 0.0,
            "overall_correct_rate": round(filt_overall_ok / max(1, total), 4),
            "crop_mismatch_rejected_count": filt_wrong_crop,
            "healthy_to_disease_errors": filt_healthy_fp,
            "healthy_to_disease_fpr": round(filt_healthy_fp / max(1, orig_healthy_total), 4) if orig_healthy_total else 0.0,
            "negative_false_acceptance_on_potato": f"{neg_accepted}/{len(neg_records)}",
        },
        "cpu_latency_ms": {
            "median": round(statistics.median(latencies), 2) if latencies else 0.0,
            "p95": round(sorted(latencies)[min(len(latencies) - 1, int(0.95 * len(latencies)))], 2) if latencies else 0.0,
        },
    }


def main() -> None:
    assert DISEASE_DINOV2_VERIFICATION_ENABLED is False
    assert DISEASE_CROSS_CROP_AGGREGATION_ENABLED is False

    router = CropDiseaseRouter()
    model, _, labels = router._load_model("M05")
    assert len(labels) == 38
    assert len(MESABO_SUPPORTED_CROPS) == 14
    assert list(router._loaded_cache.keys()) == ["M05"], "Only M05 should be loaded in default mode"

    # Unit checks: unsupported crop, corrupted image, low-quality dark image
    unsup = router.predict("brinjal", b"dummy")
    assert unsup["status"] == "INVALID_IMAGE"
    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(0, 0, 0)).save(buf, format="JPEG")
    dark_res = router.predict("potato", buf.getvalue())
    assert dark_res["uncertainty_status"] == "UNCERTAIN_PREDICTION"
    assert dark_res["uncertainty_reason"] == "LOW_IMAGE_QUALITY"
    unsup2 = router.predict("brinjal", buf.getvalue())
    assert unsup2["status"] == "UNSUPPORTED_CROP"

    # Experimental cross-crop function check (isolated, disabled by default)
    all_preds, _ = router._run_full_probs("M05", Image.open(io.BytesIO(buf.getvalue())))
    exp = experimental_cross_crop_disease_evidence(all_preds)
    assert exp["enabled"] is False
    assert "black_rot" in exp["incompatible_mappings_excluded"]

    # Benchmark on existing local development images (no new downloads)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ft = [r for r in manifest if r["split"] == "final_test"]
    pot_verified = [r for r in ft if r["crop"] == "potato" and r["condition"] in ("healthy", "late_blight")]
    pot_ambiguous = [r for r in ft if r["crop"] == "potato" and r["condition"] == "early_blight_fungi"]
    tom_expl = [r for r in ft if r["crop"] == "tomato"]
    neg_ft = [r for r in ft if r["crop"] == "negative"]

    results = {
        "model": "M05 (mesabo/agri-plant-disease-resnet50)",
        "loadedModelsInMemory": list(router._loaded_cache.keys()),
        "supportedCropsCount": len(MESABO_SUPPORTED_CROPS),
        "totalClasses": len(labels),
        "note": "Historical CD2.3B development images; NOT fresh independent validation.",
        "potato_verified_labels_healthy_and_late_blight": eval_cohort(router, pot_verified, neg_ft),
        "potato_ambiguous_fungi_label_separate": eval_cohort(router, pot_ambiguous, neg_ft),
        "tomato_exploratory_plantdoc_separate": eval_cohort(router, tom_expl, neg_ft),
        "process_rss_mb": round(proc.memory_info().rss / (1024 * 1024), 1),
    }
    (DOCS_DIR / "mesabo_validation_results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    print("PASS: All Mesabo restoration validation tests passed.")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
