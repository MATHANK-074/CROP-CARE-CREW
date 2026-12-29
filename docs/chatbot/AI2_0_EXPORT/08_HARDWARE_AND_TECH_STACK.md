# 08 — Hardware and Tech Stack

## 1. Inspected Development Laptop Hardware
- **OS**: Microsoft Windows 11 Pro (64-bit)
- **CPU**: 12th Gen Intel(R) Core(TM) i5-1235U (10 cores, 12 logical processors)
- **RAM**: ~15.65 GB total (`16,412,352` KB), ~4.98 GB free (`5,222,580` KB)
- **GPU**: Intel(R) Iris(R) Xe Graphics (integrated; ~2 GB shared `AdapterRAM`; **no dedicated CUDA GPU**)
- **Storage**: `C:` `105.32 GB` free, `D:` `116.17 GB` free, `E:` `4.45 GB` free

## 2. Software & Runtime Stack
- **Node.js**: `v26.13.1` (Express.js + Mongoose + MongoDB)
- **Python**: `3.12.10` (`D:\krishiguard_venv_models` has `torch 2.16.0+cpu`, `transformers 5.27.1`; `onnxruntime`, `llama-cpp-python`, `accelerate`, `peft` not installed)
- **Mobile Storage**: SQLite (`expo-sqlite` native) + `AsyncStorage` + web fallback
- **Vector Search**: No vector database currently deployed; deterministic JSON + keyword/rule retrieval only.

## 3. Target Mobile Constraints & Feasibility
- Budget Android targets (`3–4 GB RAM`) cannot run multi-billion-parameter LLMs locally.
- Feasible backend hybrid RAG architecture: deterministic retrieval over `krishiguard_chatbot_knowledge_index_v1.json` + authorized backend tool calling + optional quantized `0.5B–1.5B` CPU-friendly model on `D:` drive.
