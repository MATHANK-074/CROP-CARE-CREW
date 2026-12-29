"""CD2.3B Controlled Selective Dataset Collector, Deduplicator, and Manifest Builder."""

from __future__ import annotations

import hashlib
import io
import json
import shutil
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
DS_ROOT = ROOT / "models" / "disease_v3_datasets"
DOCS_DIR = ROOT / "docs" / "crop-disease"
HEADERS = {"User-Agent": "KrishiGuardCD23B/1.0"}

MAX_RETAINED_MB = 500.0
MIN_FREE_GB = 3.0


def check_free_gb() -> float:
    usage = shutil.disk_usage(str(ROOT))
    return usage.free / (1024 ** 3)


def compute_dhash(img: Image.Image, hash_size: int = 8) -> str:
    gray = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
    pixels = list(gray.getdata())
    bits = 0
    for row in range(hash_size):
        offset = row * (hash_size + 1)
        for col in range(hash_size):
            bits = (bits << 1) | (1 if pixels[offset + col] > pixels[offset + col + 1] else 0)
    return f"{bits:016x}"


def hamming_dist(h1: str, h2: str) -> int:
    return (int(h1, 16) ^ int(h2, 16)).bit_count()


def fetch_json(url: str) -> Any:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def save_image_checked(
    raw_bytes: bytes,
    out_path: Path,
    seen_sha: Dict[str, str],
    seen_dhash: List[Tuple[str, str]],
) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
    sha = hashlib.sha256(raw_bytes).hexdigest()
    if sha in seen_sha:
        return False, f"exact_duplicate_of:{seen_sha[sha]}", None
    try:
        img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        w, h = img.size
        if w < 64 or h < 64:
            return False, "resolution_below_64px", None
        dh = compute_dhash(img)
        for prev_dh, prev_id in seen_dhash:
            if hamming_dist(dh, prev_dh) <= 4:
                return False, f"near_duplicate_of:{prev_id}", None
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(raw_bytes)
        return True, "ok", {"sha256": sha, "dhash": dh, "width": w, "height": h}
    except Exception as exc:
        return False, f"corrupted_image:{exc}", None


