import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * RestPilot v2 Unified Design Tokens
 * Synthesizes:
 * - DADS (Digital Agency Design System): >= 4.5:1 text contrast, >= 3:1 UI borders,
 *   16px body baseline, clear focus & semantic redundancy
 * - Material Design 3 (M3): 5-step tonal surface containers, semantic container/on-container roles
 * - Apple HIG: Clarity, spacious hierarchy, >= 44pt touch targets, subtle elevation, tabular numerals
 */
export const colors = {
  // M3 Surface & Surface Container Roles
  bg: '#F3F5F4',
  surface: '#FFFFFF',
  surfaceLow: '#F8FAF9',
  surfaceMuted: '#EAEFED',
  surfaceHigh: '#DFE6E3',

  // On-Surface Text Roles (WCAG AA/AAA verified on bg & surface)
  ink: '#111827',
  sub: '#434D59',
  faint: '#59636E',

  // Outline & Hairline Roles
  line: '#DCE3DF',
  lineStrong: '#76827C',
  lineInteractive: '#85918B',

  // M3 Primary (Deep Safety Pine — 8.0:1 with white)
  accent: '#145A45',
  accentHover: '#0F4937',
  accentInk: '#FFFFFF',
  accentSoft: '#DDF2E9',
  accentOnSoft: '#0A3B2C',
  accentLine: '#9ACBB8',

  // M3 Tertiary (Telemetry Blue — for vehicle/sensor & system info)
  info: '#1B4F8A',
  infoSoft: '#E4EFFA',
  infoOnSoft: '#11345C',
  infoLine: '#A8C6E8',

  // Semantic Warning (Amber Ochre)
  warn: '#8A4B08',
  warnSoft: '#FEF3C7',
  warnOnSoft: '#6B3804',
  warnLine: '#E6B253',

  // Semantic Danger (Crimson)
  danger: '#B42318',
  dangerSoft: '#FEE4E2',
  dangerOnSoft: '#7A1710',
  dangerLine: '#F0A49E',

  // DADS High-Visibility Focus Indicator
  focusRing: '#FFD43B',
  focusBorder: '#111827',
};

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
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
  button: 50,
  chip: 44,
};

export const fontSize = {
  display: 34,
  hero: 28,
  h2: 22,
  h3: 18,
  bodyLg: 17,
  body: 16,
  small: 14,
  caption: 13,
  micro: 12,
};

export const maxWidth = {
  driver: 640,
  fleet: 1140,
};

export const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});

export const tabularNums: TextStyle = {
  fontVariant: ['tabular-nums'],
};

export const elevation: Record<'none' | 'sm' | 'md', ViewStyle> = {
  none: {},
  sm: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
    },
    android: {
      elevation: 2,
    },
    default: {
      boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06), 0 4px 12px rgba(15, 23, 42, 0.04)',
    } as ViewStyle,
  })!,
  md: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 18,
    },
    android: {
      elevation: 4,
    },
    default: {
      boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06), 0 10px 24px rgba(15, 23, 42, 0.07)',
    } as ViewStyle,
  })!,
};
