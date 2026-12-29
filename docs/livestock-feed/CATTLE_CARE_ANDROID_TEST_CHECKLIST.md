# Cattle Care V2 — Physical Android Device Test Checklist

1. **Register Cow Without Feed Plan:**
   - Open `Livestock → + Add Cow` → register an Adult Lactating Cow.
   - Open `Tasks → Today's Work` → filter `Cattle Care` → verify automatic daily care checks appear immediately without creating a `CattleFeedPlan`.
2. **Cattle Summary & Routine Toggles:**
   - Open `Livestock → tap cow card` → verify Automatic Care Profile, today's pending/completed counts, and toggle `Daily Cattle Feeding` / `Morning Milk Recording`.
   - Return to `Tasks` → verify newly enabled routine tasks appear.
3. **Complete & Offline Persistence:**
   - Turn on Airplane Mode → mark a cattle care task Done → close and reopen the app → verify pending sync state persists.
   - Reconnect to internet → verify task syncs cleanly without duplicates.
4. **Tamil Language Switching:**
   - Switch app language to Tamil (`தமிழ்`) → verify cattle task titles, `கால்நடை பராமரிப்பு` / `தீவனம்` filters, safety warnings, and cattle summary labels render cleanly without clipping or raw enums.
5. **Account & Farm Switching:**
   - Switch farm / sign out and sign in as another user → verify no cached cattle tasks leak across farms or accounts.
