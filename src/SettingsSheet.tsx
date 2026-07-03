import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Settings } from './store';
import { colors } from './theme';

interface Props {
  visible: boolean;
  settings: Settings;
  accent: string;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

function Stepper({
  label,
  value,
  unit,
  min,
  max,
  step,
  accent,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  accent: string;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          hitSlop={8}
          onPress={() => onChange(Math.max(min, value - step))}
          style={[styles.stepBtn, value <= min && styles.stepBtnDisabled]}
        >
          <Ionicons name="remove" size={20} color={value <= min ? colors.textFaint : colors.text} />
        </Pressable>
        <Text style={[styles.stepValue, { color: accent }]}>
          {value}
          <Text style={styles.stepUnit}> {unit}</Text>
        </Text>
        <Pressable
          hitSlop={8}
          onPress={() => onChange(Math.min(max, value + step))}
          style={[styles.stepBtn, value >= max && styles.stepBtnDisabled]}
        >
          <Ionicons name="add" size={20} color={value >= max ? colors.textFaint : colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

function Toggle({
  label,
  value,
  accent,
  onChange,
}: {
  label: string;
  value: boolean;
  accent: string;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.surfaceStrong, true: accent }}
        thumbColor="#FFFFFF"
        // activeThumbColor is web-only (not in RN types); native iOS ignores it.
        {...({ activeThumbColor: '#FFFFFF' } as object)}
      />
    </View>
  );
}

export default function SettingsSheet({ visible, settings, accent, onChange, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <Text style={styles.title}>Settings</Text>
          <Pressable hitSlop={10} onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close settings">
            <Ionicons name="close" size={22} color={colors.textDim} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Text style={styles.section}>Durations</Text>
          <Stepper
            label="Focus"
            value={settings.focusMin}
            unit="min"
            min={5}
            max={120}
            step={5}
            accent={accent}
            onChange={(v) => onChange({ focusMin: v })}
          />
          <Stepper
            label="Short break"
            value={settings.shortMin}
            unit="min"
            min={1}
            max={30}
            step={1}
            accent={accent}
            onChange={(v) => onChange({ shortMin: v })}
          />
          <Stepper
            label="Long break"
            value={settings.longMin}
            unit="min"
            min={5}
            max={60}
            step={5}
            accent={accent}
            onChange={(v) => onChange({ longMin: v })}
          />
          <Stepper
            label="Sessions until long break"
            value={settings.sessionsUntilLong}
            unit=""
            min={2}
            max={8}
            step={1}
            accent={accent}
            onChange={(v) => onChange({ sessionsUntilLong: v })}
          />

          <Text style={styles.section}>Flow</Text>
          <Toggle
            label="Auto-start breaks"
            value={settings.autoStartBreaks}
            accent={accent}
            onChange={(v) => onChange({ autoStartBreaks: v })}
          />
          <Toggle
            label="Auto-start focus"
            value={settings.autoStartFocus}
            accent={accent}
            onChange={(v) => onChange({ autoStartFocus: v })}
          />

          <Text style={styles.section}>Alerts</Text>
          <Toggle
            label="Sound"
            value={settings.soundOn}
            accent={accent}
            onChange={(v) => onChange({ soundOn: v })}
          />
          <Toggle
            label="Vibration"
            value={settings.hapticsOn}
            accent={accent}
            onChange={(v) => onChange({ hapticsOn: v })}
          />
          <Toggle
            label="Keep screen awake"
            value={settings.keepAwake}
            accent={accent}
            onChange={(v) => onChange({ keepAwake: v })}
          />

          <Text style={styles.footer}>
            Free forever. No ads, no account — your data never leaves this phone.
          </Text>
        </ScrollView>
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
    maxHeight: '82%',
    backgroundColor: colors.sheetBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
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
  content: { paddingBottom: 44 },
  section: {
    color: colors.textFaint,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginTop: 26,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  rowLabel: { color: colors.text, fontSize: 16, flexShrink: 1, paddingRight: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  stepBtnDisabled: { opacity: 0.4 },
  stepValue: {
    fontSize: 17,
    fontWeight: '700',
    minWidth: 64,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  stepUnit: { fontSize: 13, fontWeight: '500', color: colors.textDim },
  footer: {
    color: colors.textFaint,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 30,
  },
});
