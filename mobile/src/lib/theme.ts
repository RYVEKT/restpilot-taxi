import { Platform } from 'react-native';

export const colors = {
  bg: '#F8F7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F0E9',
  ink: '#1B1B18',
  sub: '#66645D',
  faint: '#96938A',
  line: '#E7E4DA',
  lineStrong: '#D2CEC2',
  accent: '#2F6B50',
  accentInk: '#FFFFFF',
  accentSoft: '#EAF3ED',
  accentLine: '#C9DDD0',
  warn: '#7A5510',
  warnSoft: '#FCF3E3',
  warnLine: '#EFDFBB',
  danger: '#A13A2D',
  dangerSoft: '#FBEBE7',
  dangerLine: '#EDCEC7',
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 40 };

export const fontSize = {
  display: 34,
  hero: 30,
  h2: 23,
  h3: 18,
  bodyLg: 16,
  body: 15,
  small: 13,
  caption: 12,
  micro: 11,
};

export const maxWidth = { driver: 620, fleet: 1120 };

export const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});
