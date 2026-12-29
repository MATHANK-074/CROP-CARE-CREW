# 06 — Physical Device Test Checklist (For On-Device Android Verification)

Physical Android verification (`NOT_TESTED` in automated headless runs) should verify:
- [ ] First install & email/password login → reopen app → lands directly on `/home` without Welcome/Login flash
- [ ] Force-stop Android app → reopen → session restored from Android Keystore (`SecureStore`)
- [ ] Restart Android device → reopen → session restored, selected farm & Tamil/English language preserved
- [ ] Incomplete onboarding → force-stop → reopen offline/online → resumes at saved onboarding step
- [ ] Airplane mode on startup → opens `/home` with cached data → disable airplane mode → foreground resume validates & syncs
- [ ] Manual logout → reopen → lands on Welcome/Login; another user's cached records are inaccessible
- [ ] Forgot password reset on another device/session → current Android session returns `401` and requires re-login
- [ ] Google Sign-In session restoration & switching accounts
