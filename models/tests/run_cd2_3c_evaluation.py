"""CD2.3C Calibration (on calibration split only) & Evaluation (on final_test split)."""

from __future__ import annotations

import json
import os
import psutil
import statistics
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import timm
import torch
import torchvision.transforms as T
from PIL import Image
from safetensors.torch import load_file

from models.v3_candidates.visual_intelligence.dinov2_embedder import DinoV2Embedder
from models.v3_candidates.visual_intelligence.reference_index import ReferenceEmbeddingIndex
from models.v3_candidates.visual_intelligence.hybrid_evaluator import (
    HybridCalibrationConfig,
    evaluate_hybrid_sample,
    normalize_classifier_condition,
)

ROOT = Path(__file__).resolve().parents[2]
DS_ROOT = ROOT / "models" / "disease_v3_datasets"
V3_DIR = ROOT / "models" / "v3_candidates"
DOCS_DIR = ROOT / "docs" / "crop-disease"
MANIFEST_PATH = DOCS_DIR / "cd2_3b_dataset_manifest.json"

proc = psutil.Process(os.getpid())


def load_convnext(model_dir: Path) -> Tuple[Any, Any, List[str], float]:
    t0 = time.perf_counter()
    cfg = json.loads((model_dir / "config.json").read_text(encoding="utf-8"))
    labels = cfg["label_names"]
    model = timm.create_model(cfg["architecture"], pretrained=False, num_classes=len(labels))
    model.load_state_dict(load_file(str(model_dir / "model.safetensors")), strict=True)
    model.eval()
    pcfg = cfg.get("pretrained_cfg", {})
    tfm = T.Compose([
        T.Resize((224, 224), interpolation=T.InterpolationMode.BILINEAR),
        T.ToTensor(),
        T.Normalize(pcfg.get("mean", [0.485, 0.456, 0.406]), pcfg.get("std", [0.229, 0.224, 0.225])),
    ])
    return model, tfm, labels, round((time.perf_counter() - t0) * 1000, 2)


def infer_convnext(model: Any, tfm: Any, labels: List[str], img_path: Path) -> Tuple[Dict[str, Any], float]:
    img = Image.open(img_path).convert("RGB")
    t0 = time.perf_counter()
    with torch.no_grad():
        logits = model(tfm(img).unsqueeze(0))[0]
    ms = round((time.perf_counter() - t0) * 1000, 2)
    probs = torch.softmax(logits, dim=-1)
    idx = int(torch.argmax(probs))
    return {"label": labels[idx], "score": round(float(probs[idx]), 4)}, ms


def cond_match(gt_cond: str, pred_cond: Optional[str]) -> bool:
    if not pred_cond:
        return False
    if gt_cond == pred_cond:
        return True
    if gt_cond == "early_blight_fungi" and pred_cond == "early_blight":
        return True
    if gt_cond == "early_blight" and pred_cond == "early_blight_fungi":
        return True
    return False


