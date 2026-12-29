# Complete Model Reliability Audit & Benchmark

- **Cherry Investigation:**
  - Supported Cherry classes in `M04` & `M05`: `Cherry__healthy`, `Cherry__powdery_mildew`, `Cherry_(including_sour)___healthy`, `Cherry_(including_sour)___Powdery_mildew`.
  - **Cherry Leaf Spot** is **not** in `M04` or `M05` training classes.
  - Added `"cherry": ["M05", "M04"]` to `PREFERRED_ROUTES` in `crop_router.py`.
- **Verification:** `18/18` regression tests passed; `GET /api/v2/disease/supported-crops` now returns `supported_diseases` per crop, and `DetectDisease.jsx` displays them under the crop selector.
