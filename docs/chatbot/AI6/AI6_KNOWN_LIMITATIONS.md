# AI6 Known Limitations

1. **Browser & Device UI Verification Blocked**: Chrome remote debugging (`DevToolsActivePort`) was not enabled in this environment, so Expo Web responsive screenshots (`320px`, `360px`, `390px`, `430px`) and physical Android device testing could not be executed.
2. **External Network Unavailable During E2E**: Outbound internet access to `api.open-meteo.com` and MongoDB Atlas was unavailable during testing; live Open-Meteo weather responses could not be verified over the network (verified honest `WEATHER_PROVIDER_UNAVAILABLE` handling instead), while MongoDB E2E was verified against local `mongod` (`127.0.0.1:27017`).
3. **Read-Only Scope**: Mutation tools (`create_confirmed_followup_task`, IoT actuation) remain intentionally disabled until reviewed for AI7+.
4. **Offline Q&A Scope**: The full AI4/AI5 engine runs on the Express backend; offline mobile fallback is limited to the existing bundled soil rules notice.
