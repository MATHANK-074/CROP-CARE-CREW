# KrishiGuard — Getting Started Guide

## Prerequisites
- **Node.js:** v20+ recommended
- **Python:** 3.10+ (for FastAPI disease inference)
- **MongoDB:** MongoDB Atlas or local MongoDB instance
- **Mobile:** Expo Go (SDK 58) on Android or an Android development build

## 1. Clone Repository
```bash
git clone https://github.com/MATHANK-074/CROP-CARE-CREW.git
cd CROP-CARE-CREW
```

## 2. Configure & Start Express Backend
```bash
cd server
npm install
cp .env.example .env
# Edit .env with MONGODB_URI, JWT_SECRET, SMTP/SendGrid, DATA_GOV_API_KEY, etc.
npm start
```
Verify backend health:
```bash
curl http://localhost:5001/api/health
```

## 3. Configure & Start FastAPI Disease Inference (Optional for Local AI Screening)
```bash
# From repository root (CROP-CARE-CREW)
pip install fastapi uvicorn pillow torch transformers safetensors
uvicorn models.api.disease_api_v2:app --host 0.0.0.0 --port 8000
```
Verify disease service health:
```bash
curl http://localhost:8000/api/v2/disease/health
```

## 4. Start Expo Mobile Application
Note the space in the `mobile app` directory name:
```bash
cd "mobile app"
npm install
npx expo start --lan
```
- **Expo Go:** Supports email/OTP auth, farms, tasks, market intelligence, offline SQLite, chatbot, crop suitability, and soil tools. Native Google Sign-In (`@react-native-google-signin/google-signin`) is safely skipped in Expo Go and requires a custom Android dev build or APK (`eas build --profile development`).
- **Windows Expo Web:** Press `w` in Metro CLI or run `npm run web` (`http://localhost:8081`).
