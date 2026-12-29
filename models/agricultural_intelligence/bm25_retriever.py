"""Pure-Python BM25Okapi retriever with Unicode normalization, negation guard, and Tamil/Tanglish aliases."""

from __future__ import annotations

import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

KB_DIR = Path(__file__).resolve().parent / "knowledge_base"
PASSAGES_PATH = KB_DIR / "rag_passages_v1.json"
ALIASES_PATH = KB_DIR / "rag_aliases.json"

_TOKEN_RE = re.compile(r"[\w\u0B80-\u0BFF]+", re.UNICODE)


def load_passages_and_aliases() -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    with open(PASSAGES_PATH, "r", encoding="utf-8") as f:
        passages = json.load(f).get("passages", [])
    with open(ALIASES_PATH, "r", encoding="utf-8") as f:
        aliases = json.load(f)
    return passages, aliases


def is_passage_eligible(
    passage: Dict[str, Any],
    crop: Optional[str] = None,
    language: Optional[str] = None,
    topic: Optional[str] = None,
) -> bool:
    if passage.get("reviewState") != "approved":
        return False
    if passage.get("permittedUse") != "explanation":
        return False
    if crop:
        norm_crop = crop.strip().lower()
        p_crop = str(passage.get("crop") or "general").strip().lower()
        if p_crop not in ("general", norm_crop):
            return False
    if topic:
        p_topic = str(passage.get("topic") or "").strip().lower()
        if p_topic and p_topic != topic.strip().lower():
            return False
    if language:
        p_lang = str(passage.get("language") or "en").strip().lower()
        if p_lang != language.strip().lower():
            return False
    return True


def normalize_and_tokenize(text: str, aliases: Dict[str, Any]) -> List[str]:
    norm = unicodedata.normalize("NFC", text or "").lower()
    # Preserve negation phrases before splitting
    for phrase in aliases.get("negationPhrases", []):
        p_norm = unicodedata.normalize("NFC", phrase).lower()
        if p_norm in norm:
            norm = norm.replace(p_norm, f" {p_norm.replace(' ', '_')} ")

    raw_tokens = _TOKEN_RE.findall(norm)
    tokens = list(raw_tokens)

    # Expand reviewed crop & topic aliases without collapsing negations
    if "not_low" not in tokens and "குறைவு_இல்லை" not in tokens:
        for canonical, group_map in (
            ("crop", aliases.get("cropAliases", {})),
            ("topic", aliases.get("topicAliases", {})),
        ):
            for key, terms in group_map.items():
                for term in terms:
                    t_norm = unicodedata.normalize("NFC", term).lower()
                    if t_norm in norm:
                        tokens.append(f"{canonical}_{key}")
                        break

    return tokens


class BM25PassageRetriever:
    def __init__(self, k1: float = 1.5, b: float = 0.75) -> None:
        self.k1 = k1
        self.b = b
        self.passages, self.aliases = load_passages_and_aliases()
        self._doc_tokens: Dict[str, List[str]] = {}
        for p in self.passages:
            combined = f"{p.get('heading', '')} {p.get('section', '')} {p.get('text', '')} {p.get('topic', '')} {p.get('crop', '')}"
            self._doc_tokens[p["id"]] = normalize_and_tokenize(combined, self.aliases)

    def search(
        self,
        query: str,
        crop: Optional[str] = None,
        language: Optional[str] = None,
        topic: Optional[str] = None,
        top_k: int = 10,
    ) -> List[Dict[str, Any]]:
        eligible = [p for p in self.passages if is_passage_eligible(p, crop=crop, language=language, topic=topic)]
        if not eligible or not query.strip():
            return []

        q_tokens = normalize_and_tokenize(query, self.aliases)
        if not q_tokens:
            return []

        n_docs = len(eligible)
        doc_freqs: Counter = Counter()
        lengths: List[int] = []
        for p in eligible:
            toks = self._doc_tokens[p["id"]]
            lengths.append(len(toks))
            for t in set(toks):
                doc_freqs[t] += 1
        avg_dl = sum(lengths) / max(1, len(lengths))

        scored: List[Tuple[float, Dict[str, Any]]] = []
        for p, dl in zip(eligible, lengths):
            toks = self._doc_tokens[p["id"]]
            tf_map = Counter(toks)
            score = 0.0
            for qt in set(q_tokens):
                df = doc_freqs.get(qt, 0)
                if df == 0:
                    continue
                idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
                tf = tf_map.get(qt, 0)
                if tf > 0:
                    denom = tf + self.k1 * (1.0 - self.b + self.b * (dl / max(1.0, avg_dl)))
                    score += idf * (tf * (self.k1 + 1.0)) / denom
            if score > 0.0:
                scored.append((score, p))

        scored.sort(key=lambda x: x[0], reverse=True)
        results: List[Dict[str, Any]] = []
        for rank, (sc, p) in enumerate(scored[:top_k], start=1):
            results.append({**p, "bm25Score": round(sc, 4), "bm25Rank": rank})
        return results
