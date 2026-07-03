// Pure timer engine. No React, no React Native imports — unit-testable in plain Node.
//
// The timer is wall-clock based: while running we store the absolute end time
// (endsAt) and always derive "remaining" from Date.now(). iOS suspends JS when
// the app is backgrounded, so tick-counting timers drift or freeze — this
// design cannot. On foreground/cold-start we fast-forward the state through
// every boundary that passed while we were away.

export type Mode = 'focus' | 'short' | 'long';
export type Phase = 'idle' | 'running' | 'paused';

export interface EngineSettings {
  focusMin: number;
  shortMin: number;
  longMin: number;
  sessionsUntilLong: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
}

export interface TimerState {
  mode: Mode;
  phase: Phase;
  /** Absolute wall-clock ms when the current session ends. Only meaningful while running. */
  endsAt: number | null;
  /** Remaining ms — authoritative while idle/paused. */
  remainingMs: number;
  /** Full duration of the current session (fixed at session start, so mid-run settings edits don't warp the ring). */
  totalMs: number;
  /** Focus sessions completed in the current cycle (resets after a long break). */
  cycle: number;
}

export function durationMs(mode: Mode, s: EngineSettings): number {
  const min = mode === 'focus' ? s.focusMin : mode === 'short' ? s.shortMin : s.longMin;
  return Math.round(min * 60_000);
}

export function freshState(mode: Mode, cycle: number, s: EngineSettings): TimerState {
  const d = durationMs(mode, s);
  return { mode, phase: 'idle', endsAt: null, remainingMs: d, totalMs: d, cycle };
}

export function nextMode(
  cur: { mode: Mode; cycle: number },
  s: EngineSettings
): { mode: Mode; cycle: number } {
  if (cur.mode === 'focus') {
    const done = cur.cycle + 1;
    return done >= s.sessionsUntilLong ? { mode: 'long', cycle: done } : { mode: 'short', cycle: done };
  }
  return { mode: 'focus', cycle: cur.mode === 'long' ? 0 : cur.cycle };
}

export function autoStarts(next: Mode, s: EngineSettings): boolean {
  return next === 'focus' ? s.autoStartFocus : s.autoStartBreaks;
}

export function remainingMsAt(state: TimerState, now: number): number {
  if (state.phase === 'running' && state.endsAt != null) {
    return Math.max(0, state.endsAt - now);
  }
  return state.remainingMs;
}

export interface Boundary {
  /** Wall-clock ms when this session ends. */
  at: number;
  endedMode: Mode;
  nextMode: Mode;
  /** Duration of the next session in minutes (for notification copy). */
  nextMin: number;
  /** True if the next session auto-starts (the chain keeps running unattended). */
  chainContinues: boolean;
}

/**
 * Project the deterministic chain of upcoming session boundaries from a
 * running state. Used to schedule one local notification per boundary, so
 * alerts fire even if iOS never wakes the app. The chain stops at the first
 * session that requires a manual start.
 */
export function projectBoundaries(state: TimerState, s: EngineSettings, limit: number): Boundary[] {
  if (state.phase !== 'running' || state.endsAt == null) return [];
  const out: Boundary[] = [];
  let mode = state.mode;
  let cycle = state.cycle;
  let at = state.endsAt;
  for (let i = 0; i < limit; i++) {
    const nxt = nextMode({ mode, cycle }, s);
    const cont = autoStarts(nxt.mode, s);
    out.push({
      at,
      endedMode: mode,
      nextMode: nxt.mode,
      nextMin: Math.round(durationMs(nxt.mode, s) / 60_000),
      chainContinues: cont,
    });
    if (!cont) break;
    mode = nxt.mode;
    cycle = nxt.cycle;
    at += durationMs(mode, s);
  }
  return out;
}

export interface FastForwardResult {
  state: TimerState;
  /** Wall-clock end time of every focus session completed during the elapsed window. */
  completedFocusEnds: number[];
}

/**
 * Advance a state to `now`, crossing every boundary that has already passed.
 * Mirrors projectBoundaries exactly, so what we scheduled as notifications is
 * what actually happens when the user comes back.
 */
export function fastForward(state: TimerState, s: EngineSettings, now: number): FastForwardResult {
  const completedFocusEnds: number[] = [];
  let st = state;
  while (st.phase === 'running' && st.endsAt != null && st.endsAt <= now) {
    if (st.mode === 'focus') completedFocusEnds.push(st.endsAt);
    const nxt = nextMode(st, s);
    if (autoStarts(nxt.mode, s)) {
      const d = durationMs(nxt.mode, s);
      st = {
        mode: nxt.mode,
        cycle: nxt.cycle,
        phase: 'running',
        endsAt: st.endsAt + d,
        remainingMs: d,
        totalMs: d,
      };
    } else {
      st = freshState(nxt.mode, nxt.cycle, s);
    }
  }
  return { state: st, completedFocusEnds };
}

export function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
