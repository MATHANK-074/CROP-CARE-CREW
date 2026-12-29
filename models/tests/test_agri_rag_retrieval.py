"""Focused evaluation & regression tests for Hybrid BM25 + E5-small Agricultural RAG."""

from __future__ import annotations

import time
from models.agricultural_intelligence.retrieval_engine import SoilSemanticRetriever

EVAL_CASES = [
    {
        "intent": "low_oc_en",
        "query": "My soil report says organic carbon is low. What can I do?",
        "language": "en",
        "crop": "tomato",
        "expected_sources": {"TNAU-OM", "TNAU-COMPOSTING", "TNAU-TOMATO-SOIL"},
    },
    {
        "intent": "low_oc_ta",
        "query": "என் மண்ணில் கரிமச் சத்து குறைவாக உள்ளது. என்ன செய்யலாம்?",
        "language": "ta",
        "crop": "tomato",
        "expected_sources": {"TNAU-OM", "TNAU-COMPOSTING", "TNAU-TOMATO-SOIL"},
    },
    {
        "intent": "low_oc_tanglish",
        "query": "Mannula organic carbon kammi. Enna pannalaam?",
        "language": "en",
        "crop": "tomato",
        "expected_sources": {"TNAU-OM", "TNAU-COMPOSTING", "TNAU-TOMATO-SOIL"},
    },
    {
        "intent": "high_ph_gypsum",
        "query": "Soil pH is high. Is gypsum necessary?",
        "language": "en",
        "crop": None,
        "expected_sources": {"TNAU-SOIL-CONSTRAINTS"},
    },
    {
        "intent": "paddy_nitrogen_ta",
        "query": "நெல் பயிருக்கு தழைச்சத்து மேலாண்மை",
        "language": "ta",
        "crop": "paddy",
        "expected_sources": {"TNAU-PADDY-NUTR"},
    },
    {
        "intent": "paddy_suitability_en",
        "query": "Can I grow paddy in my plot this season?",
        "language": "en",
        "crop": "paddy",
        "expected_sources": {"TNAU-RICE-SEASONS"},
    },
]


def run_eval() -> None:
    retriever = SoilSemanticRetriever()

    # 1. Quarantined & cross-crop safety assertions
    res_tomato = retriever.retrieve(
        query="tomato chilli organic carbon stcr sodic",
        language="en",
        crop="tomato",
        mode="hybrid",
        top_k=3,
    )
    returned_ids = {m["id"] for m in res_tomato["matches"]}
    assert "TNAU-CHILLI-QUARANTINED-01" not in returned_ids, "Quarantined chilli page leaked!"
    assert "TNAU-OC-DISPUTED-01" not in returned_ids, "Quarantined OC rule leaked!"
    assert "ICAR-STCR-RICE-SODIC-01" not in returned_ids, "Rice STCR leaked to tomato!"

    # 2. Compare BM25-only, E5-only, and Hybrid on the same evaluation set
    for mode in ("bm25_only", "e5_only", "hybrid"):
        hits = 0
        latencies = []
        model_rev = None
        for case in EVAL_CASES:
            t0 = time.perf_counter()
            out = retriever.retrieve(
                query=case["query"],
                language=case["language"],
                crop=case["crop"],
                mode=mode,
                top_k=3,
            )
            dt_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(dt_ms)
            model_rev = out.get("model_revision") or model_rev
            got_sources = {m["sourceId"] for m in out["matches"]}
            if got_sources & case["expected_sources"]:
                hits += 1
        pct = round(100.0 * hits / len(EVAL_CASES), 1)
        avg_ms = round(sum(latencies) / len(latencies), 1)
        print(f"MODE={mode} | Hit@3={hits}/{len(EVAL_CASES)} ({pct}%) | avg_ms={avg_ms} | model_rev={model_rev}")

    # 3. Live Tamil hybrid test assertion
    ta_res = retriever.retrieve(
        query="என் மண்ணில் கரிமச் சத்து குறைவாக உள்ளது. என்ன செய்யலாம்?",
        language="ta",
        crop="tomato",
        mode="hybrid",
        top_k=3,
    )
    print("LIVE_TAMIL_HYBRID:", ta_res["mode"], [m["id"] for m in ta_res["matches"]])
    assert ta_res["used"] is True
    assert ta_res["mode"] == "hybrid_bm25_e5", f"Expected live E5 hybrid, got {ta_res['mode']}"
    assert len(ta_res["matches"]) >= 1
    print("PASS: All Python Hybrid RAG retrieval tests passed.")


if __name__ == "__main__":
    run_eval()
