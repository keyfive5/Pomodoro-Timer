# Pomodoro — Simple Focus Timer (iOS)

Free, local-only pomodoro app. No backend, no accounts, no ads — that's the product's whole
positioning (competitors paywall custom durations and stats). Don't add anything that needs
a network call or a subscription.

## Architecture
- Expo SDK 57 + TypeScript, single screen + two modal sheets. Ships via EAS (see NEXT-STEPS.md).
- `src/engine.ts` — pure wall-clock timer engine, no RN imports, unit-testable in plain Node.
  All timing derives from absolute timestamps (`endsAt`), never tick counting: iOS suspends JS
  in the background, so on foreground/cold-start we `fastForward` through passed boundaries.
- `src/notify.ts` — pre-schedules one local notification per upcoming session boundary
  (deterministic chain, capped at 8). Guarded to no-op on web.
- `src/usePomodoro.ts` — React glue: ticking, AppState catch-up, actions, persistence.
- `src/store.ts` — AsyncStorage persistence: settings, timer state, daily stats.
- Assets are generated: `node scripts/make-sounds.mjs` (chime) and `node scripts/make-icons.mjs`
  (icon/splash/favicon, needs sharp). Re-run instead of hand-editing PNGs/WAVs.

## Invariants
- `projectBoundaries` (what gets scheduled as notifications) and `fastForward` (what happens on
  return) must stay in lockstep — change one, change both, and update the engine tests.
- A skipped focus session is never credited as a completed pomodoro; a completed one is credited
  even if it finished while the app was killed.
- Settings changes mid-session never move the current session's end time.

## Dev
- Web preview: `start-web.cmd` (port 8091) or launch config `pomodoro-web`. Notifications and
  haptics are intentionally disabled on web.
- Type check: `npx tsc --noEmit`.
