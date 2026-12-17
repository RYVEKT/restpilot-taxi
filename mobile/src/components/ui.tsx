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
  accent: { backgroundColor: colors.accentSoft, borderColor: '#C9DDD0' },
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
        {index ? <Text style={styles.sectionIndex}>{index}</Text> : null}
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
  const label = mode === 'api' ? 'API 接続中' : mode === 'offline' ? 'オフライン表示' : '接続確認中';
  const tone: BadgeTone = mode === 'api' ? 'accent' : 'neutral';
  return <Badge label={label} tone={tone} />;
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
        pressed && !disabled && { opacity: 0.82 },
        style,
      ]}
    >
      <Text
        style={[
          styles.btnText,
          variant === 'primary' ? styles.btnTextPrimary : variant === 'ghost' ? styles.btnTextGhost : styles.btnTextSecondary,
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
        pressed && !disabled && { opacity: 0.82 },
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

export function Hint({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warn' | 'danger' }) {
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
      <Text style={styles.demoBannerText}>
        開発用の実験版 ・ 表示しているデータはすべて合成データです
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 56, alignItems: 'center' },
  page: { width: '100%' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: 18 },
  eyebrow: { fontSize: fontSize.caption, fontWeight: '700', letterSpacing: 0.9, color: colors.faint },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.xl + 4,
    marginBottom: space.md,
  },
  sectionTitleLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  sectionIndex: { fontSize: fontSize.small, fontWeight: '700', color: colors.accent, letterSpacing: 0.5 },
  sectionTitle: { fontSize: fontSize.h3 + 1, fontWeight: '700', color: colors.ink },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
  btn: {
    borderRadius: radius.md,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  btnSecondary: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
  btnGhost: { backgroundColor: 'transparent', borderColor: 'transparent', paddingVertical: 10, paddingHorizontal: 8 },
  btnDisabled: { opacity: 0.4 },
  btnText: { fontSize: fontSize.body, fontWeight: '700' },
  btnTextPrimary: { color: colors.accentInk },
  btnTextSecondary: { color: colors.ink },
  btnTextGhost: { color: colors.accent },
  chip: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  chipTextSelected: { color: colors.accentInk },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldLabel: { fontSize: fontSize.small, fontWeight: '600', color: colors.sub, marginBottom: 6 },
  hint: { fontSize: fontSize.small, color: colors.sub, lineHeight: 19 },
  bulletRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent, marginTop: 8 },
  bulletText: { flex: 1, fontSize: fontSize.body - 1, color: colors.ink, lineHeight: 22 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: space.lg },
  demoBanner: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 11,
    marginBottom: space.lg,
  },
  demoBannerText: { fontSize: 11.5, color: colors.sub, fontWeight: '600' },
});
