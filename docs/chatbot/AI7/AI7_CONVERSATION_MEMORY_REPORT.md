# AI7 Conversation Memory Report

Verified in `server/tests/ai7LiveAndMemory.test.js` (`14/14` passed):
1. **Weather -> Tomorrow Follow-up**: `"What is the temperature now?"` (`weather_now`) followed by `"What about tomorrow?"` resolved to `weather_forecast` (`LIVE_FORECAST`, `2026-12-29`) using the same farm context.
2. **Crop Symptom Follow-up**: `"My tomato leaves are turning yellow."` followed by `"Mostly the older leaves."` returned HTTP `200` without claiming a confirmed diagnosis.
3. **Soil Report -> pH Follow-up**: `"Show my soil report."` followed by `"What is the pH?"` preserved `soil_report` intent and returned `pH 7.3`.
4. **Farm Switching**: Switching from `ai7_f1` (`Erode Farm`) to `ai7_f2` (`Salem Plot`) reset `lastIntent`, `currentTopic`, `clarificationState`, `selectedCrop`, and `selectedAnimal` and returned `farmContext.farmName === 'Salem Plot'`.
