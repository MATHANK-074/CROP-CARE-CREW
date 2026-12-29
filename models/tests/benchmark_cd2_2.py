"""CD2.2 Independent Benchmarking Script for V3-M01 (Tomato), V3-M02/M12 (Potato), M04, and M05."""

from __future__ import annotations

import hashlib
import io
import json
import os
import psutil
import time
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Tuple

import timm
import torch
import torchvision.transforms as T
from PIL import Image, ImageEnhance, ImageFilter
from safetensors.torch import load_file
from transformers import AutoModelForImageClassification, ConvNextImageProcessor

ROOT = Path(__file__).resolve().parents[2]
V3_DIR = ROOT / "models" / "v3_candidates"
BENCH_DIR = V3_DIR / "benchmark_images"
OUT_JSON = ROOT / "docs" / "crop-disease" / "cd2_2_benchmark_results.json"

proc = psutil.Process(os.getpid())


def load_timm_candidate(model_dir: Path, input_size: int = 224) -> Tuple[Any, Any, List[str], float]:
    t0 = time.perf_counter()
    cfg = json.loads((model_dir / "config.json").read_text(encoding="utf-8"))
    labels = cfg.get("label_names") or cfg.get("class_names")
    model = timm.create_model(cfg["architecture"], pretrained=False, num_classes=len(labels))
    model.load_state_dict(load_file(str(model_dir / "model.safetensors")), strict=True)
    model.eval()
    pcfg = cfg.get("pretrained_cfg", {})
    norm = cfg.get("normalization", {})
    mean = pcfg.get("mean") or norm.get("mean", [0.485, 0.456, 0.406])
    std = pcfg.get("std") or norm.get("std", [0.229, 0.224, 0.225])
    tfm = T.Compose([
        T.Resize((input_size, input_size), interpolation=T.InterpolationMode.BILINEAR),
        T.ToTensor(),
        T.Normalize(mean, std),
    ])
    return model, tfm, labels, round((time.perf_counter() - t0) * 1000, 1)


def load_m05(model_dir: Path) -> Tuple[Any, Any, List[str], float]:
    t0 = time.perf_counter()
    cfg = json.loads((model_dir / "config.json").read_text(encoding="utf-8"))
    proc_hf = ConvNextImageProcessor.from_pretrained(str(model_dir), local_files_only=True, trust_remote_code=False)
    model, info = AutoModelForImageClassification.from_pretrained(
        str(model_dir), local_files_only=True, trust_remote_code=False, output_loading_info=True
    )
    if info.get("missing_keys") or info.get("mismatched_keys"):
        raise RuntimeError(f"M05 strict load failed: {info}")
    model.eval()
    id2label = cfg.get("id2label", {})
    labels = [id2label[str(i)] for i in range(len(id2label))]
    return model, proc_hf, labels, round((time.perf_counter() - t0) * 1000, 1)


def infer(model: Any, prep: Any, labels: List[str], img: Image.Image, is_hf: bool = False) -> Tuple[List[Dict[str, Any]], float]:
    t0 = time.perf_counter()
    with torch.no_grad():
        if is_hf:
            inp = prep(images=img, return_tensors="pt")
            logits = model(**inp).logits[0]
        else:
            x = prep(img).unsqueeze(0)
            logits = model(x)[0]
    ms = round((time.perf_counter() - t0) * 1000, 2)
    probs = torch.softmax(logits, dim=-1)
    preds = [{"label": labels[i], "score": round(float(probs[i]), 4)} for i in range(len(labels))]
    preds.sort(key=lambda r: r["score"], reverse=True)
    return preds[:3], ms


def normalize_condition(label: str) -> str:
    low = label.lower()
    if "early" in low and "blight" in low:
        return "early_blight"
    if "late" in low and "blight" in low:
        return "late_blight"
    if "healthy" in low:
        return "healthy"
    return low


