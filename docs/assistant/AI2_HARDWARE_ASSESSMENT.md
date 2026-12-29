# AI2 — Hardware Assessment & Deployment Feasibility

## 1. Inspected Development Laptop Hardware
- **OS**: Microsoft Windows 11 Pro (64-bit)
- **CPU**: 12th Gen Intel(R) Core(TM) i5-1235U (10 cores, 12 logical processors)
- **System RAM**: ~15.65 GB total (`16,412,352` KB), ~4.98 GB free (`5,222,580` KB)
- **GPU**: Intel(R) Iris(R) Xe Graphics (integrated; ~2 GB shared `AdapterRAM`; **no dedicated CUDA GPU**)
- **Storage**: `C:` `105.32 GB` free, `D:` `116.17 GB` free, `E:` `4.45 GB` free
- **Python Environment (`D:\krishiguard_venv_models`)**: `torch 2.16.0+cpu`, `transformers 5.27.1` (`onnxruntime`, `llama-cpp-python`, `accelerate`, `peft` not installed)

## 2. Target Mobile Constraints
- Budget Android devices (Android 13/14) with **3–4 GB RAM** cannot reliably host multi-billion-parameter LLMs on-device alongside React Native/Expo and camera/image buffers.

## 3. Feasible Deployment Recommendation (For AI3 Review)
- **Recommended Primary Architecture**: Retrieval-augmented deterministic responses over `krishiguard_chatbot_knowledge_index_v1.json` + authorized backend tool calls, optionally paired with a **small quantized CPU-friendly model (0.5B–1.5B GGUF/INT4, e.g. Qwen2.5-0.5B/1.5B or Gemma-2-2B INT4)** on the backend server (hosted on `D:` drive, not `E:` due to `4.45 GB` free limit), rather than running a large LLM on 3–4 GB mobile devices.
- No models were downloaded or installed in AI2.
