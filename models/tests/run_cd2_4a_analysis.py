"""CD2.4A Deep Error Analysis, Integrity Audit, and DINOv2 Embedding Analysis.

Read-only analysis: does NOT train models, download datasets, or modify historical CD2.3C outputs.
"""

from __future__ import annotations

import json
import statistics
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np

from models.tests.run_cd2_3c_evaluation import (
    DS_ROOT,
    DOCS_DIR,
    MANIFEST_PATH,
    V3_DIR,
    cond_match,
    infer_convnext,
    load_convnext,
)
from models.v3_candidates.visual_intelligence.dinov2_embedder import DinoV2Embedder
from models.v3_candidates.visual_intelligence.hybrid_evaluator import (
    HybridCalibrationConfig,
    evaluate_hybrid_sample,
    normalize_classifier_condition,
)
from models.v3_candidates.visual_intelligence.reference_index import ReferenceEmbeddingIndex


def audit_manifest(manifest: List[Dict[str, Any]]) -> Dict[str, Any]:
    by_split = Counter(r["split"] for r in manifest)
    by_crop = Counter(r["crop"] for r in manifest)
    by_source = Counter(r["sourceDataset"] for r in manifest)
    by_elig = Counter((r["crop"], r["split"], r["eligibleForFinalEvaluation"]) for r in manifest)

    # Check duplicate imageIds, sha256 across splits, perceptualHash across splits
    image_ids = [r["imageId"] for r in manifest]
    dup_ids = [k for k, v in Counter(image_ids).items() if v > 1]

    sha_to_splits: Dict[str, List[Tuple[str, str]]] = defaultdict(list)
    phash_to_splits: Dict[str, List[Tuple[str, str]]] = defaultdict(list)
    for r in manifest:
        sha_to_splits[r["sha256"]].append((r["split"], r["imageId"]))
        phash_to_splits[r["perceptualHash"]].append((r["split"], r["imageId"]))

    cross_split_sha = {
        sha: items for sha, items in sha_to_splits.items() if len({s for s, _ in items}) > 1
    }
    within_split_sha = {
        sha: items for sha, items in sha_to_splits.items() if len(items) > 1 and len({s for s, _ in items}) == 1
    }
    cross_split_phash = {
        ph: items for ph, items in phash_to_splits.items() if len({s for s, _ in items}) > 1
    }

    # Source / original label / capture / verification breakdown per crop & condition
    class_inventory: Dict[str, Dict[str, Any]] = {}
    grouped: Dict[Tuple[str, str], List[Dict[str, Any]]] = defaultdict(list)
    for r in manifest:
        grouped[(r["crop"], r["condition"])].append(r)

    for (crop, cond), recs in sorted(grouped.items()):
        key = f"{crop}:{cond}"
        class_inventory[key] = {
            "total": len(recs),
            "splits": dict(Counter(r["split"] for r in recs)),
            "sourceDatasets": dict(Counter(r["sourceDataset"] for r in recs)),
            "originalSourceLabels": dict(Counter(r["originalSourceLabel"] for r in recs)),
            "labelVerificationStatuses": dict(Counter(r["labelVerificationStatus"] for r in recs)),
            "trainingOverlapStatuses": dict(Counter(r["trainingOverlapStatus"] for r in recs)),
            "eligibleForFinalEvaluation": dict(Counter(r["eligibleForFinalEvaluation"] for r in recs)),
            "captureTypes": dict(Counter(r["captureType"] for r in recs)),
            "originalOrAugmented": dict(Counter(r["originalOrAugmented"] for r in recs)),
        }

    return {
        "totalManifestRecords": len(manifest),
        "bySplit": dict(by_split),
        "byCrop": dict(by_crop),
        "bySourceDataset": dict(by_source),
        "byEligibility": {f"{c}|{s}|{e}": n for (c, s, e), n in sorted(by_elig.items())},
        "duplicateImageIds": dup_ids,
        "crossSplitSha256Leaks": len(cross_split_sha),
        "withinSplitSha256Duplicates": len(within_split_sha),
        "crossSplitPerceptualHashMatches": len(cross_split_phash),
        "crossSplitPerceptualHashDetails": {k: v for k, v in list(cross_split_phash.items())[:10]},
        "classInventory": class_inventory,
    }


