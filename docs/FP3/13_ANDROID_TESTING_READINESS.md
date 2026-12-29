# 13 — Android Testing Readiness Checklist (For FP4)

## Pre-Flight Service Checklist (Laptop on Shared Wi-Fi / Hotspot)
1. Start FastAPI (`127.0.0.1:8000`) with `HF_HUB_OFFLINE=1`, `TRANSFORMERS_OFFLINE=1`, `DISEASE_AI_PROVIDER=mesabo`.
2. Start Express (`0.0.0.0:5001`) and confirm `GET http://<LAPTOP_IPV4>:5001/api/health` returns `200`.
3. Start Expo Metro in LAN mode (`npx expo start --lan --clear` inside `mobile app/`).
4. Confirm Windows Firewall allows inbound TCP on `5001` and `8081` on the active Wi-Fi profile.

## Physical Android (Expo Go) Verification Checklist for FP4
- [ ] Scan QR code in Expo Go and verify bundle loads without redbox errors
- [ ] Sign up / Sign in / Onboarding Step 1 Personal Details (`PUT /api/auth/user/:id`)
- [ ] Forgot Password 3-screen flow + Gmail OTP delivery + Login with new password
- [ ] Verify all 6 tabs: Home, My Farm, Tasks, Market, Livestock, Tools
- [ ] Disease Detection: capture/pick leaf photo → Express `5001` → FastAPI `8000` → M05 result + symptom check
- [ ] Floating AI Chatbot: test English, Tamil, weather, Erode onion price, and crop age queries
- [ ] Soil Health, Crop Suitability, Cattle Milk/Feed logging, and Offline queue/reconnect sync
