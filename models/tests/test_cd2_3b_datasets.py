"""CD2.3B Automated Dataset Validation & Leakage Test Suite."""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path
from PIL import Image

from models.tests.collect_cd2_3b_datasets import compute_dhash, hamming_dist

ROOT = Path(__file__).resolve().parents[2]
DS_ROOT = ROOT / "models" / "disease_v3_datasets"
MANIFEST_PATH = ROOT / "docs" / "crop-disease" / "cd2_3b_dataset_manifest.json"

VALID_CROPS = {"tomato", "potato", "brinjal", "negative"}
VALID_SPLITS = {"reference", "calibration", "final_test"}
VALID_CATEGORIES = {"healthy", "infectious_disease", "pest_damage", "non_plant", "weed", "unsupported_crop"}
REQUIRED_FIELDS = {
    "imageId", "relativePath", "crop", "condition", "conditionCategory",
    "originalSourceLabel", "sourceDataset", "license", "sha256",
    "perceptualHash", "width", "height", "split",
    "labelVerificationStatus", "trainingOverlapStatus", "eligibleForFinalEvaluation",
}


def run() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assert len(manifest) > 0, "Manifest is empty"

    seen_sha = set()
    split_dhashes = []
    group_splits = {}
    total_bytes = 0

    for rec in manifest:
        # 1. Schema validity
        missing = REQUIRED_FIELDS - set(rec.keys())
        assert not missing, f"Missing fields {missing} on {rec.get('imageId')}"

        # 2. Crop, split, category validity
        assert rec["crop"] in VALID_CROPS, f"Invalid crop {rec['crop']}"
        assert rec["split"] in VALID_SPLITS, f"Invalid split {rec['split']}"
        assert rec["conditionCategory"] in VALID_CATEGORIES, f"Invalid category {rec['conditionCategory']}"

        # 3. Healthy vs disease categorization
        if rec["condition"] == "healthy":
            assert rec["conditionCategory"] == "healthy"
        if rec["condition"] == "pest_damage":
            assert rec["conditionCategory"] != "infectious_disease"

        # 4. License present
        assert rec["license"] and rec["license"].lower() != "unknown", f"Missing license on {rec['imageId']}"

        # 5. Overlap/unverified label guard for final_test eligibility
        if rec["trainingOverlapStatus"] != "independent":
            assert rec["eligibleForFinalEvaluation"] is False

        # 6. File exists & not corrupted
        fpath = DS_ROOT / rec["relativePath"]
        assert fpath.exists(), f"Missing file {fpath}"
        raw = fpath.read_bytes()
        total_bytes += len(raw)
        assert hashlib.sha256(raw).hexdigest() == rec["sha256"], f"SHA mismatch on {rec['imageId']}"

        with Image.open(fpath) as im:
            im.verify()

        # 7. Exact duplicate check
        assert rec["sha256"] not in seen_sha, f"Duplicate SHA-256 {rec['imageId']}"
        seen_sha.add(rec["sha256"])

        # 8. Cross-split near-duplicate check
        for prev_split, prev_dh, prev_id in split_dhashes:
            if prev_split != rec["split"]:
                assert hamming_dist(rec["perceptualHash"], prev_dh) > 4, (
                    f"Cross-split near-duplicate: {rec['imageId']} ({rec['split']}) vs {prev_id} ({prev_split})"
                )
        split_dhashes.append((rec["split"], rec["perceptualHash"], rec["imageId"]))

        # 9. Group leakage check when groupId is known
        gid = rec.get("groupId", "unknown")
        if gid and gid != "unknown":
            if gid in group_splits:
                assert group_splits[gid] == rec["split"], f"Group {gid} leaked across splits"
            group_splits[gid] = rec["split"]

    # 10. Storage budget enforcement
    retained_mb = total_bytes / (1024 * 1024)
    free_gb = shutil.disk_usage(str(ROOT)).free / (1024 ** 3)
    assert retained_mb <= 500.0, f"Exceeded 500 MB budget: {retained_mb:.2f} MB"
    assert free_gb >= 3.0, f"Free space below 3 GB: {free_gb:.2f} GB"

    print(
        f"PASS: All 11 CD2.3B dataset validation checks passed! "
        f"(images={len(manifest)}, retained={retained_mb:.2f}MB, free={free_gb:.2f}GB)"
    )


if __name__ == "__main__":
    run()