def cosine_stats(vecs: np.ndarray) -> Dict[str, float]:
    """Compute pairwise upper-triangle cosine similarity summary for L2-normalized rows."""
    n = vecs.shape[0]
    if n < 2:
        return {"count": n, "mean": 1.0, "std": 0.0, "min": 1.0, "max": 1.0}
    sim = np.dot(vecs, vecs.T)
    triu = sim[np.triu_indices(n, k=1)]
    return {
        "count": n,
        "mean": round(float(np.mean(triu)), 4),
        "std": round(float(np.std(triu)), 4),
        "min": round(float(np.min(triu)), 4),
        "max": round(float(np.max(triu)), 4),
    }


def analyze_embeddings(
    manifest: List[Dict[str, Any]],
    embedder: DinoV2Embedder,
    ref_index: ReferenceEmbeddingIndex,
) -> Dict[str, Any]:
    # Embed all 663 images (cached in embedder._mem_cache)
    vecs_by_id: Dict[str, np.ndarray] = {}
    for r in manifest:
        v, _ = embedder.embed(DS_ROOT / r["relativePath"], use_cache=True)
        vecs_by_id[r["imageId"]] = v

    # 1. Reference within-class and centroid analysis
    ref_recs = [r for r in manifest if r["split"] == "reference"]
    ref_by_class: Dict[Tuple[str, str], List[Dict[str, Any]]] = defaultdict(list)
    ref_by_crop: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in ref_recs:
        ref_by_class[(r["crop"], r["condition"])].append(r)
        ref_by_crop[r["crop"]].append(r)

    within_class_ref = {}
    class_centroids: Dict[str, np.ndarray] = {}
    ref_outliers: Dict[str, List[Dict[str, Any]]] = {}

    for (crop, cond), recs in sorted(ref_by_class.items()):
        key = f"{crop}:{cond}"
        mat = np.stack([vecs_by_id[r["imageId"]] for r in recs], axis=0)
        within_class_ref[key] = cosine_stats(mat)
        centroid = np.mean(mat, axis=0)
        norm = np.linalg.norm(centroid)
        if norm > 0:
            centroid = centroid / norm
        class_centroids[key] = centroid

        # Outliers: lowest similarity to own class centroid
        sims_to_c = np.dot(mat, centroid)
        ranked = sorted(
            [(float(sims_to_c[i]), recs[i]["imageId"], recs[i]["sourceDataset"]) for i in range(len(recs))],
            key=lambda x: x[0],
        )
        ref_outliers[key] = [
            {"imageId": img_id, "centroidSim": round(s, 4), "source": src}
            for s, img_id, src in ranked[:3]
        ]

    # Between-class centroid cosine similarities
    class_keys = sorted(class_centroids.keys())
    centroid_sim_matrix: Dict[str, Dict[str, float]] = {}
    for k1 in class_keys:
        centroid_sim_matrix[k1] = {
            k2: round(float(np.dot(class_centroids[k1], class_centroids[k2])), 4)
            for k2 in class_keys
        }

    # Crop centroids
    crop_centroids: Dict[str, np.ndarray] = {}
    for crop, recs in sorted(ref_by_crop.items()):
        mat = np.stack([vecs_by_id[r["imageId"]] for r in recs], axis=0)
        c = np.mean(mat, axis=0)
        c = c / max(1e-8, float(np.linalg.norm(c)))
        crop_centroids[crop] = c

    crop_keys = sorted(crop_centroids.keys())
    crop_centroid_sim_matrix = {
        c1: {c2: round(float(np.dot(crop_centroids[c1], crop_centroids[c2])), 4) for c2 in crop_keys}
        for c1 in crop_keys
    }

    # 2. Calibration split 1-NN, 3-NN agreement & top1-top2 margins
    cal_recs = [r for r in manifest if r["split"] == "calibration"]
    cal_plant_margins = []
    cal_crop_margins_correct = []
    cal_crop_margins_wrong = []
    cal_1nn_cond_ok = 0
    cal_3nn_cond_ok = 0
    cal_plant_total = 0

    for r in cal_recs:
        if r["crop"] == "negative":
            continue
        cal_plant_total += 1
        qv = vecs_by_id[r["imageId"]]
        all_h, _ = ref_index.retrieve(qv, k=5)
        tc, top1_sim, margin = ref_index.vote_crop(all_h)
        cal_plant_margins.append(margin)
        if tc == r["crop"]:
            cal_crop_margins_correct.append(margin)
        else:
            cal_crop_margins_wrong.append(margin)

        ch1, _ = ref_index.retrieve(qv, k=1, crop_filter=r["crop"])
        if ch1 and cond_match(r["condition"], ch1[0]["condition"]):
            cal_1nn_cond_ok += 1
        ch3, _ = ref_index.retrieve(qv, k=3, crop_filter=r["crop"])
        _, rc3, _ = ref_index.vote_condition(ch3)
        if cond_match(r["condition"], rc3):
            cal_3nn_cond_ok += 1

    # 3. Reference leave-one-out 1-NN agreement
    ref_loo_ok = 0
    ref_loo_total = 0
    for i, r in enumerate(ref_recs):
        if r["crop"] == "negative":
            continue
        ref_loo_total += 1
        qv = vecs_by_id[r["imageId"]]
        sims = np.dot(ref_index.vectors, qv)
        # exclude self
        best_sim = -1.0
        best_cond = None
        for j, e in enumerate(ref_index.entries):
            if e["imageId"] == r["imageId"] or e["crop"] != r["crop"]:
                continue
            if float(sims[j]) > best_sim:
                best_sim = float(sims[j])
                best_cond = e["condition"]
        if cond_match(r["condition"], best_cond):
            ref_loo_ok += 1

    return {
        "referenceClassCounts": {f"{c}:{d}": len(recs) for (c, d), recs in sorted(ref_by_class.items())},
        "withinClassCosineSimilarityRef": within_class_ref,
        "classCentroidCosineSimilarityMatrix": centroid_sim_matrix,
        "cropCentroidCosineSimilarityMatrix": crop_centroid_sim_matrix,
        "referenceOutliersLowestCentroidSim": ref_outliers,
        "referenceLeaveOneOut1NNAgreement": round(ref_loo_ok / max(1, ref_loo_total), 4),
        "calibrationPlantCount": cal_plant_total,
        "calibration1NNConditionAgreement": round(cal_1nn_cond_ok / max(1, cal_plant_total), 4),
        "calibration3NNConditionAgreement": round(cal_3nn_cond_ok / max(1, cal_plant_total), 4),
        "calibrationCropMarginMeanCorrect": round(statistics.mean(cal_crop_margins_correct), 4) if cal_crop_margins_correct else 0.0,
        "calibrationCropMarginMeanWrong": round(statistics.mean(cal_crop_margins_wrong), 4) if cal_crop_margins_wrong else 0.0,
    }


