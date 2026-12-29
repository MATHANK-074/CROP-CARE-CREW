"""Local CPU intfloat/multilingual-e5-small embedding index with reproducible disk cache & rollback."""

from __future__ import annotations

import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from models.agricultural_intelligence.bm25_retriever import (
    is_passage_eligible,
    load_passages_and_aliases,
)

MODEL_NAME = "intfloat/multilingual-e5-small"
BASE_DIR = Path(__file__).resolve().parent
INDEX_DIR = BASE_DIR / "index_v1"
PREV_INDEX_DIR = BASE_DIR / "index_prev"


class SoilKnowledgeEmbeddingIndex:
    """Lazy CPU-only E5-small semantic index with disk persistence and deterministic fallback."""

    def __init__(self, model_name: str = MODEL_NAME) -> None:
        self.model_name = model_name
        self._tokenizer: Any = None
        self._model: Any = None
        self._model_revision: Optional[str] = None
        self._passages: List[Dict[str, Any]] = []
        self._vectors: Optional[np.ndarray] = None
        self._id_to_row: Dict[str, int] = {}
        self._unavailable_reason: Optional[str] = None

    def _corpus_checksum(self, passages: List[Dict[str, Any]]) -> str:
        raw = json.dumps([p["id"] + ":" + p["text"] for p in passages], sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def _ensure_model(self) -> bool:
        if self._model is not None and self._tokenizer is not None:
            return True
        if self._unavailable_reason is not None:
            return False
        try:
            import torch
            from transformers import AutoModel, AutoTokenizer

            self._tokenizer = AutoTokenizer.from_pretrained(self.model_name, local_files_only=True)
            self._model = AutoModel.from_pretrained(self.model_name, local_files_only=True)
            self._model.eval()
            self._model_revision = getattr(self._model.config, "_commit_hash", None) or "local-cached"
            return True
        except Exception as exc:
            self._unavailable_reason = str(exc)
            return False

    def _encode(self, texts: List[str]) -> Optional[np.ndarray]:
        if not self._ensure_model():
            return None
        import torch

        encoded = self._tokenizer(
            texts,
            padding=True,
            truncation=True,
            max_length=512,
            return_tensors="pt",
        )
        with torch.no_grad():
            outputs = self._model(**encoded)
            mask = encoded["attention_mask"].unsqueeze(-1).expand(outputs.last_hidden_state.size()).float()
            summed = torch.sum(outputs.last_hidden_state * mask, dim=1)
            counts = torch.clamp(mask.sum(dim=1), min=1e-9)
            emb = summed / counts
            emb = torch.nn.functional.normalize(emb, p=2, dim=1)
        return emb.cpu().numpy().astype(np.float32)

    def build_or_load_index(self, force_rebuild: bool = False) -> bool:
        passages, _ = load_passages_and_aliases()
        self._passages = passages
        checksum = self._corpus_checksum(passages)
        vec_file = INDEX_DIR / "e5_vectors.npz"
        manifest_file = INDEX_DIR / "index_manifest.json"

        if not force_rebuild and vec_file.exists() and manifest_file.exists():
            try:
                manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
                if manifest.get("corpusChecksum") == checksum:
                    loaded = np.load(vec_file)
                    self._vectors = loaded["vectors"]
                    self._id_to_row = {pid: idx for idx, pid in enumerate(manifest.get("passageIds", []))}
                    self._model_revision = manifest.get("modelRevision") or self._model_revision
                    return True
            except Exception:
                pass

        texts = [f"passage: {p.get('heading', '')}. {p.get('text', '')}" for p in passages]
        vecs = self._encode(texts)
        if vecs is None:
            return False

        # Atomic swap with rollback backup
        tmp_dir = BASE_DIR / "index_tmp"
        if tmp_dir.exists():
            shutil.rmtree(tmp_dir)
        tmp_dir.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(tmp_dir / "e5_vectors.npz", vectors=vecs)
        manifest = {
            "version": "1.0.0",
            "modelName": self.model_name,
            "modelRevision": self._model_revision,
            "dimensions": int(vecs.shape[1]),
            "passageCount": len(passages),
            "passageIds": [p["id"] for p in passages],
            "corpusChecksum": checksum,
            "builtAt": datetime.now(timezone.utc).isoformat(),
        }
        (tmp_dir / "index_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

        if INDEX_DIR.exists():
            if PREV_INDEX_DIR.exists():
                shutil.rmtree(PREV_INDEX_DIR)
            INDEX_DIR.rename(PREV_INDEX_DIR)
        tmp_dir.rename(INDEX_DIR)

        self._vectors = vecs
        self._id_to_row = {p["id"]: idx for idx, p in enumerate(passages)}
        return True

    def search(
        self,
        query: str,
        crop: Optional[str] = None,
        language: Optional[str] = None,
        topic: Optional[str] = None,
        top_k: int = 10,
    ) -> Tuple[bool, List[Dict[str, Any]], Optional[str]]:
        if not query.strip():
            return False, [], self._model_revision
        if self._vectors is None and not self.build_or_load_index():
            return False, [], self._model_revision
        q_vec = self._encode([f"query: {query.strip()}"])
        if q_vec is None or self._vectors is None:
            return False, [], self._model_revision

        eligible = [p for p in self._passages if is_passage_eligible(p, crop=crop, language=language, topic=topic)]
        if not eligible:
            return True, [], self._model_revision

        scored: List[Tuple[float, Dict[str, Any]]] = []
        for p in eligible:
            row = self._id_to_row.get(p["id"])
            if row is None:
                continue
            sim = float(np.dot(self._vectors[row], q_vec[0]))
            scored.append((sim, p))

        scored.sort(key=lambda x: x[0], reverse=True)
        results: List[Dict[str, Any]] = []
        for rank, (sc, p) in enumerate(scored[:top_k], start=1):
            results.append({**p, "e5Score": round(sc, 4), "e5Rank": rank})
        return True, results, self._model_revision
