"""CD2.3A Strict Crop+Disease Benchmark Scorer (no model inference required)."""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[2]
IN_JSON = ROOT / "docs" / "crop-disease" / "cd2_2_benchmark_results.json"
OUT_JSON = ROOT / "docs" / "crop-disease" / "cd2_3a_corrected_benchmark_results.json"

MODEL_DECLARED_CROP = {
    "V3-M01_tomato_224": "tomato",
    "V3-M01_tomato_288": "tomato",
    "V3-M02_potato_224": "potato",
    "V3-M02_potato_288": "potato",
}

GT_MAP = {
    "potato_late_blight": ("potato", "late_blight"),
    "potato_early_blight": ("potato", "early_blight"),
    "potato_healthy": ("potato", "healthy"),
    "tomato_late_blight": ("tomato", "late_blight"),
    "tomato_early_blight": ("tomato", "early_blight"),
    "tomato_healthy": ("tomato", "healthy"),
}


def parse_prediction_crop_and_disease(model_key: str, raw_label: str) -> Tuple[str, str]:
    """Resolve canonical (crop, disease) using declared crop scope or multi-crop prefix."""
    lbl = (raw_label or "").strip()
    low = lbl.lower()

    if model_key in MODEL_DECLARED_CROP:
        crop = MODEL_DECLARED_CROP[model_key]
        disease = low.replace(" ", "_")
        return crop, disease

    # Multi-crop models (M04 uses '__', M05 uses '___')
    for sep in ("___", "__"):
        if sep in low:
            prefix, rest = low.split(sep, 1)
            crop = prefix.split("_")[0].strip()
            if crop in ("corn", "corn_(maize)"):
                crop = "maize"
            disease = rest.strip().replace(" ", "_")
            return crop, disease

    return "unknown", low.replace(" ", "_")


def score_predictions(
    records: List[Dict[str, Any]],
    model_key: str,
    target_crop: str,
    confidence_threshold: float = 0.45,
) -> Dict[str, Any]:
    """Strictly require BOTH crop and disease to match ground truth."""
    crop_records = [r for r in records if r["ground_truth"] in GT_MAP and GT_MAP[r["ground_truth"]][0] == target_crop]
    neg_records = [r for r in records if r["ground_truth"].startswith("negative_")]

    classes = sorted({f"{GT_MAP[r['ground_truth']][0]}:{GT_MAP[r['ground_truth']][1]}" for r in crop_records})
    confusion: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))

    correct = 0
    wrong_crop_errors = 0
    unsupported_class_errors = 0
    high_conf_wrong = 0
    accepted_total = 0
    accepted_correct = 0
    healthy_total = 0
    healthy_fp = 0

    tp = defaultdict(int)
    fp = defaultdict(int)
    fn = defaultdict(int)

    for r in crop_records:
        gt_crop, gt_dis = GT_MAP[r["ground_truth"]]
        gt_key = f"{gt_crop}:{gt_dis}"
        top1 = r["preds"][model_key]["top1"]
        pred_crop, pred_dis = parse_prediction_crop_and_disease(model_key, top1["label"])
        pred_key = f"{pred_crop}:{pred_dis}"
        score = float(top1["score"])

        confusion[gt_key][pred_key] += 1

        if gt_dis == "healthy":
            healthy_total += 1
            if not (pred_crop == gt_crop and pred_dis == "healthy"):
                healthy_fp += 1

        is_match = (pred_crop == gt_crop) and (pred_dis == gt_dis)
        if is_match:
            correct += 1
            tp[gt_key] += 1
        else:
            fn[gt_key] += 1
            fp[pred_key] += 1
            if pred_crop != gt_crop:
                wrong_crop_errors += 1
            if pred_key not in classes:
                unsupported_class_errors += 1
            if score >= 0.70:
                high_conf_wrong += 1

        if score >= confidence_threshold:
            accepted_total += 1
            if is_match:
                accepted_correct += 1

    per_class = {}
    recalls = []
    f1s = []
    precisions = []
    for c in classes:
        c_tp = tp[c]
        c_fp = fp[c]
        c_fn = fn[c]
        prec = c_tp / (c_tp + c_fp) if (c_tp + c_fp) > 0 else None
        rec = c_tp / (c_tp + c_fn) if (c_tp + c_fn) > 0 else None
        f1 = (2 * prec * rec / (prec + rec)) if (prec is not None and rec is not None and (prec + rec) > 0) else (0.0 if (c_tp + c_fn) > 0 else None)
        per_class[c] = {
            "precision": round(prec, 4) if prec is not None else "UNAVAILABLE",
            "recall": round(rec, 4) if rec is not None else "UNAVAILABLE",
            "f1": round(f1, 4) if f1 is not None else "UNAVAILABLE",
            "support": c_tp + c_fn,
        }
        if prec is not None:
            precisions.append(prec)
        if rec is not None:
            recalls.append(rec)
        if f1 is not None:
            f1s.append(f1)

    unknown_accepted = sum(1 for r in neg_records if float(r["preds"][model_key]["top1"]["score"]) >= confidence_threshold)

    return {
        "sample_count": len(crop_records),
        "threshold_status": "EXPERIMENTAL_UNCALIBRATED",
        "overall_accuracy": round(correct / len(crop_records), 4) if crop_records else "UNAVAILABLE",
        "balanced_accuracy": round(sum(recalls) / len(recalls), 4) if recalls else "UNAVAILABLE",
        "macro_precision": round(sum(precisions) / len(precisions), 4) if precisions else "UNAVAILABLE",
        "macro_recall": round(sum(recalls) / len(recalls), 4) if recalls else "UNAVAILABLE",
        "macro_f1": round(sum(f1s) / len(f1s), 4) if f1s else "UNAVAILABLE",
        "healthy_to_disease_fpr": round(healthy_fp / healthy_total, 4) if healthy_total > 0 else "UNAVAILABLE",
        "wrong_crop_errors": wrong_crop_errors,
        "unsupported_class_errors": unsupported_class_errors,
        "high_confidence_wrong_ge_0_70": high_conf_wrong,
        "coverage_at_0_45": round(accepted_total / len(crop_records), 4) if crop_records else "UNAVAILABLE",
        "accepted_accuracy_at_0_45": round(accepted_correct / accepted_total, 4) if accepted_total > 0 else "UNAVAILABLE",
        "unknown_image_false_acceptance_at_0_45": round(unknown_accepted / len(neg_records), 4) if neg_records else "UNAVAILABLE",
        "per_class": per_class,
        "confusion_matrix": {k: dict(v) for k, v in confusion.items()},
    }


def main() -> None:
    raw = json.loads(IN_JSON.read_text(encoding="utf-8"))
    recs = raw["independent_predictions"]
    out = {
        "source_benchmark": "docs/crop-disease/cd2_2_benchmark_results.json",
        "scoring_policy": "STRICT_CROP_AND_DISEASE_MATCH_REQUIRED",
        "potato_strict": {
            mk: score_predictions(recs, mk, "potato")
            for mk in ("V3-M02_potato_224", "V3-M02_potato_288", "M04_agromind_512", "M05_mesabo_224")
        },
        "tomato_strict": {
            mk: score_predictions(recs, mk, "tomato")
            for mk in ("V3-M01_tomato_224", "V3-M01_tomato_288", "M04_agromind_512", "M05_mesabo_224")
        },
    }
    OUT_JSON.write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
