# CS2.6 — Known Limitations

1. **Physical Device / Emulator Airplane-Mode Verification:** Automated parity and offline unit/integration suites ran on Node.js; live Android 13/14 physical-device airplane-mode & app-restart verification remains pending manual testing by the user.
2. **Knowledge Base Scope:** Bundled KB covers 12 crops (`research_seed_requires_local_agronomist_validation`); horticulture crops and `High Altitude & Hilly` (Nilgiris) remain outside scope.
3. **Auth Prerequisites:** Fresh-install offline calculation requires a locally authenticated user session and authorized farm context; unauthenticated offline usage is intentionally blocked.
