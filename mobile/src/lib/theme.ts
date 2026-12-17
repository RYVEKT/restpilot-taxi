import { Platform } from 'react-native';

export const colors = {
  bg: '#FAFAF7',
  surface: '#FFFFFF',
  surfaceMuted: '#F4F2EC',
  ink: '#1B1B19',
  sub: '#67655F',
  faint: '#96938A',
  line: '#E8E5DC',
  lineStrong: '#D4D0C4',
  accent: '#2E6B4F',
  accentInk: '#FFFFFF',
  accentSoft: '#E9F2EC',
  warn: '#7A5510',
  warnSoft: '#FCF3E3',
  warnLine: '#EFDFBB',
  danger: '#A13A2D',
  dangerSoft: '#FBEBE7',
  dangerLine: '#EDCEC7',
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const fontSize = {
  hero: 30,
  h2: 21,
  h3: 17,
  body: 15,
  small: 13,
  caption: 12,
};

export const maxWidth = { driver: 600, fleet: 1080 };

export const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});