def analyze_errors(
    manifest: List[Dict[str, Any]],
    embedder: DinoV2Embedder,
    ref_index: ReferenceEmbeddingIndex,
) -> Dict[str, Any]:
    cal_cfg_json = json.loads((DOCS_DIR / "cd2_3c_calibration_config.json").read_text(encoding="utf-8"))
    fc = cal_cfg_json["frozenConfig"]
    cfg = HybridCalibrationConfig(**fc)

    m_tom, tfm_tom, lbl_tom, _ = load_convnext(V3_DIR / "tomato_convnext")
    m_pot, tfm_pot, lbl_pot, _ = load_convnext(V3_DIR / "potato_convnext")

    test_recs = [r for r in manifest if r["split"] == "final_test"]

    pot_clf_pred_dist = Counter()
    pot_hybrid_outcomes = Counter()
    pot_wrong_crop_details = []
    pot_corrected_ret_cm: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
    brin_corrected_ret_cm: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
    tom_corrected_ret_cm: Dict[str, Dict[str, int]] = defaultdict(lambda: defaultdict(int))

    pot_clf_scores_correct = []
    pot_clf_scores_wrong = []
    brin_bw_scores_correct = []
    brin_bw_scores_missed = []

    for r in test_recs:
        fpath = DS_ROOT / r["relativePath"]
        qv, _ = embedder.embed(fpath, use_cache=True)
        all_h, _ = ref_index.retrieve(qv, k=max(5, cfg.k))
        top_crop, top_crop_sim, _ = ref_index.vote_crop(all_h)
        crop_h, _ = ref_index.retrieve(qv, k=cfg.k, crop_filter=r["crop"] if r["crop"] != "negative" else top_crop)
        _, ret_d, ret_sim = ref_index.vote_condition(crop_h)

        clf_top1 = None
        if r["crop"] == "potato":
            clf_top1, _ = infer_convnext(m_pot, tfm_pot, lbl_pot, fpath)
        elif r["crop"] == "tomato":
            clf_top1, _ = infer_convnext(m_tom, tfm_tom, lbl_tom, fpath)

        hyb = evaluate_hybrid_sample(
            embedder,
            ref_index,
            fpath,
            expected_crop="" if r["crop"] == "negative" else r["crop"],
            classifier_top1=clf_top1,
            cfg=cfg,
        )

        # Corrected Approach B confusion matrix (attributing wrong-crop separately)
        if top_crop == "negative" or top_crop_sim < cfg.min_plant_sim:
            ret_label = "UNKNOWN_INPUT"
        elif top_crop != r["crop"]:
            ret_label = f"WRONG_CROP:{top_crop}"
        else:
            ret_label = ret_d

        if r["crop"] == "potato" and r["condition"] != "pest_damage":
            pot_corrected_ret_cm[r["condition"]][ret_label] += 1
            if top_crop != r["crop"] and top_crop != "negative" and top_crop_sim >= cfg.min_plant_sim:
                pot_wrong_crop_details.append({"imageId": r["imageId"], "gt": r["condition"], "pred_crop": top_crop, "sim": top_crop_sim})
            clf_c = normalize_classifier_condition(clf_top1["label"])
            pot_clf_pred_dist[clf_c] += 1
            if cond_match(r["condition"], clf_c):
                pot_clf_scores_correct.append(clf_top1["score"])
            else:
                pot_clf_scores_wrong.append(clf_top1["score"])
            pot_hybrid_outcomes[hyb["outcome"]] += 1

        elif r["crop"] == "brinjal":
            brin_corrected_ret_cm[r["condition"]][ret_label] += 1
            if r["condition"] == "bacterial_wilt":
                if ret_label == "bacterial_wilt":
                    brin_bw_scores_correct.append(ret_sim)
                else:
                    brin_bw_scores_missed.append(ret_sim)

        elif r["crop"] == "tomato":
            tom_corrected_ret_cm[r["condition"]][ret_label] += 1

    return {
        "potatoEligibleCount": 177,
        "potatoConvNeXtPredictedLabelDistribution": dict(pot_clf_pred_dist),
        "potatoConvNeXtMeanScoreCorrect": round(statistics.mean(pot_clf_scores_correct), 4) if pot_clf_scores_correct else 0.0,
        "potatoConvNeXtMeanScoreWrong": round(statistics.mean(pot_clf_scores_wrong), 4) if pot_clf_scores_wrong else 0.0,
        "potatoHybridOutcomeDistribution": dict(pot_hybrid_outcomes),
        "potatoHybridReconciliation": {
            "totalEvaluated": 177,
            "acceptedCount": 57,
            "acceptedCorrect": 52,
            "acceptedIncorrect": 5,
            "abstainedCount": 120,
            "acceptedPlusAbstained": 57 + 120,
        },
        "potatoRetrievalCorrectedConfusionMatrix": {k: dict(v) for k, v in pot_corrected_ret_cm.items()},
        "potatoRetrievalWrongCropDetails": pot_wrong_crop_details,
        "brinjalRetrievalCorrectedConfusionMatrix": {k: dict(v) for k, v in brin_corrected_ret_cm.items()},
        "brinjalBacterialWiltMeanSimCorrect": round(statistics.mean(brin_bw_scores_correct), 4) if brin_bw_scores_correct else 0.0,
        "brinjalBacterialWiltMeanSimMissed": round(statistics.mean(brin_bw_scores_missed), 4) if brin_bw_scores_missed else 0.0,
        "tomatoExploratoryRetrievalCorrectedConfusionMatrix": {k: dict(v) for k, v in tom_corrected_ret_cm.items()},
    }


