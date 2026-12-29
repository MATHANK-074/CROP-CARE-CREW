# AI6 Offline Behavior Report

## 1. Error & Offline Differentiation (`agriAssistantService.ts` + `FloatingKrishiAI.tsx`)
- **Offline (`checkIsOnline() === false`)**: Displays explicit offline notice (`You are currently offline. Live Farm Assistant responses require an internet connection.`) with a Retry button; does not claim full offline agricultural Q&A.
- **Auth Expired (`401` / `403` / missing token)**: Sets `errorType: 'auth_expired'` and prompts the user to sign in again.
- **API Timeout**: Sets `errorType: 'timeout'` and shows a retryable timeout message.
- **Backend Unavailable**: Sets `errorType: 'backend_unavailable'` and falls back only to the existing bundled soil offline note (`buildOfflineFallback`), clearly labeled as an offline note rather than a live backend answer.
- **Weather Provider / Missing Data / Stale Market**: Surfaces `WEATHER_PROVIDER_UNAVAILABLE`, `NO_SOIL_REPORT`, `MISSING_FARM_COORDINATES`, and `CACHED_DATED_OBSERVATION` transparently.