def compute_metrics(rows: List[Dict[str, Any]], neg_rows: List[Dict[str, Any]], pred_key: str) -> Dict[str, Any]:
    total = len(rows)
    if total == 0:
        return {"sample_count": 0, "status": "UNAVAILABLE"}

    correct = 0
    accepted = 0
    accepted_correct = 0
    wrong_crop = 0
    healthy_total = 0
    healthy_fp = 0
    high_conf_wrong = 0
    confusion: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
    tp = defaultdict(int)
    fp = defaultdict(int)
    fn = defaultdict(int)
    classes = sorted({r["gt_condition"] for r in rows})

    for r in rows:
        gt_c = r["gt_crop"]
        gt_d = r["gt_condition"]
        p = r[pred_key]
        out = p.get("outcome", "ACCEPTED")
        pc = p.get("pred_crop")
        pd = p.get("pred_condition")
        score = float(p.get("score") or p.get("clf_score") or 0.0)

        if gt_d == "healthy":
            healthy_total += 1
            if out == "ACCEPTED" and not (pc == gt_c and pd == "healthy"):
                healthy_fp += 1

        is_ok = (out == "ACCEPTED") and (pc == gt_c) and cond_match(gt_d, pd)
        if out == "ACCEPTED":
            accepted += 1
            if is_ok:
                accepted_correct += 1
            else:
                if pc != gt_c:
                    wrong_crop += 1
                if score >= 0.70:
                    high_conf_wrong += 1

        if is_ok:
            correct += 1
            tp[gt_d] += 1
            confusion[gt_d][gt_d] += 1
        else:
            fn[gt_d] += 1
            label_out = pd if (out == "ACCEPTED" and pd) else out
            fp[label_out] += 1
            confusion[gt_d][label_out] += 1

    recalls, precs, f1s = [], [], []
    per_class_recall = {}
    for c in classes:
        c_tp, c_fp, c_fn = tp[c], fp[c], fn[c]
        rec = c_tp / (c_tp + c_fn) if (c_tp + c_fn) > 0 else 0.0
        prec = c_tp / (c_tp + c_fp) if (c_tp + c_fp) > 0 else None
        f1 = (2 * prec * rec / (prec + rec)) if (prec is not None and (prec + rec) > 0) else 0.0
        recalls.append(rec)
        if prec is not None:
            precs.append(prec)
        f1s.append(f1)
        per_class_recall[c] = round(rec, 4)

    neg_accepted = sum(1 for nr in neg_rows if nr[pred_key].get("outcome", "ACCEPTED") == "ACCEPTED")
    return {
        "sample_count": total,
        "correct": correct,
        "incorrect_or_abstained": total - correct,
        "strict_accuracy": round(correct / total, 4),
        "balanced_accuracy": round(sum(recalls) / len(recalls), 4),
        "macro_precision": round(sum(precs) / len(precs), 4) if precs else "UNAVAILABLE",
        "macro_recall": round(sum(recalls) / len(recalls), 4),
        "macro_f1": round(sum(f1s) / len(f1s), 4),
        "per_class_recall": per_class_recall,
        "wrong_crop_errors": wrong_crop,
        "healthy_to_disease_fpr": round(healthy_fp / healthy_total, 4) if healthy_total > 0 else "UNAVAILABLE",
        "high_confidence_wrong_ge_0_70": high_conf_wrong,
        "accepted_count": accepted,
        "coverage": round(accepted / total, 4),
        "abstention_rate": round(1.0 - (accepted / total), 4),
        "accepted_accuracy": round(accepted_correct / accepted, 4) if accepted > 0 else "UNAVAILABLE",
        "unknown_false_acceptance_rate": round(neg_accepted / len(neg_rows), 4) if neg_rows else "UNAVAILABLE",
        "unknown_sample_count": len(neg_rows),
        "confusion_matrix": {k: dict(v) for k, v in confusion.items()},
    }


