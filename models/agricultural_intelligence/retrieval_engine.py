"""Hybrid BM25 + E5-small retrieval engine with Reciprocal Rank Fusion (RRF k=60)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from models.agricultural_intelligence.bm25_retriever import BM25PassageRetriever
from models.agricultural_intelligence.embedding_index import SoilKnowledgeEmbeddingIndex

RRF_K = 60
MIN_E5_RELEVANCE = 0.72


class SoilSemanticRetriever:
    def __init__(self) -> None:
        self._bm25 = BM25PassageRetriever()
        self._e5 = SoilKnowledgeEmbeddingIndex()

    def retrieve(
        self,
        query: str,
        language: str = "en",
        top_k: int = 3,
        crop: Optional[str] = None,
        topic: Optional[str] = None,
        mode: str = "hybrid",
    ) -> Dict[str, Any]:
        if not query or not query.strip():
            return {
                "used": False,
                "mode": "insufficient_query",
                "retrieval_mode": mode,
                "model_revision": None,
                "matches": [],
            }

        bm25_hits: List[Dict[str, Any]] = []
        e5_hits: List[Dict[str, Any]] = []
        e5_ok = False
        model_rev: Optional[str] = None

        if mode in ("hybrid", "bm25_only"):
            bm25_hits = self._bm25.search(query=query, crop=crop, language=language, topic=topic, top_k=10)

        if mode in ("hybrid", "e5_only"):
            e5_ok, e5_hits, model_rev = self._e5.search(
                query=query, crop=crop, language=language, topic=topic, top_k=10
            )

        # Fallback if E5 checkpoint is absent during hybrid mode
        effective_mode = mode
        if mode == "hybrid" and not e5_ok:
            effective_mode = "bm25_fallback"
        elif mode == "e5_only" and not e5_ok:
            return {
                "used": False,
                "mode": "deterministic_fallback",
                "retrieval_mode": effective_mode,
                "model_revision": model_rev,
                "matches": [],
            }

        # Reciprocal Rank Fusion (1 / (60 + rank))
        fused: Dict[str, Dict[str, Any]] = {}
        for h in bm25_hits:
            pid = h["id"]
            fused.setdefault(pid, {"passage": h, "rrf": 0.0})
            fused[pid]["rrf"] += 1.0 / (RRF_K + h["bm25Rank"])
            fused[pid]["passage"]["bm25Score"] = h["bm25Score"]
            fused[pid]["passage"]["bm25Rank"] = h["bm25Rank"]

        for h in e5_hits:
            if h.get("e5Score", 0.0) < MIN_E5_RELEVANCE and not bm25_hits:
                continue
            pid = h["id"]
            fused.setdefault(pid, {"passage": h, "rrf": 0.0})
            fused[pid]["rrf"] += 1.0 / (RRF_K + h["e5Rank"])
            fused[pid]["passage"]["e5Score"] = h["e5Score"]
            fused[pid]["passage"]["e5Rank"] = h["e5Rank"]

        ranked = sorted(fused.values(), key=lambda x: x["rrf"], reverse=True)

        # Deduplicate by sourceId + primary claimId and select up to top_k (max 3)
        seen_keys = set()
        matches: List[Dict[str, Any]] = []
        limit = max(1, min(int(top_k or 3), 3))
        for item in ranked:
            p = item["passage"]
            claims = p.get("supportedClaims") or []
            if not claims:
                continue
            dedup_key = (p.get("sourceId"), claims[0].get("claimId"))
            if dedup_key in seen_keys:
                continue
            seen_keys.add(dedup_key)
            matches.append(
                {
                    "id": p["id"],
                    "sourceId": p["sourceId"],
                    "registryRef": p.get("registryRef"),
                    "heading": p.get("heading"),
                    "title": p.get("heading"),
                    "section": p.get("section"),
                    "crop": p.get("crop"),
                    "topic": p.get("topic"),
                    "language": p.get("language"),
                    "text": p.get("text"),
                    "supportedClaims": claims,
                    "rrfScore": round(item["rrf"], 4),
                    "score": round(item["rrf"], 4),
                    "bm25Score": p.get("bm25Score"),
                    "e5Score": p.get("e5Score"),
                }
            )
            if len(matches) >= limit:
                break

        if not matches:
            return {
                "used": False,
                "mode": "abstained_no_eligible_evidence",
                "retrieval_mode": effective_mode,
                "model_revision": model_rev,
                "matches": [],
            }

        return {
            "used": True,
            "mode": "hybrid_bm25_e5" if effective_mode == "hybrid" and e5_ok else effective_mode,
            "retrieval_mode": effective_mode,
            "model_revision": model_rev,
            "matches": matches,
        }
