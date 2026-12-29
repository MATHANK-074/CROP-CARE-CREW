# AI4 — Offline Verification Report

## 1. Backend Offline Test (`ai4ChatbotIntelligence.test.js`, Test 5)
- Overrode `globalThis.fetch` to throw `OFFLINE_NETWORK_DISABLED`.
- `handleAssistantQuery` returned `200 OK` (`success: true`) with verified `sourceReferences` and `0` external API calls.

## 2. Backend vs. Mobile Offline Distinction
- **Backend Offline Intelligence**: Operational in `BM25_ONLY_DEGRADED` mode (and ready for `LOCAL_ONNX_E5_READY` once `provisionE5Model.js` is run on a network with `us.aws.cdn.hf.co` access).
- **Mobile-Device Offline Intelligence**: A mobile device that cannot reach the Express backend falls back to `agriAssistantService.ts` Soil Health offline rules (`buildOfflineFallback`), not the full 260-record AI4 engine.
