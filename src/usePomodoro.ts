import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import {
  autoStarts,
  durationMs,
  fastForward,
  freshState,
  Mode,
  nextMode,
  projectBoundaries,
  remainingMsAt,
  TimerState,
} from './engine';
import { cancelAll, ensurePermission, scheduleChain } from './notify';
import { addFocusSession, saveSettings, saveStats, saveTimer, Settings, Stats } from './store';

const TICK_MS = 250;
// iOS caps pending local notifications at 64; a handful of boundaries is
// plenty — past that the user has been away for hours anyway.
const MAX_BOUNDARIES = 8;
// Only play in-app feedback for boundaries the user actually witnessed live.
// Older completions were already announced by their OS notification.
const LIVE_FEEDBACK_WINDOW_MS = 3000;

export interface PomodoroApi {
  timer: TimerState;
  remainingMs: number;
  stats: Stats;
  settings: Settings;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  selectMode: (mode: Mode) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Fires when a session completes in the foreground — UI plays chime/haptic. */
  onComplete: (cb: (endedMode: Mode) => void) => void;
}

export interface Init {
  settings: Settings;
  timer: TimerState;
  stats: Stats;
}

export function usePomodoro(init: Init): PomodoroApi {
  const [settings, setSettings] = useState(init.settings);
  const [timer, setTimer] = useState(init.timer);
  const [stats, setStats] = useState(init.stats);
  const [, setTick] = useState(0);

  const timerRef = useRef(timer);
  timerRef.current = timer;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const completeCbRef = useRef<((endedMode: Mode) => void) | null>(null);
  const permissionAskedRef = useRef(false);

  const applyTimer = useCallback((st: TimerState) => {
    timerRef.current = st;
    setTimer(st);
    saveTimer(st);
  }, []);

  const creditCompletions = useCallback((ends: number[]) => {
    if (ends.length === 0) return;
    const focusMin = settingsRef.current.focusMin;
    let next = statsRef.current;
    for (const end of ends) next = addFocusSession(next, end, focusMin);
    statsRef.current = next;
    setStats(next);
    saveStats(next);
  }, []);

  /** Cross any boundaries that have passed; credit stats; fire live feedback. */
  const catchUp = useCallback(
    (now: number) => {
      const cur = timerRef.current;
      if (cur.phase !== 'running' || cur.endsAt == null || cur.endsAt > now) return;
      const endedMode = cur.mode;
      const lastBoundary = cur.endsAt;
      const ff = fastForward(cur, settingsRef.current, now);
      creditCompletions(ff.completedFocusEnds);
      applyTimer(ff.state);
      if (now - lastBoundary <= LIVE_FEEDBACK_WINDOW_MS) {
        completeCbRef.current?.(endedMode);
      }
    },
    [applyTimer, creditCompletions]
  );

  // Tick while running: re-render the countdown and detect completions.
  useEffect(() => {
    if (timer.phase !== 'running') return;
    const id = setInterval(() => {
      const now = Date.now();
      catchUp(now);
      setTick((t) => t + 1);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [timer.phase, catchUp]);

  // Returning from background: snap the timer to reality immediately.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') catchUp(Date.now());
    });
    return () => sub.remove();
  }, [catchUp]);

  // Keep the screen on while a session runs (if enabled).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (timer.phase === 'running' && settings.keepAwake) {
      activateKeepAwakeAsync().catch(() => {});
      return () => {
        deactivateKeepAwake().catch(() => {});
      };
    }
  }, [timer.phase, settings.keepAwake]);

  const buzz = useCallback((fn: () => Promise<unknown>) => {
    if (Platform.OS === 'web' || !settingsRef.current.hapticsOn) return;
    fn().catch(() => {});
  }, []);

  const reschedule = useCallback((st: TimerState) => {
    scheduleChain(projectBoundaries(st, settingsRef.current, MAX_BOUNDARIES));
  }, []);

  const start = useCallback(() => {
    const cur = timerRef.current;
    if (cur.phase === 'running') return;
    const st: TimerState = {
      ...cur,
      phase: 'running',
      endsAt: Date.now() + cur.remainingMs,
    };
    applyTimer(st);
    if (!permissionAskedRef.current) {
      permissionAskedRef.current = true;
      ensurePermission().finally(() => reschedule(timerRef.current));
    } else {
      reschedule(st);
    }
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  }, [applyTimer, buzz, reschedule]);

  const pause = useCallback(() => {
    const cur = timerRef.current;
    if (cur.phase !== 'running' || cur.endsAt == null) return;
    applyTimer({
      ...cur,
      phase: 'paused',
      remainingMs: Math.max(0, cur.endsAt - Date.now()),
      endsAt: null,
    });
    cancelAll();
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  }, [applyTimer, buzz]);

  const reset = useCallback(() => {
    const cur = timerRef.current;
    applyTimer(freshState(cur.mode, cur.cycle, settingsRef.current));
    cancelAll();
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  }, [applyTimer, buzz]);

  // Skip to the next session. A skipped focus session is not a completed
  // pomodoro — no stats credit, but also no guilt.
  const skip = useCallback(() => {
    const cur = timerRef.current;
    const wasRunning = cur.phase === 'running';
    const nxt = nextMode(cur, settingsRef.current);
    cancelAll();
    if (wasRunning && autoStarts(nxt.mode, settingsRef.current)) {
      const d = durationMs(nxt.mode, settingsRef.current);
      const st: TimerState = {
        mode: nxt.mode,
        cycle: nxt.cycle,
        phase: 'running',
        endsAt: Date.now() + d,
        remainingMs: d,
        totalMs: d,
      };
      applyTimer(st);
      reschedule(st);
    } else {
      applyTimer(freshState(nxt.mode, nxt.cycle, settingsRef.current));
    }
    buzz(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  }, [applyTimer, buzz, reschedule]);

  const selectMode = useCallback(
    (mode: Mode) => {
      const cur = timerRef.current;
      if (cur.mode === mode && cur.phase === 'idle') return;
      cancelAll();
      applyTimer(freshState(mode, cur.cycle, settingsRef.current));
    },
    [applyTimer]
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      setSettings(next);
      saveSettings(next);
      const cur = timerRef.current;
      if (cur.phase === 'idle') {
        // Idle timers show the full (possibly new) duration.
        applyTimer(freshState(cur.mode, cur.cycle, next));
      } else if (cur.phase === 'running') {
        // Current session keeps its end time; future sessions use new durations.
        reschedule(cur);
      }
    },
    [applyTimer, reschedule]
  );

  const onComplete = useCallback((cb: (endedMode: Mode) => void) => {
    completeCbRef.current = cb;
  }, []);

  return {
    timer,
    remainingMs: remainingMsAt(timer, Date.now()),
    stats,
    settings,
    start,
    pause,
    reset,
    skip,
    selectMode,
    updateSettings,
    onComplete,
  };
}
