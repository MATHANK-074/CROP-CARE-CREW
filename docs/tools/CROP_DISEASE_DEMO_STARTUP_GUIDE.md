# KrishiGuard — Crop Disease Demo Startup Guide (Windows PowerShell)

Use three PowerShell terminals to start the Python FastAPI V2 inference service, the Express backend, and the Expo mobile/web app.

---

## 1. Terminal 1 — Start Python FastAPI V2 Inference Service (Port 8000)

```powershell
cd E:\CROP-CARE-CREW
& "D:\krishiguard_venv_models\Scripts\python.exe" -m uvicorn models.api.disease_api_v2:app --host 127.0.0.1 --port 8000
```

**Verify FastAPI Health:**
```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/v2/disease/health
```
Expected: `status: ok`.

---

## 2. Terminal 2 — Start Express Backend (Port 5001)

Ensure `E:\CROP-CARE-CREW\server\.env` has MongoDB and JWT configured (plus optional `DISEASE_AI_BASE_URL=http://127.0.0.1:8000`):

```powershell
cd E:\CROP-CARE-CREW\server
npm start
```

**Verify Express + AI Gateway Health:**
```powershell
Invoke-RestMethod http://127.0.0.1:5001/api/tools/disease/health
```
Expected: `success: True`, `gateway: ok`, `aiService.reachable: True`.

---

## 3. Terminal 3 — Start Expo App

```powershell
cd "E:\CROP-CARE-CREW\mobile app"
npx expo start
```

---

## 4. Demonstration Walkthrough

1. Sign in to KrishiGuard and ensure the active farm has at least one active supported crop (e.g., **Tomato**, **Paddy / Rice**, **Groundnut**, **Maize**, **Sugarcane**, or **Potato**) in **My Farm**.
2. Open **Tools → Crop Disease Prediction**.
3. Confirm the active crop card is selected (single active crop is auto-selected).
4. Upload or capture a clear leaf photo of that crop and tap **Analyze Crop Disease**.
5. Review the **Disease Prediction Result** screen (predicted disease, raw model score, `ACCURACY_UNVALIDATED` notice, and verified TNAU/ICAR advisory where available).
6. Tap **View Prediction History** to confirm persistence across server/app restarts.

---

## 5. Troubleshooting

- **`aiService.reachable: False` on `/api/tools/disease/health`**: Ensure Terminal 1 (`uvicorn models.api.disease_api_v2:app --port 8000`) is running and no other process occupies port `8000`.
- **Unsupported crop notice on Disease Prediction**: Crops such as Onion, Banana, Turmeric, Cotton, Coconut, Carrot, and Garlic are not covered by `M01`–`M05`/`M11`. Add a supported crop cycle in **My Farm → Add Crop** for the demo.
- **MongoDB connection error**: Ensure local MongoDB service is running and `MONGODB_URI` in `server\.env` is valid.
