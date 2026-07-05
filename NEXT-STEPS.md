# Pomodoro Rounds — shipped ✅

**Submitted to App Review on July 5, 2026.** Status: Waiting for Review (auto-releases on approval).

- App Store name: **Pomodoro Rounds** · Apple ID `6787276750` · bundle `com.hasanzafar.pomodoro`
- Free in 175 countries · 4+ rating · privacy: Data Not Collected
- Repo: https://github.com/keyfive5/Pomodoro-Timer (privacy + support URLs point here)
- Build: EAS cloud build #3 (1.0.0), local credentials in `credentials/` (gitignored)

## If Apple rejects / for the next update
1. Bump nothing manually — `autoIncrement` handles build numbers.
2. `$env:EXPO_TOKEN = (Get-Content .expotoken -Raw).Trim()` before any `npx eas` command
   (token is the "Pomodoro ship" token at expo.dev → Access Tokens; revoke/recreate anytime).
3. `npx eas build --platform ios --profile production --non-interactive --no-wait`
4. `npx eas submit --platform ios --profile production --latest --non-interactive`
5. Metadata/screenshots/review submission are scripted against the ASC API:
   - `node scripts/asc-provision.mjs` — bundle ID, capabilities, provisioning profile
   - `node scripts/asc-metadata.mjs` — description/keywords/promo/support URL + screenshots
   - `node scripts/asc-attach-build.mjs` — attach latest VALID build + content rights
   - `node scripts/asc-review-details.mjs` — review contact + auto-release
   - `node scripts/asc-submit.mjs` — submit to App Review
   (JWT gotcha: `iat` is backdated 30s — Apple 401s if iat is even slightly in the future.)

## Housekeeping
- GitHub requires 2FA on the account by July 31, 2026 (banner on github.com) — enable it.
- The Expo token in `.expotoken` and the `.p8` keys stay local (gitignored); revoke the
  Expo token at expo.dev if you want after release.
