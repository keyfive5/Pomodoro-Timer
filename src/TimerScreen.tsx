import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';

import { formatTime, Mode } from './engine';
import Ring from './Ring';
import SettingsSheet from './SettingsSheet';
import StatsSheet from './StatsSheet';
import { dayKey } from './store';
import { colors, modeLabels, palettes } from './theme';
import { Init, usePomodoro } from './usePomodoro';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const chimeSrc = require('../assets/sounds/chime.wav');

const MODE_ORDER: Mode[] = ['focus', 'short', 'long'];
const MODE_INDEX: Record<Mode, number> = { focus: 0, short: 1, long: 2 };

export default function TimerScreen({ init }: { init: Init }) {
  const api = usePomodoro(init);
  const { timer, settings, remainingMs, stats } = api;
  const pal = palettes[timer.mode];
  const { width } = useWindowDimensions();
  const ringSize = Math.min(width - 72, 320);

  const [showSettings, setShowSettings] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const chime = useAudioPlayer(chimeSrc);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  // Foreground session-complete feedback. Registered every render so the
  // callback always sees current settings.
  api.onComplete(() => {
    if (api.settings.soundOn) {
      try {
        chime.seekTo(0);
        chime.play();
      } catch {}
    }
    if (Platform.OS !== 'web' && api.settings.hapticsOn) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  });

  // Cross-fade the background when the mode changes.
  const bgAnim = useRef(new Animated.Value(MODE_INDEX[timer.mode])).current;
  useEffect(() => {
    Animated.timing(bgAnim, {
      toValue: MODE_INDEX[timer.mode],
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [timer.mode, bgAnim]);
  const bg = bgAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [palettes.focus.bg, palettes.short.bg, palettes.long.bg],
  });

  const progress = timer.totalMs > 0 ? remainingMs / timer.totalMs : 0;
  const todayCount = stats[dayKey(Date.now())]?.pomodoros ?? 0;
  const running = timer.phase === 'running';
  const mainLabel = running ? 'Pause' : timer.phase === 'paused' ? 'Resume' : 'Start';

  const dots = [];
  for (let i = 0; i < settings.sessionsUntilLong; i++) {
    dots.push(
      <View
        key={i}
        style={[
          styles.dot,
          { backgroundColor: i < timer.cycle ? pal.accent : colors.surfaceStrong },
        ]}
      />
    );
  }

  return (
    <Animated.View style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.todayChip}>
            {todayCount > 0 && (
              <Text style={styles.todayText}>
                {'\u{1F345}'} {todayCount} today
              </Text>
            )}
          </View>
          <View style={styles.headerIcons}>
            <Pressable
              hitSlop={10}
              onPress={() => setShowStats(true)}
              style={styles.iconBtn}
              accessibilityLabel="Stats"
            >
              <Ionicons name="bar-chart-outline" size={22} color={colors.textDim} />
            </Pressable>
            <Pressable
              hitSlop={10}
              onPress={() => setShowSettings(true)}
              style={styles.iconBtn}
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={22} color={colors.textDim} />
            </Pressable>
          </View>
        </View>

        {/* Mode pills */}
        <View style={styles.pills}>
          {MODE_ORDER.map((m) => {
            const active = timer.mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => api.selectMode(m)}
                style={[styles.pill, active && { backgroundColor: pal.accentSoft }]}
              >
                <Text
                  style={[
                    styles.pillText,
                    active && { color: pal.accent, fontWeight: '700' },
                  ]}
                >
                  {modeLabels[m]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Timer ring */}
        <View style={styles.ringWrap}>
          <Pressable onPress={running ? api.pause : api.start} accessibilityLabel="Toggle timer">
            <Ring
              size={ringSize}
              strokeWidth={10}
              progress={progress}
              color={pal.accent}
              trackColor={pal.ringTrack}
            >
              <Text style={styles.time}>{formatTime(remainingMs)}</Text>
              <Text style={styles.modeLabel}>{modeLabels[timer.mode]}</Text>
            </Ring>
          </Pressable>
          <View style={styles.dots}>{dots}</View>
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable hitSlop={10} onPress={api.reset} style={styles.sideBtn} accessibilityLabel="Reset">
            <Ionicons name="refresh" size={24} color={colors.textDim} />
          </Pressable>
          <Pressable
            onPress={running ? api.pause : api.start}
            style={[styles.mainBtn, { backgroundColor: pal.accent }]}
          >
            <Text style={styles.mainBtnText}>{mainLabel}</Text>
          </Pressable>
          <Pressable hitSlop={10} onPress={api.skip} style={styles.sideBtn} accessibilityLabel="Skip">
            <Ionicons name="play-skip-forward" size={24} color={colors.textDim} />
          </Pressable>
        </View>
      </SafeAreaView>

      <SettingsSheet
        visible={showSettings}
        settings={settings}
        accent={pal.accent}
        onChange={api.updateSettings}
        onClose={() => setShowSettings(false)}
      />
      <StatsSheet
        visible={showStats}
        stats={stats}
        accent={pal.accent}
        onClose={() => setShowStats(false)}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 24, paddingTop: Platform.OS === 'android' ? 40 : 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  todayChip: { flex: 1 },
  todayText: { color: colors.textDim, fontSize: 15, fontWeight: '600' },
  headerIcons: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  pills: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  pillText: { color: colors.textFaint, fontSize: 14, fontWeight: '600' },
  ringWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  time: {
    color: colors.text,
    fontSize: 68,
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  modeLabel: {
    color: colors.textFaint,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  dots: { flexDirection: 'row', gap: 10, marginTop: 28 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingBottom: 36,
  },
  sideBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  mainBtn: {
    paddingHorizontal: 56,
    paddingVertical: 18,
    borderRadius: 999,
  },
  mainBtnText: { color: '#141414', fontSize: 19, fontWeight: '800', letterSpacing: 0.5 },
});
