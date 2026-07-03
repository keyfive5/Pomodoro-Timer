import AsyncStorage from '@react-native-async-storage/async-storage';

import type { EngineSettings, TimerState } from './engine';

export interface Settings extends EngineSettings {
  soundOn: boolean;
  hapticsOn: boolean;
  keepAwake: boolean;
}

export const defaultSettings: Settings = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  sessionsUntilLong: 4,
  autoStartBreaks: true,
  autoStartFocus: false,
  soundOn: true,
  hapticsOn: true,
  keepAwake: true,
};

const SETTINGS_KEY = 'pomodoro.settings.v1';
const TIMER_KEY = 'pomodoro.timer.v1';
const STATS_KEY = 'pomodoro.stats.v1';

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(s: Settings): void {
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s)).catch(() => {});
}

export async function loadTimer(): Promise<TimerState | null> {
  try {
    const raw = await AsyncStorage.getItem(TIMER_KEY);
    if (!raw) return null;
    const st = JSON.parse(raw) as TimerState;
    if (typeof st.mode !== 'string' || typeof st.phase !== 'string') return null;
    return st;
  } catch {
    return null;
  }
}

export function saveTimer(st: TimerState): void {
  AsyncStorage.setItem(TIMER_KEY, JSON.stringify(st)).catch(() => {});
}

// ---- Stats ------------------------------------------------------------
// One record per local calendar day. Nothing ever leaves the device.

export interface DayStat {
  pomodoros: number;
  focusMin: number;
}

export type Stats = Record<string, DayStat>;

export function dayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function loadStats(): Promise<Stats> {
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    return raw ? (JSON.parse(raw) as Stats) : {};
  } catch {
    return {};
  }
}

export function saveStats(stats: Stats): void {
  AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats)).catch(() => {});
}

export function addFocusSession(stats: Stats, endMs: number, focusMin: number): Stats {
  const key = dayKey(endMs);
  const prev = stats[key] ?? { pomodoros: 0, focusMin: 0 };
  return {
    ...stats,
    [key]: { pomodoros: prev.pomodoros + 1, focusMin: prev.focusMin + focusMin },
  };
}

/**
 * Consecutive days with at least one pomodoro, counting back from today.
 * A day with zero so far today doesn't break the streak — no guilt mechanics.
 */
export function currentStreak(stats: Stats, now: number): number {
  const DAY = 86_400_000;
  let streak = 0;
  let cursor = now;
  const todayHas = (stats[dayKey(now)]?.pomodoros ?? 0) > 0;
  if (!todayHas) cursor = now - DAY;
  while ((stats[dayKey(cursor)]?.pomodoros ?? 0) > 0) {
    streak++;
    cursor -= DAY;
  }
  return streak;
}

export interface WeekDay {
  label: string;
  pomodoros: number;
  focusMin: number;
  isToday: boolean;
}

export function lastSevenDays(stats: Stats, now: number): WeekDay[] {
  const DAY = 86_400_000;
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const out: WeekDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const t = now - i * DAY;
    const stat = stats[dayKey(t)] ?? { pomodoros: 0, focusMin: 0 };
    out.push({
      label: names[new Date(t).getDay()],
      pomodoros: stat.pomodoros,
      focusMin: stat.focusMin,
      isToday: i === 0,
    });
  }
  return out;
}
