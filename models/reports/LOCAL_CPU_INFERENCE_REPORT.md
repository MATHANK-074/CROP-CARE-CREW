# Local CPU Inference Report (M02–M05)

**Python:** `D:\krishiguard_venv_models\Scripts\python.exe` (3.12.10, `torch 2.16.0+cpu`)  
**Test Input:** 224x224 synthetic RGB smoke-test image (`ACCURACY_UNVALIDATED`)

| Model ID | Crop Routed | Status | Inference Latency (ms) | RAM Delta (MB) | Top-1 Output |
|---|---|---|---|---|---|
| **M02** | `rice` | `OK` | `64.46` | `-10.7` | `Leaf Blast` (`0.466857`) |
| **M03** | `maize` | `OK` | `91.29` | `13.9` | `Rice_Blast Disease` (`0.997895`) |
| **M04** | `sugarcane` | `OK` | `423.65` | `518.7` | `Wheat__brown_rust` (`0.991823`) |
| **M05** | `maize` | `OK` | `123.48` | `81.5` | `Blueberry___healthy` (`0.393981`) |

> **Note:** M01 remains disabled (`INFERENCE_FAILED`).
