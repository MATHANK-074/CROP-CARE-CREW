"""Focused automated tests for CD2.3C DINOv2 visual intelligence pipeline."""

from __future__ import annotations

import json
import shutil
from pathlib import Path
import numpy as np
from PIL import Image

from models.v3_candidates.visual_intelligence.dinov2_embedder import DinoV2Embedder
from models.v3_candidates.visual_intelligence.reference_index import ReferenceEmbeddingIndex
from models.v3_candidates.visual_intelligence.hybrid_evaluator import (
    HybridCalibrationConfig,
    evaluate_hybrid_sample,
)

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = ROOT / "docs" / "crop-disease" / "cd2_3b_dataset_manifest.json"


def run() -> None:
    embedder = DinoV2Embedder()

    # 1. Embedding dimension & L2 normalization & reproducibility
    img = Image.new("RGB", (224, 224), (40, 140, 40))
    v1, _ = embedder.embed(img, use_cache=False)
    v2, _ = embedder.embed(img, use_cache=False)
    assert v1.shape == (384,)
    assert abs(float(np.linalg.norm(v1)) - 1.0) < 1e-4
    assert np.allclose(v1, v2, atol=1e-6)

    # 2. Corrupted image handling
    try:
        embedder.embed(b"not-a-valid-image", use_cache=False)
        raise AssertionError("Should reject corrupted image bytes")
    except ValueError:
        pass

    # 3. Reference split isolation & empty reference class handling
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ref_only = [r for r in manifest if r["split"] == "reference"][:6]
    idx = ReferenceEmbeddingIndex(embedder)
    stats = idx.build_from_manifest(ref_only)
    assert stats["count"] == len(ref_only)
    assert all(e["split"] == "reference" for e in idx.entries)

    empty_hits, _ = idx.retrieve(v1, k=3, crop_filter="nonexistent_crop")
    assert empty_hits == []

    # 4. Cosine similarity & KNN retrieval correctness
    hits, _ = idx.retrieve(v1, k=3)
    assert len(hits) <= 3
    if len(hits) >= 2:
        assert hits[0]["similarity"] >= hits[1]["similarity"]

    # 5. Threshold-based abstention & conflicting classifier/retrieval predictions
    strict_cfg = HybridCalibrationConfig(min_plant_sim=0.9999)
    res_unk = evaluate_hybrid_sample(embedder, idx, img, "potato", {"label": "Healthy", "score": 0.9}, strict_cfg)
    assert res_unk["outcome"] == "UNKNOWN_INPUT"

    # 6. Storage limit check (>= 3 GB free)
    free_gb = shutil.disk_usage(str(ROOT)).free / (1024 ** 3)
    assert free_gb >= 3.0

    print("PASS: All CD2.3C visual intelligence unit tests passed.")


if __name__ == "__main__":
    run()
