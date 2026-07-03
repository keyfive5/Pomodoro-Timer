import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { currentStreak, dayKey, lastSevenDays, Stats } from './store';
import { colors } from './theme';

interface Props {
  visible: boolean;
  stats: Stats;
  accent: string;
  onClose: () => void;
}

export default function StatsSheet({ visible, stats, accent, onClose }: Props) {
  const now = Date.now();
  const today = stats[dayKey(now)] ?? { pomodoros: 0, focusMin: 0 };
  const week = lastSevenDays(stats, now);
  const streak = currentStreak(stats, now);
  const totalPomodoros = Object.values(stats).reduce((a, d) => a + d.pomodoros, 0);
  const totalMin = Object.values(stats).reduce((a, d) => a + d.focusMin, 0);
  const maxWeek = Math.max(1, ...week.map((d) => d.pomodoros));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <Text style={styles.title}>Stats</Text>
          <Pressable hitSlop={10} onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close stats">
            <Ionicons name="close" size={22} color={colors.textDim} />
          </Pressable>
        </View>

        {/* Today */}
        <View style={styles.cards}>
          <View style={styles.card}>
            <Text style={[styles.cardValue, { color: accent }]}>{today.pomodoros}</Text>
            <Text style={styles.cardLabel}>
              {'\u{1F345}'} today
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={[styles.cardValue, { color: accent }]}>{today.focusMin}</Text>
            <Text style={styles.cardLabel}>min focused</Text>
          </View>
          <View style={styles.card}>
            <Text style={[styles.cardValue, { color: accent }]}>{streak}</Text>
            <Text style={styles.cardLabel}>
              {'\u{1F525}'} day streak
            </Text>
          </View>
        </View>

        {/* Last 7 days */}
        <Text style={styles.section}>Last 7 days</Text>
        <View style={styles.chart}>
          {week.map((d, i) => (
            <View key={i} style={styles.chartCol}>
              <Text style={styles.barCount}>{d.pomodoros > 0 ? d.pomodoros : ''}</Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${Math.max(d.pomodoros / maxWeek, 0.04) * 100}%`,
                      backgroundColor: d.isToday ? accent : colors.surfaceStrong,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, d.isToday && { color: colors.text, fontWeight: '700' }]}>
                {d.label}
              </Text>
            </View>
          ))}
        </View>

        {/* All time */}
        <View style={styles.totalRow}>
          <Text style={styles.totalText}>
            All time: <Text style={styles.totalStrong}>{totalPomodoros}</Text> pomodoros ·{' '}
            <Text style={styles.totalStrong}>
              {totalMin >= 60 ? `${Math.round((totalMin / 60) * 10) / 10} h` : `${totalMin} min`}
            </Text>{' '}
            focused
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.sheetBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingBottom: 44,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surfaceStrong,
    marginTop: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  cards: { flexDirection: 'row', gap: 10, marginTop: 20 },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cardValue: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  cardLabel: { color: colors.textDim, fontSize: 12, marginTop: 4, fontWeight: '600' },
  section: {
    color: colors.textFaint,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginTop: 26,
    marginBottom: 10,
  },
  chart: { flexDirection: 'row', gap: 8, height: 140 },
  chartCol: { flex: 1, alignItems: 'center' },
  barCount: { color: colors.textDim, fontSize: 11, fontWeight: '700', height: 16 },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end', paddingHorizontal: 6 },
  bar: { width: '100%', borderRadius: 6 },
  barLabel: { color: colors.textFaint, fontSize: 12, marginTop: 6 },
  totalRow: { marginTop: 22, alignItems: 'center' },
  totalText: { color: colors.textDim, fontSize: 14 },
  totalStrong: { color: colors.text, fontWeight: '800' },
});