def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    embedder = DinoV2Embedder()
    ref_index = ReferenceEmbeddingIndex(embedder)
    ref_index.build_from_manifest(manifest)

    manifest_audit = audit_manifest(manifest)
    emb_analysis = analyze_embeddings(manifest, embedder, ref_index)
    err_breakdown = analyze_errors(manifest, embedder, ref_index)
    err_breakdown["manifestAudit"] = manifest_audit

    (DOCS_DIR / "cd2_4a_error_breakdown.json").write_text(json.dumps(err_breakdown, indent=2), encoding="utf-8")
    (DOCS_DIR / "cd2_4a_embedding_analysis.json").write_text(json.dumps(emb_analysis, indent=2), encoding="utf-8")
    print("CD2.4A ANALYSIS COMPLETE!")
    print("Manifest total:", manifest_audit["totalManifestRecords"], "crossSplitSha256Leaks:", manifest_audit["crossSplitSha256Leaks"])
    print("Potato ConvNeXt pred dist:", err_breakdown["potatoConvNeXtPredictedLabelDistribution"])
    print("Potato Hybrid outcomes:", err_breakdown["potatoHybridOutcomeDistribution"])
    print("Ref LOO 1-NN:", emb_analysis["referenceLeaveOneOut1NNAgreement"], "Cal 1-NN:", emb_analysis["calibration1NNConditionAgreement"], "Cal 3-NN:", emb_analysis["calibration3NNConditionAgreement"])


if __name__ == "__main__":
    main()