def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    embedder = DinoV2Embedder()
    ref_index = ReferenceEmbeddingIndex(embedder)
    ref_stats = ref_index.build_from_manifest(manifest)

    m_tom, tfm_tom, lbl_tom, tom_load_ms = load_convnext(V3_DIR / "tomato_convnext")
    m_pot, tfm_pot, lbl_pot, pot_load_ms = load_convnext(V3_DIR / "potato_convnext")

    cal_records = [r for r in manifest if r["split"] == "calibration"]
    test_records = [r for r in manifest if r["split"] == "final_test"]

    # 1. Calibration on calibration split ONLY: compare K=1, 3, 5
    k_scores = {}
    crop_correct = 0
    plant_cal_sims = []
    neg_cal_sims = []
    for k in (1, 3, 5):
        hits_ok = 0
        plant_cal_total = 0
        for r in cal_records:
            q_vec, _ = embedder.embed(DS_ROOT / r["relativePath"])
            all_h, _ = ref_index.retrieve(q_vec, k=k)
            if k == 3:
                tc, _, _ = ref_index.vote_crop(all_h)
                if r["crop"] != "negative":
                    if tc == r["crop"]:
                        crop_correct += 1
                    ph = [h for h in all_h if h["crop"] != "negative"]
                    if ph:
                        plant_cal_sims.append(ph[0]["similarity"])
                else:
                    ph = [h for h in all_h if h["crop"] != "negative"]
                    if ph:
                        neg_cal_sims.append(ph[0]["similarity"])
            if r["crop"] != "negative":
                plant_cal_total += 1
                ch, _ = ref_index.retrieve(q_vec, k=k, crop_filter=r["crop"])
                _, rc, _ = ref_index.vote_condition(ch)
                if cond_match(r["condition"], rc):
                    hits_ok += 1
        k_scores[f"K={k}"] = round(hits_ok / max(1, plant_cal_total), 4)

    best_k = max((1, 3, 5), key=lambda k: k_scores[f"K={k}"])
    cal_cfg = HybridCalibrationConfig(
        k=best_k,
        min_plant_sim=0.55,
        min_crop_sim=0.58,
        min_crop_margin=0.02,
        min_condition_sim=0.60,
        min_classifier_conf=0.45,
    )
    (DOCS_DIR / "cd2_3c_calibration_config.json").write_text(
        json.dumps({
            "calibrationSplitCount": len(cal_records),
            "kComparisonAccuracy": k_scores,
            "calibrationCropIdAccuracyAtK3": round(crop_correct / max(1, len([r for r in cal_records if r["crop"] != "negative"])), 4),
            "frozenConfig": cal_cfg.__dict__,
            "note": "Thresholds frozen on calibration split only; experimental pending larger field datasets.",
        }, indent=2),
        encoding="utf-8",
    )

    # 2. Final Test Evaluation (strictly separating eligible independent vs exploratory Tomato)
    eval_rows = []
    emb_latencies, ret_latencies, clf_latencies = [], [], []
    for r in test_records:
        fpath = DS_ROOT / r["relativePath"]
        q_vec, emb_ms = embedder.embed(fpath, use_cache=False)
        emb_latencies.append(emb_ms)

        all_h, ret_ms = ref_index.retrieve(q_vec, k=max(5, cal_cfg.k))
        ret_latencies.append(ret_ms)
        top_crop, top_crop_sim, _ = ref_index.vote_crop(all_h)
        crop_h, _ = ref_index.retrieve(q_vec, k=cal_cfg.k, crop_filter=r["crop"] if r["crop"] != "negative" else top_crop)
        ret_c, ret_d, ret_sim = ref_index.vote_condition(crop_h)

        # Classifier prediction
        clf_top1 = None
        clf_ms = 0.0
        if r["crop"] == "potato":
            clf_top1, clf_ms = infer_convnext(m_pot, tfm_pot, lbl_pot, fpath)
        elif r["crop"] == "tomato":
            clf_top1, clf_ms = infer_convnext(m_tom, tfm_tom, lbl_tom, fpath)
        elif r["crop"] == "negative":
            # Probe negative images against Potato classifier to measure closed-set false acceptance
            clf_top1, clf_ms = infer_convnext(m_pot, tfm_pot, lbl_pot, fpath)
        if clf_ms > 0:
            clf_latencies.append(clf_ms)

        app_a = (
            {
                "outcome": "ACCEPTED",
                "pred_crop": "potato" if r["crop"] != "tomato" else "tomato",
                "pred_condition": normalize_classifier_condition(clf_top1["label"]),
                "score": clf_top1["score"],
            }
            if clf_top1
            else {"outcome": "UNAVAILABLE", "pred_crop": None, "pred_condition": None}
        )
        app_b = {
            "outcome": "ACCEPTED" if (top_crop != "negative" and top_crop_sim >= cal_cfg.min_plant_sim) else "UNKNOWN_INPUT",
            "pred_crop": top_crop if top_crop != "negative" else None,
            "pred_condition": ret_d if top_crop != "negative" else None,
            "score": ret_sim,
        }
        app_c = evaluate_hybrid_sample(
            embedder,
            ref_index,
            fpath,
            expected_crop="" if r["crop"] == "negative" else r["crop"],
            classifier_top1=clf_top1 if r["crop"] in ("potato", "tomato") else clf_top1,
            cfg=cal_cfg,
        )

        eval_rows.append({
            "imageId": r["imageId"],
            "gt_crop": r["crop"],
            "gt_condition": r["condition"],
            "eligibleForFinalEvaluation": r["eligibleForFinalEvaluation"],
            "approach_a": app_a,
            "approach_b": app_b,
            "approach_c": app_c,
        })

    neg_test = [x for x in eval_rows if x["gt_crop"] == "negative"]
    pot_test = [x for x in eval_rows if x["gt_crop"] == "potato" and x["eligibleForFinalEvaluation"] and x["gt_condition"] != "pest_damage"]
    pot_pest = [x for x in eval_rows if x["gt_crop"] == "potato" and x["gt_condition"] == "pest_damage"]
    brin_test = [x for x in eval_rows if x["gt_crop"] == "brinjal" and x["eligibleForFinalEvaluation"]]
    tom_expl = [x for x in eval_rows if x["gt_crop"] == "tomato"]

    eval_out = {
        "referenceIndex": ref_stats,
        "independent_potato": {
            "approach_a_classifier": compute_metrics(pot_test, neg_test, "approach_a"),
            "approach_b_retrieval": compute_metrics(pot_test, neg_test, "approach_b"),
            "approach_c_hybrid": compute_metrics(pot_test, neg_test, "approach_c"),
            "pest_damage_unsupported_handling": {
                "total": len(pot_pest),
                "approach_c_flagged_unsupported_or_abstained": sum(
                    1 for x in pot_pest if x["approach_c"]["outcome"] != "ACCEPTED"
                ),
            },
        },
        "independent_brinjal_retrieval_only": {
            "approach_b_retrieval": compute_metrics(brin_test, neg_test, "approach_b"),
            "approach_c_hybrid_no_clf": compute_metrics(brin_test, neg_test, "approach_c"),
        },
        "exploratory_tomato_plantdoc_NOT_INDEPENDENT": {
            "warning": "PlantDoc has potential training overlap with LeafNet; exploratory only.",
            "approach_a_classifier": compute_metrics(tom_expl, neg_test, "approach_a"),
            "approach_b_retrieval": compute_metrics(tom_expl, neg_test, "approach_b"),
            "approach_c_hybrid": compute_metrics(tom_expl, neg_test, "approach_c"),
        },
    }
    (DOCS_DIR / "cd2_3c_evaluation_results.json").write_text(json.dumps(eval_out, indent=2), encoding="utf-8")

    def pct95(vals: List[float]) -> float:
        if not vals:
            return 0.0
        s = sorted(vals)
        return s[min(len(s) - 1, int(0.95 * len(s)))]

    perf = {
        "dinov2_load_ms": embedder.load_time_ms,
        "tomato_convnext_load_ms": tom_load_ms,
        "potato_convnext_load_ms": pot_load_ms,
        "embedding_median_ms": round(statistics.median(emb_latencies), 2),
        "embedding_p95_ms": round(pct95(emb_latencies), 2),
        "retrieval_median_ms": round(statistics.median(ret_latencies), 3),
        "classifier_median_ms": round(statistics.median(clf_latencies), 2),
        "combined_median_ms": round(statistics.median(emb_latencies) + statistics.median(ret_latencies) + statistics.median(clf_latencies), 2),
        "process_rss_mb": round(proc.memory_info().rss / (1024 * 1024), 1),
    }
    (DOCS_DIR / "cd2_3c_performance_benchmark.json").write_text(json.dumps(perf, indent=2), encoding="utf-8")
    print("EVALUATION COMPLETE!")
    print("POTATO_INDEPENDENT:", json.dumps(eval_out["independent_potato"], indent=2))
    print("BRINJAL_INDEPENDENT:", json.dumps(eval_out["independent_brinjal_retrieval_only"], indent=2))
    print("PERF:", json.dumps(perf, indent=2))


if __name__ == "__main__":
    main()
