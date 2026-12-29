"""Benchmark Approach A (Original Mesabo), B (Crop-Filtered), and C (Smart Cross-Crop Mapping)."""

from __future__ import annotations

import json
import statistics
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, List

from models.router.crop_router import CropDiseaseRouter
from models.router.disease_mapping_engine import (
    MappingConfig,
    evaluate_smart_disease_mapping,
    load_compatibility_registry,
)

ROOT = Path(__file__).resolve().parents[2]
DOCS_DIR = ROOT / "docs" / "crop-disease"
DS_ROOT = ROOT / "models" / "disease_v3_datasets"
MANIFEST_PATH = DOCS_DIR / "cd2_3b_dataset_manifest.json"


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


def eval_approach_c(
    cached_preds: List[Dict[str, Any]],
    neg_preds: List[Dict[str, Any]],
    reg: Dict[str, Any],
    cfg: MappingConfig,
) -> Dict[str, Any]:
    total = len(cached_preds)
    accepted = 0
    accepted_ok = 0
    overall_ok = 0
    healthy_total = 0
    healthy_fp = 0
    disease_total = 0
    disease_fn_healthy = 0
    wrong_disease = 0

    cc_attempted = 0
    cc_accepted = 0
    cc_correct = 0
    cc_incorrect = 0
    cc_errors = []
    map_latencies = []

    confusion: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
    tp = defaultdict(int)
    fp = defaultdict(int)
    fn = defaultdict(int)
    classes = sorted({x["gt_condition"] for x in cached_preds})

    for item in cached_preds:
        gt_c = item["gt_crop"]
        gt_d = item["gt_condition"]
        all_p = item["all_preds"]

        t0 = time.perf_counter()
        res = evaluate_smart_disease_mapping(
            selected_crop=gt_c,
            all_preds=all_p,
            compatibility_registry=reg,
            config=cfg,
        )
        map_latencies.append((time.perf_counter() - t0) * 1000.0)

        if res["cropMismatch"] and res["recognitionMethod"] != "NATIVE_CROP_CLASSIFICATION":
            cc_attempted += 1

        is_acc = res["uncertaintyStatus"] == "PROVISIONAL_OK" and res["candidateDisease"] is not None
        ok = is_acc and cond_match(gt_d, res["candidateDisease"])

        if gt_d == "healthy":
            healthy_total += 1
            if is_acc and norm_cond(res["candidateDisease"]) != "healthy":
                healthy_fp += 1
        else:
            disease_total += 1
            if is_acc and norm_cond(res["candidateDisease"]) == "healthy":
                disease_fn_healthy += 1

        if res["crossCropMappingApplied"]:
            cc_accepted += 1
            if ok:
                cc_correct += 1
            else:
                cc_incorrect += 1
                cc_errors.append({
                    "imageId": item["imageId"],
                    "gt": f"{gt_c}:{gt_d}",
                    "rawPred": res["rawPredictedDisease"],
                    "rawScore": res["originalModelConfidence"],
                    "mappedTo": res["candidateDisease"],
                    "ruleId": res["compatibilityRuleId"],
                    "compatibleEvidence": res["compatibleDiseaseEvidence"],
                })

        if is_acc:
            accepted += 1
            if ok:
                accepted_ok += 1
                overall_ok += 1
                tp[gt_d] += 1
                confusion[gt_d][gt_d] += 1
            else:
                wrong_disease += 1
                fn[gt_d] += 1
                p_lbl = norm_cond(res["candidateDisease"])
                fp[p_lbl] += 1
                confusion[gt_d][p_lbl] += 1
        else:
            fn[gt_d] += 1
            confusion[gt_d][res["decisionReason"]] += 1

    neg_accepted = 0
    for nr in neg_preds:
        r_neg = evaluate_smart_disease_mapping(
            selected_crop="potato",
            all_preds=nr["all_preds"],
            compatibility_registry=reg,
            config=cfg,
        )
        if r_neg["uncertaintyStatus"] == "PROVISIONAL_OK":
            neg_accepted += 1

    per_class = {}
    for c in classes:
        c_tp, c_fp, c_fn = tp[c], fp[c], fn[c]
        prec = round(c_tp / (c_tp + c_fp), 4) if (c_tp + c_fp) > 0 else 0.0
        rec = round(c_tp / (c_tp + c_fn), 4) if (c_tp + c_fn) > 0 else 0.0
        per_class[c] = {"precision": prec, "recall": rec}

    return {
        "total_images": total,
        "correct_predictions": overall_ok,
        "accepted_predictions": accepted,
        "correct_accepted": accepted_ok,
        "incorrect_accepted": accepted - accepted_ok,
        "overall_correct_rate": round(overall_ok / max(1, total), 4),
        "accepted_accuracy": round(accepted_ok / max(1, accepted), 4) if accepted else 0.0,
        "coverage": round(accepted / max(1, total), 4),
        "abstention_rate": round((total - accepted) / max(1, total), 4),
        "healthy_to_disease_fpr": round(healthy_fp / max(1, healthy_total), 4) if healthy_total else 0.0,
        "disease_to_healthy_fnr": round(disease_fn_healthy / max(1, disease_total), 4) if disease_total else 0.0,
        "wrong_disease_rate": round(wrong_disease / max(1, total), 4),
        "per_class": per_class,
        "confusion_matrix": {k: dict(v) for k, v in confusion.items()},
        "unknown_input_false_acceptance": f"{neg_accepted}/{len(neg_preds)}",
        "cross_crop_mapping": {
            "attempted": cc_attempted,
            "accepted": cc_accepted,
            "correct": cc_correct,
            "incorrect": cc_incorrect,
            "errors": cc_errors,
        },
        "mapping_latency_median_ms": round(statistics.median(map_latencies), 4) if map_latencies else 0.0,
    }


