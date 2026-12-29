"""CD2.4A Focused Regression Tests for Evaluation Integrity & Manifest Reconciliation."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS_DIR = ROOT / "docs" / "crop-disease"


def test_manifest_and_cd2_3c_denominator_reconciliation() -> None:
    manifest = json.loads((DOCS_DIR / "cd2_3b_dataset_manifest.json").read_text(encoding="utf-8"))
    eval_res = json.loads((DOCS_DIR / "cd2_3c_evaluation_results.json").read_text(encoding="utf-8"))
    cal_cfg = json.loads((DOCS_DIR / "cd2_3c_calibration_config.json").read_text(encoding="utf-8"))

    # 1. Manifest split counts
    assert len(manifest) == 663
    split_counts = Counter(r["split"] for r in manifest)
    assert split_counts["reference"] == 183
    assert split_counts["calibration"] == 188
    assert split_counts["final_test"] == 292
    assert cal_cfg["calibrationSplitCount"] == 188
    assert eval_res["referenceIndex"]["count"] == 183

    # 2. Zero duplicate imageIds and zero cross-split SHA-256 leakage
    assert len({r["imageId"] for r in manifest}) == len(manifest)
    sha_splits = {}
    for r in manifest:
        sha_splits.setdefault(r["sha256"], set()).add(r["split"])
    cross_leaks = [s for s, splits in sha_splits.items() if len(splits) > 1]
    assert len(cross_leaks) == 0, f"Cross-split SHA-256 leakages found: {len(cross_leaks)}"

    # 3. Reconcile final_test=292 into exact evaluation cohorts
    ft = [r for r in manifest if r["split"] == "final_test"]
    pot_elig = [r for r in ft if r["crop"] == "potato" and r["condition"] != "pest_damage"]
    pot_pest = [r for r in ft if r["crop"] == "potato" and r["condition"] == "pest_damage"]
    brin_elig = [r for r in ft if r["crop"] == "brinjal"]
    tom_expl = [r for r in ft if r["crop"] == "tomato"]
    neg_ft = [r for r in ft if r["crop"] == "negative"]
    assert len(pot_elig) == 177
    assert len(pot_pest) == 20
    assert len(brin_elig) == 55
    assert len(tom_expl) == 36
    assert len(neg_ft) == 4
    assert len(pot_elig) + len(pot_pest) + len(brin_elig) + len(tom_expl) + len(neg_ft) == 292

    # 4. Reconcile Potato Hybrid 52/57 out of 177
    pot_hyb = eval_res["independent_potato"]["approach_c_hybrid"]
    assert pot_hyb["sample_count"] == 177
    assert pot_hyb["accepted_count"] == 57
    assert pot_hyb["correct"] == 52
    assert pot_hyb["incorrect_or_abstained"] == 177 - 52
    assert round(52 / 57, 4) == pot_hyb["accepted_accuracy"]
    assert round(57 / 177, 4) == pot_hyb["coverage"]
    assert round((177 - 57) / 177, 4) == pot_hyb["abstention_rate"]

    # 5. Reconcile Tomato PlantDoc ineligibility
    assert all(r["eligibleForFinalEvaluation"] is False for r in tom_expl)


def test_cd2_4a_artifacts_consistent() -> None:
    err_path = DOCS_DIR / "cd2_4a_error_breakdown.json"
    if not err_path.exists():
        return
    err = json.loads(err_path.read_text(encoding="utf-8"))
    # Verify corrected Potato Retrieval confusion matrix sums to 177 and separates WRONG_CROP
    cm = err["potatoRetrievalCorrectedConfusionMatrix"]
    total = sum(sum(row.values()) for row in cm.values())
    assert total == 177
    wrong_crop_sum = sum(row.get(k, 0) for row in cm.values() for k in row if k.startswith("WRONG_CROP:"))
    assert wrong_crop_sum == 5
    # Verify Brinjal corrected confusion matrix sums to 55 and separates WRONG_CROP
    bcm = err["brinjalRetrievalCorrectedConfusionMatrix"]
    assert sum(sum(row.values()) for row in bcm.values()) == 55
    b_wrong = sum(row.get(k, 0) for row in bcm.values() for k in row if k.startswith("WRONG_CROP:"))
    assert b_wrong == 4


if __name__ == "__main__":
    test_manifest_and_cd2_3c_denominator_reconciliation()
    test_cd2_4a_artifacts_consistent()
    print("PASS: All CD2.4A integrity regression tests passed.")