def main() -> None:
    manifest = json.loads((BENCH_DIR / "manifest.json").read_text(encoding="utf-8"))
    results: Dict[str, Any] = {
        "runtime": {
            "python": os.sys.version.split()[0],
            "torch": torch.__version__,
            "cuda": torch.cuda.is_available(),
            "cpu_threads": torch.get_num_threads(),
        },
        "models": {},
        "independent_predictions": [],
        "negative_and_quality_tests": [],
        "unverified_local_uploads": [],
    }

    # Load all candidate & comparison models
    loaded = {}
    for key, loader in [
        ("V3-M01_tomato_224", lambda: load_timm_candidate(V3_DIR / "tomato_convnext", 224)),
        ("V3-M01_tomato_288", lambda: load_timm_candidate(V3_DIR / "tomato_convnext", 288)),
        ("V3-M02_potato_224", lambda: load_timm_candidate(V3_DIR / "potato_convnext", 224)),
        ("V3-M02_potato_288", lambda: load_timm_candidate(V3_DIR / "potato_convnext", 288)),
        ("M04_agromind_512", lambda: load_timm_candidate(ROOT / "models" / "agromind_nfnet_f1", 512)),
        ("M05_mesabo_224", lambda: load_m05(ROOT / "models" / "mesabo_resnet50")),
    ]:
        model, prep, labels, load_ms = loader()
        sample_img = Image.open(BENCH_DIR / manifest[0]["file"]).convert("RGB")
        _, cold_ms = infer(model, prep, labels, sample_img, is_hf=(key == "M05_mesabo_224"))
        _, warm_ms = infer(model, prep, labels, sample_img, is_hf=(key == "M05_mesabo_224"))
        rss_mb = round(proc.memory_info().rss / (1024 * 1024), 1)
        loaded[key] = (model, prep, labels, key == "M05_mesabo_224")
        results["models"][key] = {
            "load_ms": load_ms,
            "cold_ms": cold_ms,
            "warm_ms": warm_ms,
            "rss_mb": rss_mb,
            "num_classes": len(labels),
        }
        print(f"{key}: load={load_ms}ms cold={cold_ms}ms warm={warm_ms}ms rss={rss_mb}MB")

    # 1. Evaluate independent Wikimedia Commons images
    for item in manifest:
        img = Image.open(BENCH_DIR / item["file"]).convert("RGB")
        row = {"file": item["file"], "ground_truth": item["label"], "license": item["license"], "preds": {}}
        for key, (model, prep, labels, is_hf) in loaded.items():
            preds, ms = infer(model, prep, labels, img, is_hf=is_hf)
            row["preds"][key] = {"top1": preds[0], "top3": preds, "ms": ms}
        results["independent_predictions"].append(row)

    # 2. Negative & synthetic quality tests (using first real potato leaf for blur/dark/overexposed)
    base_leaf = Image.open(BENCH_DIR / manifest[0]["file"]).convert("RGB")
    neg_cases = [
        ("uniform_green", Image.new("RGB", (256, 256), (45, 130, 45))),
        ("dark_leaf", ImageEnhance.Brightness(base_leaf).enhance(0.12)),
        ("overexposed_leaf", ImageEnhance.Brightness(base_leaf).enhance(2.8)),
        ("blurry_leaf", base_leaf.filter(ImageFilter.GaussianBlur(radius=10))),
    ]
    for cname, cimg in neg_cases:
        row = {"case": cname, "preds": {}}
        for key in ("V3-M01_tomato_224", "V3-M02_potato_224", "V3-M02_potato_288"):
            model, prep, labels, is_hf = loaded[key]
            preds, ms = infer(model, prep, labels, cimg, is_hf=is_hf)
            row["preds"][key] = preds[0]
        results["negative_and_quality_tests"].append(row)

    # 3. Unverified local uploaded PNGs (reported separately without accuracy claims)
    up_dir = ROOT / "server" / "uploads" / "tools-disease" / "6b295ecc96967ae174f67e75"
    seen = set()
    for p in sorted(up_dir.glob("*.png")):
        h = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
        if h in seen:
            continue
        seen.add(h)
        img = Image.open(p).convert("RGB")
        row = {"sha12": h, "file": p.name, "preds": {}}
        for key in ("V3-M01_tomato_224", "V3-M02_potato_224", "V3-M02_potato_288", "M04_agromind_512", "M05_mesabo_224"):
            model, prep, labels, is_hf = loaded[key]
            preds, _ = infer(model, prep, labels, img, is_hf=is_hf)
            row["preds"][key] = preds[0]
        results["unverified_local_uploads"].append(row)

    # Compute ground-truth metrics for Potato (4 independent images) and Tomato (3 independent images)
    def eval_crop(crop_prefix: str, gt_map: Dict[str, str], model_keys: List[str]) -> Dict[str, Any]:
        subset = [r for r in results["independent_predictions"] if r["ground_truth"].startswith(crop_prefix)]
        summary = {"sample_count": len(subset), "models": {}}
        for mk in model_keys:
            correct = 0
            high_conf_wrong = 0
            per_class = defaultdict(lambda: {"tp": 0, "fp": 0, "fn": 0})
            for r in subset:
                gt = gt_map[r["ground_truth"]]
                pred_lbl = normalize_condition(r["preds"][mk]["top1"]["label"])
                score = r["preds"][mk]["top1"]["score"]
                if pred_lbl == gt:
                    correct += 1
                    per_class[gt]["tp"] += 1
                else:
                    per_class[gt]["fn"] += 1
                    per_class[pred_lbl]["fp"] += 1
                    if score >= 0.70:
                        high_conf_wrong += 1
            summary["models"][mk] = {
                "accuracy": round(correct / max(1, len(subset)), 4),
                "correct": correct,
                "total": len(subset),
                "high_conf_wrong_ge_0_70": high_conf_wrong,
                "per_class": dict(per_class),
            }
        return summary

    results["metrics"] = {
        "potato_independent": eval_crop(
            "potato_",
            {"potato_late_blight": "late_blight", "potato_early_blight": "early_blight"},
            ["V3-M02_potato_224", "V3-M02_potato_288", "M04_agromind_512", "M05_mesabo_224"],
        ),
        "tomato_independent": eval_crop(
            "tomato_",
            {"tomato_late_blight": "late_blight", "tomato_early_blight": "early_blight"},
            ["V3-M01_tomato_224", "V3-M01_tomato_288", "M04_agromind_512", "M05_mesabo_224"],
        ),
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print("\nMETRICS SUMMARY:")
    print(json.dumps(results["metrics"], indent=2))
    print("\nNEGATIVE SOIL TESTS:")
    for r in results["independent_predictions"]:
        if r["ground_truth"].startswith("negative_"):
            print(r["file"], {k: v["top1"] for k, v in r["preds"].items()})


if __name__ == "__main__":
    main()
