import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * RYVEKT Quiet Swiss Minimal Precision Design Tokens
 * Shared across RestPilot Taxi screens and aligned with ryvekt-web:
 * - Primary Ink #09090B, Secondary #52525B, Muted #71717A
 * - Surface #FFFFFF, Subtle Surface #FAFAFA, Hairline #E4E4E7
 * - Accent #0055FF, Footer Navy #0A1230
 */
export const colors = {
  // Surface & Surface Container Roles
  bg: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceLow: '#FAFAFA',
  surfaceMuted: '#F4F4F5',
  surfaceHigh: '#E4E4E7',

  // On-Surface Text Roles (WCAG AA/AAA verified on bg & surface)
  ink: '#09090B',
  sub: '#52525B',
  faint: '#71717A',

  // Outline & Hairline Roles
  line: '#E4E4E7',
  lineStrong: '#A1A1AA',
  lineInteractive: '#D4D4D8',

  // RYVEKT Electric Cobalt Accent
  accent: '#0055FF',
  accentHover: '#0044CC',
  accentInk: '#FFFFFF',
  accentSoft: '#EFF6FF',
  accentOnSoft: '#0044CC',
  accentLine: '#BFDBFE',

  // Footer & Deep Navy
  navy: '#0A1230',

  // Tertiary (Telemetry / System Info)
  info: '#1D4ED8',
  infoSoft: '#EFF6FF',
  infoOnSoft: '#1E3A8A',
  infoLine: '#BFDBFE',

  // Semantic Safe / OK
  ok: '#047857',
  okSoft: '#ECFDF5',
  okOnSoft: '#065F46',
  okLine: '#A7F3D0',

  // Semantic Warning (Amber Ochre)
  warn: '#B45309',
  warnSoft: '#FFFBEB',
  warnOnSoft: '#92400E',
  warnLine: '#FDE68A',

  // Semantic Danger (Crimson)
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerOnSoft: '#991B1B',
  dangerLine: '#FECACA',

  // High-Visibility Focus Indicator
  focusRing: 'rgba(0, 85, 255, 0.25)',
  focusBorder: '#0055FF',
};

export const radius = {
  xs: 3,
  sm: 6,
  md: 10,
  lg: 12,
  xl: 16,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 44,
};

export const touchTarget = {
  min: 44,
  button: 48,
  chip: 44,
};

export const fontSize = {
  display: 36,
  hero: 28,
  h2: 22,
  h3: 18,
  bodyLg: 17,
  body: 15,
  small: 14,
  caption: 13,
  micro: 12,
};

export const maxWidth = {
  driver: 640,
  fleet: 1140,
  container: 1360,
};

export const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
});

export const sansFont = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: "'Inter', 'Noto Sans JP', -apple-system, BlinkMacSystemFont, sans-serif",
});

export const tabularNums: TextStyle = {
  fontVariant: ['tabular-nums'],
};

export const elevation: Record<'none' | 'sm' | 'md', ViewStyle> = {
  none: {},
  sm: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#09090B',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
    },
    android: {
      elevation: 1,
    },
    default: {
      boxShadow: '0 1px 2px rgba(9, 9, 11, 0.03), 0 8px 24px -12px rgba(9, 9, 11, 0.07)',
    } as ViewStyle,
  })!,
  md: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#09090B',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {
      elevation: 3,
    },
    default: {
      boxShadow: '0 1px 3px rgba(9, 9, 11, 0.05), 0 12px 32px -12px rgba(9, 9, 11, 0.10)',
    } as ViewStyle,
  })!,
};
