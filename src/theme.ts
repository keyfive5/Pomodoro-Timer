import type { Mode } from './engine';

export interface Palette {
  bg: string;
  accent: string;
  accentSoft: string;
  ringTrack: string;
}

// Each mode gets its own calm, dark palette — the background cross-fades when
// the mode changes (the one Pomofocus touch everyone loves).
export const palettes: Record<Mode, Palette> = {
  focus: {
    bg: '#171012',
    accent: '#FF6B5E',
    accentSoft: 'rgba(255, 107, 94, 0.16)',
    ringTrack: 'rgba(255, 107, 94, 0.14)',
  },
  short: {
    bg: '#0E1615',
    accent: '#3ED2AE',
    accentSoft: 'rgba(62, 210, 174, 0.16)',
    ringTrack: 'rgba(62, 210, 174, 0.14)',
  },
  long: {
    bg: '#10141D',
    accent: '#82A5FF',
    accentSoft: 'rgba(130, 165, 255, 0.16)',
    ringTrack: 'rgba(130, 165, 255, 0.14)',
  },
};

export const colors = {
  text: '#F6F1EC',
  textDim: 'rgba(246, 241, 236, 0.55)',
  textFaint: 'rgba(246, 241, 236, 0.35)',
  surface: 'rgba(255, 255, 255, 0.06)',
  surfaceStrong: 'rgba(255, 255, 255, 0.10)',
  sheetBg: '#1C1A1E',
  divider: 'rgba(255, 255, 255, 0.08)',
};

export const modeLabels: Record<Mode, string> = {
  focus: 'Focus',
  short: 'Short Break',
  long: 'Long Break',
};
