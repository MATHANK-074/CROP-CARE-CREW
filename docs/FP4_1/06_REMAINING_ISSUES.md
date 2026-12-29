# 06 — Remaining Issues & Verification Scope (FP4.1)

1. **Physical Android Device Verification (`NOT_TESTED`):** Physical Android testing via Expo Go (keyboard behavior, system nav bar, real touch feel across 320px–430px devices) has not yet been executed and is scheduled for FP4.
2. **Automated Browser Screenshots (`NOT_TESTED`):** Automated Chrome DevTools screenshot capture remains blocked until Chrome remote debugging (`DevToolsActivePort`) is enabled.
3. **ESLint Not Configured (`npx expo lint`):** `mobile app/` has no ESLint config (`No ESLint config found`), and `npx expo lint` cannot write to `C:\Users\matha\.expo\` inside the sandbox. TypeScript (`npx tsc --noEmit`) passed with `0` errors.
