# M10 Turmeric Integration Plan (Awaiting Approval)

1. **Download:** `mobilenet_final.keras` (`43.65 MB`) into `models/turmeric_mobilenet/` with SHA-256 verification.
2. **Isolated Inspection:** Create `D:\krishiguard_venv_tf` (`tensorflow-cpu`) and load with `safe_mode=True` to verify input shape, output classes, and CPU inference.
3. **Class Mapping:** Verify ordered class labels before enabling `turmeric -> M10` in `crop_router.py`.
