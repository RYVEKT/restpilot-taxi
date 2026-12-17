import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fontSize, radius, space } from '@/lib/theme';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <View
      style={[
        styles.brandMark,
        { width: size, height: size, borderRadius: Math.round(size * 0.28) },
      ]}
    >
      <Text style={[styles.brandMarkText, { fontSize: Math.round(size * 0.47) }]}>R</Text>
    </View>
  );
}

export function Screen({
  children,
  width = 600,
}: {
  children: ReactNode;
  width?: number;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.page, { maxWidth: width }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

type Tone = 'default' | 'muted' | 'accent' | 'warn' | 'danger';

const toneStyle: Record<Tone, { backgroundColor: string; borderColor: string }> = {
  default: { backgroundColor: colors.surface, borderColor: colors.line },
  muted: { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
  accent: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  warn: { backgroundColor: colors.warnSoft, borderColor: colors.warnLine },
  danger: { backgroundColor: colors.dangerSoft, borderColor: colors.dangerLine },
};

export function Card({
  children,
  tone = 'default',
  style,
}: {
  children: ReactNode;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, toneStyle[tone], style]}>{children}</View>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

export function SectionTitle({
  index,
  title,
  right,
}: {
  index?: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.sectionTitleLeft}>
        {index ? (
          <View style={styles.sectionIndexBox}>
            <Text style={styles.sectionIndex}>{index}</Text>
          </View>
        ) : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

type BadgeTone = 'neutral' | 'accent' | 'warn' | 'danger';

const badgeTone: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceMuted, fg: colors.sub },
  accent: { bg: colors.accentSoft, fg: colors.accent },
  warn: { bg: colors.warnSoft, fg: colors.warn },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const palette = badgeTone[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function ModeBadge({ mode }: { mode: 'unknown' | 'api' | 'offline' }) {
  const label = mode === 'api' ? 'API 接続中' : mode === 'offline' ? 'オフライン' : '接続確認中';
  const dotColor =
    mode === 'api' ? colors.accent : mode === 'offline' ? colors.faint : colors.lineStrong;
  return (
    <View style={styles.modeBadge}>
      <View style={[styles.modeDot, { backgroundColor: dotColor }]} />
      <Text style={styles.modeText}>{label}</Text>
    </View>
  );
}

export function Btn({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && styles.btnPrimary,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        disabled && styles.btnDisabled,
        pressed && !disabled && { opacity: 0.78 },
        style,
      ]}
    >
      <Text
        style={[
          styles.btnText,
          variant === 'primary'
            ? styles.btnTextPrimary
            : variant === 'ghost'
              ? styles.btnTextGhost
              : styles.btnTextSecondary,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  disabled = false,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        disabled && styles.btnDisabled,
        pressed && !disabled && { opacity: 0.78 },
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

export function Hint({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'warn' | 'danger';
}) {
  return (
    <Text
      style={[
        styles.hint,
        tone === 'warn' && { color: colors.warn },
        tone === 'danger' && { color: colors.danger },
      ]}
    >
      {children}
    </Text>
  );
}

export function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function DemoBanner() {
  return (
    <View style={styles.demoBanner}>
      <View style={styles.demoDot} />
      <Text style={styles.demoBannerText}>DEMO ・ 合成データ</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 64,
    alignItems: 'center',
  },
  page: { width: '100%' },
  brandMark: {
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: colors.accentInk, fontWeight: '800', letterSpacing: -0.5 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: 20 },
  eyebrow: {
    fontSize: fontSize.micro,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: colors.faint,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.xxl,
    marginBottom: space.md,
  },
  sectionTitleLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionIndexBox: {
    minWidth: 28,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 7,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIndex: { fontSize: 11, fontWeight: '800', color: colors.accent, letterSpacing: 0.6 },
  sectionTitle: { fontSize: fontSize.h3 + 1, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.1 },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  modeDot: { width: 6, height: 6, borderRadius: 3 },
  modeText: { fontSize: 11, fontWeight: '600', color: colors.sub },
  btn: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  btnSecondary: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
  btnGhost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    paddingVertical: 9,
    paddingHorizontal: 8,
    minHeight: 0,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { fontSize: fontSize.body, fontWeight: '700', letterSpacing: 0.1 },
  btnTextPrimary: { color: colors.accentInk },
  btnTextSecondary: { color: colors.ink },
  btnTextGhost: { color: colors.accent },
  chip: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 9,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextSelected: { color: colors.accentInk },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldLabel: { fontSize: fontSize.small, fontWeight: '600', color: colors.sub, marginBottom: 8 },
  hint: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent, marginTop: 9 },
  bulletText: { flex: 1, fontSize: fontSize.body - 1, color: colors.ink, lineHeight: 23 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 18 },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  demoDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.faint },
  demoBannerText: { fontSize: 10.5, color: colors.sub, fontWeight: '600', letterSpacing: 0.2 },
});