def main() -> None:
    router = CropDiseaseRouter()
    reg = load_compatibility_registry()
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    # Run Mesabo ONCE per image across calibration and final_test
    cal_pot = []
    cal_neg = []
    ft_pot_ver = []
    ft_pot_amb = []
    ft_tom_expl = []
    ft_neg = []
    inf_latencies = []

    for r in manifest:
        if r["split"] not in ("calibration", "final_test"):
            continue
        if r["crop"] not in ("potato", "tomato", "negative"):
            continue
        raw_bytes = (DS_ROOT / r["relativePath"]).read_bytes()
        img = router.validate_image_bytes(raw_bytes)
        all_p, inf_ms = router._run_full_probs("M05", img)
        inf_latencies.append(inf_ms)
        item = {
            "imageId": r["imageId"],
            "gt_crop": r["crop"],
            "gt_condition": r["condition"],
            "all_preds": all_p,
        }
        if r["split"] == "calibration":
            if r["crop"] == "potato" and r["condition"] in ("healthy", "late_blight"):
                cal_pot.append(item)
            elif r["crop"] == "negative":
                cal_neg.append(item)
        else:
            if r["crop"] == "potato" and r["condition"] in ("healthy", "late_blight"):
                ft_pot_ver.append(item)
            elif r["crop"] == "potato" and r["condition"] == "early_blight_fungi":
                ft_pot_amb.append(item)
            elif r["crop"] == "tomato":
                ft_tom_expl.append(item)
            elif r["crop"] == "negative":
                ft_neg.append(item)

    # 1. Threshold & aggregation sweep on calibration Potato verified (n=39)
    sweep_results = []
    for strat in ("max", "sum"):
        for min_ev in (0.40, 0.45, 0.50, 0.55):
            for min_margin in (0.10, 0.12, 0.15):
                cfg = MappingConfig(
                    cross_crop_enabled=True,
                    aggregation_strategy=strat,
                    min_compatible_evidence=min_ev,
                    min_mapping_margin=min_margin,
                    max_incompatible_evidence=0.45,
                )
                m = eval_approach_c(cal_pot, cal_neg, reg, cfg)
                sweep_results.append({
                    "strategy": strat,
                    "min_compatible_evidence": min_ev,
                    "min_mapping_margin": min_margin,
                    "overall_correct_rate": m["overall_correct_rate"],
                    "accepted_accuracy": m["accepted_accuracy"],
                    "coverage": m["coverage"],
                    "healthy_to_disease_fpr": m["healthy_to_disease_fpr"],
                    "cc_correct": m["cross_crop_mapping"]["correct"],
                    "cc_incorrect": m["cross_crop_mapping"]["incorrect"],
                })

    # Select best balanced config on calibration (maximize overall_correct_rate while keeping healthy_to_disease_fpr <= 0.10 and cc_incorrect <= 1)
    best = max(
        sweep_results,
        key=lambda x: (
            1 if x["healthy_to_disease_fpr"] <= 0.10 else 0,
            x["overall_correct_rate"],
            x["accepted_accuracy"],
            -x["cc_incorrect"],
        ),
    )
    frozen_cfg = MappingConfig(
        cross_crop_enabled=True,
        aggregation_strategy=best["strategy"],
        min_compatible_evidence=best["min_compatible_evidence"],
        min_mapping_margin=best["min_mapping_margin"],
        max_incompatible_evidence=0.45,
    )
    (DOCS_DIR / "smart_disease_mapping_thresholds.json").write_text(
        json.dumps({"calibrationSampleCount": len(cal_pot), "selectedConfig": frozen_cfg.__dict__, "sweepResults": sweep_results[:12]}, indent=2),
        encoding="utf-8",
    )

    # 2. Evaluate Approach B (cross_crop_enabled=False) and Approach C (frozen_cfg) on final_test
    cfg_b = MappingConfig(cross_crop_enabled=False)
    pot_b = eval_approach_c(ft_pot_ver, ft_neg, reg, cfg_b)
    pot_c = eval_approach_c(ft_pot_ver, ft_neg, reg, frozen_cfg)
    amb_b = eval_approach_c(ft_pot_amb, ft_neg, reg, cfg_b)
    amb_c = eval_approach_c(ft_pot_amb, ft_neg, reg, frozen_cfg)
    tom_b = eval_approach_c(ft_tom_expl, ft_neg, reg, cfg_b)
    tom_c = eval_approach_c(ft_tom_expl, ft_neg, reg, frozen_cfg)

    baseline_a = json.loads((DOCS_DIR / "mesabo_validation_results.json").read_text(encoding="utf-8"))

    bench = {
        "inference_latency_median_ms": round(statistics.median(inf_latencies), 2),
        "potato_verified_healthy_and_late_blight": {
            "sample_count": len(ft_pot_ver),
            "approach_a_original_mesabo": baseline_a["potato_verified_labels_healthy_and_late_blight"]["original_top1"],
            "approach_b_native_crop_filtering": pot_b,
            "approach_c_smart_cross_crop_mapping": pot_c,
        },
        "potato_ambiguous_fungi_separate": {
            "sample_count": len(ft_pot_amb),
            "approach_b_native_crop_filtering": amb_b,
            "approach_c_smart_cross_crop_mapping": amb_c,
        },
        "tomato_exploratory_plantdoc_separate": {
            "sample_count": len(ft_tom_expl),
            "approach_b_native_crop_filtering": tom_b,
            "approach_c_smart_cross_crop_mapping": tom_c,
        },
    }
    (DOCS_DIR / "smart_disease_mapping_benchmark.json").write_text(json.dumps(bench, indent=2), encoding="utf-8")

    err_analysis = {
        "potato_verified_cross_crop_errors": pot_c["cross_crop_mapping"]["errors"],
        "potato_ambiguous_cross_crop_errors": amb_c["cross_crop_mapping"]["errors"],
        "tomato_exploratory_cross_crop_errors": tom_c["cross_crop_mapping"]["errors"],
    }
    (DOCS_DIR / "smart_disease_mapping_error_analysis.json").write_text(json.dumps(err_analysis, indent=2), encoding="utf-8")

    print("SMART MAPPING BENCHMARK COMPLETE!")
    print("Frozen config:", frozen_cfg)
    print("Potato Verified B:", pot_b["overall_correct_rate"], "acc:", pot_b["accepted_accuracy"], "cov:", pot_b["coverage"], "fpr:", pot_b["healthy_to_disease_fpr"])
    print("Potato Verified C:", pot_c["overall_correct_rate"], "acc:", pot_c["accepted_accuracy"], "cov:", pot_c["coverage"], "fpr:", pot_c["healthy_to_disease_fpr"], "CC:", pot_c["cross_crop_mapping"])


if __name__ == "__main__":
    main()
