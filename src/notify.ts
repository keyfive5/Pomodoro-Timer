import { Platform } from 'react-native';

import type { Boundary } from './engine';
import { modeLabels } from './theme';

// expo-notifications has no real web support; every entry point is guarded so
// the web preview (and any future web build) just no-ops.
const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const Notifications = isNative ? require('expo-notifications') : null;

export function configureNotifications(): void {
  if (!Notifications) return;
  // Foreground completions are handled in-app (chime + haptic); don't also
  // show a banner on top of the open timer.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('timer', {
      name: 'Timer alerts',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'chime.wav',
      vibrationPattern: [0, 250, 250, 250],
    }).catch(() => {});
  }
}

export async function ensurePermission(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const req = await Notifications.requestPermissionsAsync();
    return !!req.granted;
  } catch {
    return false;
  }
}

function content(b: Boundary): { title: string; body: string } {
  const nextLabel = modeLabels[b.nextMode];
  if (b.endedMode === 'focus') {
    return {
      title: 'Focus complete \u{1F345}',
      body: b.chainContinues
        ? `${nextLabel} started — ${b.nextMin} min. You earned it.`
        : `Nice work! Take your ${b.nextMin} min break when you're ready.`,
    };
  }
  return {
    title: "Break's over",
    body: b.chainContinues
      ? `Focus session started — ${b.nextMin} min. You've got this.`
      : 'Ready for your next focus session?',
  };
}

/**
 * Replace all scheduled alerts with one notification per projected boundary.
 * These fire from the OS, so they work with the app backgrounded, the screen
 * locked, or the app killed entirely.
 */
export async function scheduleChain(boundaries: Boundary[]): Promise<void> {
  if (!Notifications) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    for (const b of boundaries) {
      if (b.at <= now + 500) continue;
      const { title, body } = content(b);
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: 'chime.wav',
          ...(Platform.OS === 'android' ? { channelId: 'timer' } : null),
        },
        trigger: { type: 'date', date: new Date(b.at) },
      });
    }
  } catch {
    // Notifications are a bonus, never a blocker — the in-app timer stays correct.
  }
}

export async function cancelAll(): Promise<void> {
  if (!Notifications) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}
