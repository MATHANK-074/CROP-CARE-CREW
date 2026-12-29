# Crop-Specific Model Routing & Benchmark Report

## 1. Root Cause Analysis (`Tomato` -> `M04` -> `Soybean__healthy`)
- `PREFERRED_ROUTES` in `models/router/crop_router.py` previously only defined `rice`, `maize`, and `sugarcane`.
- When `tomato` was requested, `select_model_for_crop()` fell back to iterating `model_class_coverage.json` in dictionary order (`M02`, `M03`, `M04`, `M05`) and selected `M04` (88-class NFNet-F1) instead of `M05` (38-class PlantVillage ResNet50).

## 2. Routing Update
- Added `"tomato": ["M05", "M04"]` to `PREFERRED_ROUTES` in [models/router/crop_router.py](file:///E:/CROP-CARE-CREW/models/router/crop_router.py).
- `M05` (`mesabo/agri-plant-disease-resnet50`) has 10 dedicated Tomato classes and faster CPU inference (`123.48 ms` vs `423.65 ms` for `M04`).

## 3. Frontend Error Handling
- Updated [app/src/components/DetectDisease.jsx](file:///E:/CROP-CARE-CREW/app/src/components/DetectDisease.jsx) to display:
  `"Unable to reliably identify the crop disease. Please upload another clear image or consult an agricultural expert."`
  (Tamil: `"பயிர் நோயை நம்பகமாக கண்டறிய முடியவில்லை. தயவுசெய்து தெளிவான மற்றொரு புகைப்படத்தை பதிவேற்றவும் அல்லது வேளாண் நிபுணரை அணுகவும்."`)

## 4. Verification
- **Regression Tests:** `18/18` passed.
- **Live API V2:** Restarted on `http://127.0.0.1:8099`.
- **Remaining Limitation:** Diagnostic accuracy on real field images remains `ACCURACY_UNVALIDATED`.
