# 08 — Chatbot Regression Report (FP3)

All 9 requested queries were verified with zero `undefined` or `null` leakage and zero external LLM APIs:

| Query | Intent | Evidence / Behavior |
|---|---|---|
| `"What is the temperature now?"` | `weather_now` | Live weather tool (`NO_FARMS` when probe user has no farm; live Open-Meteo `27.6°C` in `ai7LiveAndMemory.test.js`) |
| `"Will it rain tomorrow?"` | `weather_forecast` | Forecast tool (`ai7LiveAndMemory.test.js` `24–32.9°C, rain probability 37%`) |
| `"Onion price in my area"` | `market_price` | Clarifies district when missing; prioritizes Erode (`marketDistrictScoping.test.js`: `9/9` passed, never silently substitutes Tiruppur) |
| `"How many days since I planted my onion?"` | `crop_age_personal` | Resolves personal cultivation record age (`chatbotIntentContextFix.test.js`: `25/25` passed) |
| `"How many days since potato cultivation?"` | `crop_duration_ambiguous` | Fixed `(?:after\|since)` regex -> asks clarification: growing days vs harvest duration |
| `"How many days are needed for onion cultivation?"` | `crop_duration_general` | Asks `small_onion` vs `big_onion` clarification, never returns planting months or soil pH |
| `"Is planting in the morning or evening better?"` | `planting_time` | Returns verified cooler morning/evening guidance (`LIMITED_KNOWLEDGE_DISCLOSED`) |
| `"En farm soil pH evlo?"` | `soil_report` | Routes to farm soil report tool |
| `"Innaiku enna work iruku?"` | `tasks_today` | Routes to today's farm tasks tool |

Suites passed after final `intentClassifier.js` edit: `chatbotIntentContextFix.test.js` (`25/25`), `chatbotAttributeRelevance.test.js` (`45/45`), `ai4ChatbotIntelligence.test.js` (`5/5`), `ai7LiveAndMemory.test.js` (`14/14`), `marketDistrictScoping.test.js` (`9/9`).