def collect_hf_dataset(
    dataset_id: str,
    crop: str,
    label_map: Dict[int, Tuple[str, str, str]],
    quotas: Dict[str, Tuple[int, int, int]],
    author_inst: str,
    license_str: str,
    field_or_lab: str,
    overlap_status: str,
    manifest: List[Dict[str, Any]],
    quarantine_log: List[Dict[str, Any]],
    seen_sha: Dict[str, str],
    seen_dhash: List[Tuple[str, str]],
) -> None:
    """Selectively fetch rows via datasets-server.huggingface.co/rows without downloading full parquet."""
    counts: Dict[str, Dict[str, int]] = {cond: {"reference": 0, "calibration": 0, "final_test": 0} for cond in quotas}
    needed_total = sum(sum(v) for v in quotas.values())
    collected_total = 0

    info = fetch_json(f"https://datasets-server.huggingface.co/rows?dataset={dataset_id}&config=default&split=train&offset=0&length=1")
    total_rows = info.get("num_rows_total", 0)
    # Sample evenly across the dataset so we hit all classes without downloading everything
    step = max(100, total_rows // 25)
    offsets = list(range(0, total_rows, step))

    for off in offsets:
        if collected_total >= needed_total or check_free_gb() < MIN_FREE_GB:
            break
        try:
            data = fetch_json(f"https://datasets-server.huggingface.co/rows?dataset={dataset_id}&config=default&split=train&offset={off}&length=100")
        except Exception:
            continue

        batch_tasks = []
        for row_wrap in data.get("rows", []):
            row = row_wrap.get("row", {})
            lbl_idx = row.get("label")
            if lbl_idx not in label_map:
                continue
            cond, cat, orig_lbl = label_map[lbl_idx]
            if cond not in quotas:
                continue
            q_ref, q_cal, q_test = quotas[cond]
            if counts[cond]["final_test"] < q_test:
                split = "final_test"
            elif counts[cond]["calibration"] < q_cal:
                split = "calibration"
            elif counts[cond]["reference"] < q_ref:
                split = "reference"
            else:
                continue
            img_url = (row.get("image") or {}).get("src")
            if not img_url:
                continue
            counts[cond][split] += 1
            img_id = f"{crop}_{cond}_{split}_{counts[cond][split]:03d}"
            batch_tasks.append((img_id, cond, cat, orig_lbl, split, row_wrap.get("row_idx"), img_url))

        if not batch_tasks:
            continue
        with ThreadPoolExecutor(max_workers=10) as pool:
            futs = {pool.submit(fetch_bytes, t[6]): t for t in batch_tasks}
            for fut in as_completed(futs):
                img_id, cond, cat, orig_lbl, split, row_idx, _ = futs[fut]
                try:
                    raw_bytes = fut.result()
                except Exception:
                    continue
                rel_path = f"{split}/{crop}/{cond}/{img_id}.jpg"
                ok, reason, meta = save_image_checked(raw_bytes, DS_ROOT / rel_path, seen_sha, seen_dhash)
                if not ok:
                    q_path = DS_ROOT / "quarantine" / f"{img_id}.jpg"
                    q_path.parent.mkdir(parents=True, exist_ok=True)
                    q_path.write_bytes(raw_bytes)
                    quarantine_log.append({"imageId": img_id, "source": dataset_id, "reason": reason})
                    continue
                seen_sha[meta["sha256"]] = img_id
                seen_dhash.append((meta["dhash"], img_id))
                collected_total += 1
                manifest.append({
                    "imageId": img_id,
                    "relativePath": rel_path,
                    "crop": crop,
                    "condition": cond,
                    "conditionCategory": cat,
                    "originalSourceLabel": orig_lbl,
                    "sourceDataset": dataset_id,
                    "sourceIdentifier": f"row:{row_idx}",
                    "authorOrInstitution": author_inst,
                    "license": license_str,
                    "sha256": meta["sha256"],
                    "perceptualHash": meta["dhash"],
                    "width": meta["width"],
                    "height": meta["height"],
                    "captureType": field_or_lab,
                    "originalOrAugmented": "original",
                    "groupId": "unknown",
                    "split": split,
                    "labelVerificationStatus": "source_expert_verified",
                    "trainingOverlapStatus": overlap_status,
                    "eligibleForFinalEvaluation": split == "final_test" and overlap_status == "independent",
                })


def collect_plantdoc_tomato(
    manifest: List[Dict[str, Any]],
    quarantine_log: List[Dict[str, Any]],
    seen_sha: Dict[str, str],
    seen_dhash: List[Tuple[str, str]],
) -> None:
    """Selectively fetch Tomato field images from pratikkayal/PlantDoc-Dataset (CC BY 4.0)."""
    tree = fetch_json("https://api.github.com/repos/pratikkayal/PlantDoc-Dataset/git/trees/master?recursive=1")
    class_map = {
        "Tomato leaf": ("healthy", "healthy"),
        "Tomato Early blight leaf": ("early_blight", "infectious_disease"),
        "Tomato leaf late blight": ("late_blight", "infectious_disease"),
        "Tomato leaf bacterial spot": ("bacterial_spot", "infectious_disease"),
    }
    counts: Dict[str, Dict[str, int]] = {c[0]: {"reference": 0, "calibration": 0, "final_test": 0} for c in class_map.values()}
    tasks = []
    for item in tree.get("tree", []):
        p = item.get("path", "")
        if not (p.startswith("train/") or p.startswith("test/")):
            continue
        parts = p.split("/")
        if len(parts) != 3 or parts[1] not in class_map:
            continue
        cond, cat = class_map[parts[1]]
        if p.startswith("test/"):
            split = "final_test"
        elif counts[cond]["calibration"] <= counts[cond]["reference"]:
            split = "calibration"
        else:
            split = "reference"
        if counts[cond][split] >= 25:
            continue
        counts[cond][split] += 1
        img_id = f"tomato_{cond}_{split}_{counts[cond][split]:03d}"
        raw_url = f"https://raw.githubusercontent.com/pratikkayal/PlantDoc-Dataset/master/{urllib.parse.quote(p)}"
        tasks.append((img_id, cond, cat, parts[1], split, p, raw_url))

    with ThreadPoolExecutor(max_workers=10) as pool:
        futs = {pool.submit(fetch_bytes, t[6]): t for t in tasks}
        for fut in as_completed(futs):
            if check_free_gb() < MIN_FREE_GB:
                break
            img_id, cond, cat, orig_lbl, split, p, _ = futs[fut]
            try:
                raw_bytes = fut.result()
            except Exception:
                continue
            rel_path = f"{split}/tomato/{cond}/{img_id}.jpg"
            ok, reason, meta = save_image_checked(raw_bytes, DS_ROOT / rel_path, seen_sha, seen_dhash)
            if not ok:
                quarantine_log.append({"imageId": img_id, "source": "PlantDoc-Dataset", "reason": reason})
                continue
            seen_sha[meta["sha256"]] = img_id
            seen_dhash.append((meta["dhash"], img_id))
            manifest.append({
                "imageId": img_id,
                "relativePath": rel_path,
                "crop": "tomato",
                "condition": cond,
                "conditionCategory": cat,
                "originalSourceLabel": orig_lbl,
                "sourceDataset": "pratikkayal/PlantDoc-Dataset",
                "sourceIdentifier": p,
                "authorOrInstitution": "Singh et al., IIT Gandhinagar",
                "license": "CC BY 4.0",
                "sha256": meta["sha256"],
                "perceptualHash": meta["dhash"],
                "width": meta["width"],
                "height": meta["height"],
                "captureType": "field_web_curated",
                "originalOrAugmented": "original",
                "groupId": "unknown",
                "split": split,
                "labelVerificationStatus": "source_curated_requires_spotcheck",
                "trainingOverlapStatus": "potential_overlap_with_leafnet",
                "eligibleForFinalEvaluation": False,
            })


def collect_wikimedia_negatives(
    manifest: List[Dict[str, Any]],
    quarantine_log: List[Dict[str, Any]],
    seen_sha: Dict[str, str],
    seen_dhash: List[Tuple[str, str]],
) -> None:
    queries = [
        ("bare_soil", "agricultural soil texture", "non_plant"),
        ("stones", "gravel stones ground", "non_plant"),
        ("human_hands", "farmer hands soil", "non_plant"),
        ("farming_equipment", "tractor farm implement", "non_plant"),
        ("weeds", "agricultural weed leaf", "weed"),
        ("unsupported_crop", "Oryza sativa paddy leaf", "unsupported_crop"),
    ]
    for cond, q, cat in queries:
        api = f"https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch={urllib.parse.quote(q)}&gsrlimit=12&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=512&format=json"
        try:
            data = fetch_json(api)
        except Exception:
            continue
        pages = list((data.get("query") or {}).get("pages", {}).values())
        idx = 0
        for p in pages:
            if idx >= 6:
                break
            ii = (p.get("imageinfo") or [{}])[0]
            mime = ii.get("mime", "")
            url = ii.get("thumburl") or ii.get("url")
            if not url or "jpeg" not in mime:
                continue
            ext = ii.get("extmetadata") or {}
            lic = (ext.get("LicenseShortName") or {}).get("value", "Unknown")
            if not any(k in lic for k in ("CC", "Public domain", "PD")):
                continue
            try:
                raw_bytes = fetch_bytes(url)
            except Exception:
                continue
            split = "final_test" if idx < 2 else ("calibration" if idx < 4 else "reference")
            img_id = f"neg_{cond}_{idx + 1:03d}"
            rel_path = f"{split}/negatives/{cond}/{img_id}.jpg"
            ok, reason, meta = save_image_checked(raw_bytes, DS_ROOT / rel_path, seen_sha, seen_dhash)
            if not ok:
                quarantine_log.append({"imageId": img_id, "source": "Wikimedia Commons", "reason": reason})
                continue
            seen_sha[meta["sha256"]] = img_id
            seen_dhash.append((meta["dhash"], img_id))
            idx += 1
            manifest.append({
                "imageId": img_id,
                "relativePath": rel_path,
                "crop": "negative",
                "condition": cond,
                "conditionCategory": cat,
                "originalSourceLabel": p.get("title", cond),
                "sourceDataset": "Wikimedia Commons",
                "sourceIdentifier": ii.get("descriptionurl", url),
                "authorOrInstitution": "Wikimedia Commons Contributors",
                "license": lic,
                "sha256": meta["sha256"],
                "perceptualHash": meta["dhash"],
                "width": meta["width"],
                "height": meta["height"],
                "captureType": "field_natural",
                "originalOrAugmented": "original",
                "groupId": "unknown",
                "split": split,
                "labelVerificationStatus": "source_metadata_verified",
                "trainingOverlapStatus": "independent",
                "eligibleForFinalEvaluation": split == "final_test",
            })


def main() -> None:
    if DS_ROOT.exists():
        shutil.rmtree(DS_ROOT)
    for sp in ("reference", "calibration", "final_test"):
        for sub in ("tomato", "potato", "brinjal", "negatives"):
            (DS_ROOT / sp / sub).mkdir(parents=True, exist_ok=True)
    (DS_ROOT / "quarantine").mkdir(parents=True, exist_ok=True)
    (DS_ROOT / "manifests").mkdir(parents=True, exist_ok=True)

    manifest: List[Dict[str, Any]] = []
    quarantine_log: List[Dict[str, Any]] = []
    seen_sha: Dict[str, str] = {}
    seen_dhash: List[Tuple[str, str]] = []

    # 1. Potato (Shabrina et al. 2024, CC BY 4.0, uncontrolled field)
    collect_hf_dataset(
        dataset_id="Project-AgML/potato_leaf_disease_classification",
        crop="potato",
        label_map={
            2: ("healthy", "healthy", "Healthy"),
            5: ("late_blight", "infectious_disease", "Phytopthora"),
            1: ("early_blight_fungi", "infectious_disease", "Fungi"),
            4: ("pest_damage", "pest_damage", "Pest"),
        },
        quotas={
            "healthy": (20, 20, 60),
            "late_blight": (20, 20, 60),
            "early_blight_fungi": (20, 20, 60),
            "pest_damage": (10, 10, 20),
        },
        author_inst="Shabrina et al., 2024 (Data in Brief, AgML)",
        license_str="CC BY 4.0",
        field_or_lab="field_uncontrolled",
        overlap_status="independent",
        manifest=manifest,
        quarantine_log=quarantine_log,
        seen_sha=seen_sha,
        seen_dhash=seen_dhash,
    )

    # 2. Brinjal (InriaXagriscienceFM, CC BY 4.0, Sri Lanka field)
    collect_hf_dataset(
        dataset_id="InriaXagriscienceFM/eggplant_aubergine_slif_brinjal_in_field_leaf_for_d_classifi",
        crop="brinjal",
        label_map={
            4: ("healthy", "healthy", "Healthy"),
            3: ("cercospora_leaf_spot", "infectious_disease", "Cercospora_Leaf_Spot"),
            7: ("powdery_mildew", "infectious_disease", "Powdery_Mildew"),
            2: ("bacterial_wilt", "infectious_disease", "Bacterial_Wilt"),
        },
        quotas={
            "healthy": (20, 20, 60),
            "cercospora_leaf_spot": (20, 20, 60),
            "powdery_mildew": (20, 20, 60),
            "bacterial_wilt": (20, 20, 60),
        },
        author_inst="Inria / Sri Lanka Agricultural Field Collection",
        license_str="CC BY 4.0",
        field_or_lab="field_uncontrolled",
        overlap_status="independent",
        manifest=manifest,
        quarantine_log=quarantine_log,
        seen_sha=seen_sha,
        seen_dhash=seen_dhash,
    )

    # 3. Tomato (PlantDoc CC BY 4.0 — flagged potential_overlap_with_leafnet)
    collect_plantdoc_tomato(manifest, quarantine_log, seen_sha, seen_dhash)

    # 4. Negative & unknown field images (Wikimedia Commons)
    collect_wikimedia_negatives(manifest, quarantine_log, seen_sha, seen_dhash)

    # Save manifests & stats
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    (DOCS_DIR / "cd2_3b_dataset_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    (DS_ROOT / "manifests" / "dataset_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    # Compute statistics
    by_split = Counter(m["split"] for m in manifest)
    by_crop_cond = defaultdict(lambda: Counter())
    for m in manifest:
        by_crop_cond[f"{m['crop']}:{m['condition']}"][m["split"]] += 1

    total_bytes = sum(p.stat().st_size for p in DS_ROOT.rglob("*.jpg"))
    stats = {
        "totalImages": len(manifest),
        "quarantinedCount": len(quarantine_log),
        "retainedSizeMB": round(total_bytes / (1024 * 1024), 2),
        "freeSpaceGB": round(check_free_gb(), 2),
        "bySplit": dict(by_split),
        "byCropAndCondition": {k: dict(v) for k, v in sorted(by_crop_cond.items())},
    }
    (DOCS_DIR / "cd2_3b_dataset_statistics.json").write_text(json.dumps(stats, indent=2), encoding="utf-8")
    (DOCS_DIR / "cd2_3b_leakage_report.json").write_text(
        json.dumps({"quarantinedCount": len(quarantine_log), "quarantined": quarantine_log}, indent=2),
        encoding="utf-8",
    )

    attribution = [
        {"dataset": "Project-AgML/potato_leaf_disease_classification", "citation": "Shabrina et al., Data in Brief 52 (2024) 109955", "license": "CC BY 4.0"},
        {"dataset": "InriaXagriscienceFM/eggplant_aubergine_slif_brinjal_in_field_leaf_for_d_classifi", "citation": "InriaXagriscienceFM / Sri Lanka Field Eggplant Dataset", "license": "CC BY 4.0"},
        {"dataset": "pratikkayal/PlantDoc-Dataset", "citation": "Singh et al., ACM India CoDS-COMAD 2020", "license": "CC BY 4.0"},
        {"dataset": "Wikimedia Commons", "citation": "Wikimedia Commons Contributors (per-file URLs in manifest)", "license": "CC BY / CC0 / Public Domain"},
    ]
    (DOCS_DIR / "cd2_3b_source_attribution.json").write_text(json.dumps(attribution, indent=2), encoding="utf-8")
    print("COLLECTION COMPLETE:", json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
