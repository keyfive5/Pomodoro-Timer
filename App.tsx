import React, { useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';

import { fastForward, freshState } from './src/engine';
import { configureNotifications } from './src/notify';
import {
  addFocusSession,
  loadSettings,
  loadStats,
  loadTimer,
  saveStats,
  saveTimer,
} from './src/store';
import TimerScreen from './src/TimerScreen';
import type { Init } from './src/usePomodoro';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [init, setInit] = useState<Init | null>(null);

  useEffect(() => {
    (async () => {
      configureNotifications();
      const settings = await loadSettings();
      let stats = await loadStats();
      const persisted = await loadTimer();
      let timer = persisted ?? freshState('focus', 0, settings);
      if (persisted) {
        // The app may have been killed mid-session; catch the timer up to the
        // present and credit any focus sessions that completed while away.
        const ff = fastForward(persisted, settings, Date.now());
        timer = ff.state;
        if (ff.completedFocusEnds.length > 0) {
          for (const end of ff.completedFocusEnds) {
            stats = addFocusSession(stats, end, settings.focusMin);
          }
          saveStats(stats);
        }
        saveTimer(timer);
      }
      setInit({ settings, timer, stats });
    })();
  }, []);

  if (!init) return null; // native splash stays up until hydration completes

  return <TimerScreen init={init} />;
}
