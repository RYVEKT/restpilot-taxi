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
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon, type IconName } from '@/components/Icons';
import {
  colors,
  elevation,
  fontSize,
  radius,
  space,
  tabularNums,
  touchTarget,
} from '@/lib/theme';

export function BrandMark({ size = 40 }: { size?: number }) {
  const iconSize = Math.round(size * 0.58);
  return (
    <View
      style={[
        styles.brandMark,
        elevation.sm,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
        },
      ]}
    >
      <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" accessibilityElementsHidden>
        <Path
          d="M5 18c0-4.5 3-7 7-7h1.5a4.5 4.5 0 0 0 0-9H8"
          stroke={colors.accentInk}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d="M12 11l6 7"
          stroke={colors.accentInk}
          strokeWidth={2.4}
          strokeLinecap="round"
          fill="none"
        />
        <Circle cx={18} cy={18} r={2.2} fill="#8EE3C0" />
      </Svg>
    </View>
  );
}

export function Screen({
  children,
  width = 640,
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

export function TopNavBar({
  backLabel = 'ホーム',
  onBack,
  title,
  eyebrow,
  right,
}: {
  backLabel?: string;
  onBack: () => void;
  title?: string;
  eyebrow?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.topNavBar}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${backLabel}に戻る`}
        style={({ pressed }) => [styles.backPill, pressed && styles.pressedSubtle]}
      >
        <Icon name="chevron-left" size={16} color={colors.accent} strokeWidth={2.4} />
        <Text style={styles.backPillText}>{backLabel}</Text>
      </Pressable>

      {title ? (
        <View style={styles.topNavCenter}>
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <Text style={styles.topNavTitle} numberOfLines={1}>
            {title}
          </Text>
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}

      {right ? <View style={styles.topNavRight}>{right}</View> : null}
    </View>
  );
}

type Tone = 'default' | 'low' | 'muted' | 'accent' | 'info' | 'warn' | 'danger';

const toneStyle: Record<
  Tone,
  { backgroundColor: string; borderColor: string; elevated?: boolean }
> = {
  default: { backgroundColor: colors.surface, borderColor: colors.line, elevated: true },
  low: { backgroundColor: colors.surfaceLow, borderColor: colors.line },
  muted: { backgroundColor: colors.surfaceMuted, borderColor: 'transparent' },
  accent: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  info: { backgroundColor: colors.infoSoft, borderColor: colors.infoLine },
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
  const palette = toneStyle[tone];
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        palette.elevated && elevation.sm,
        style,
      ]}
    >
      {children}
    </View>
  );
}

type CalloutTone = 'info' | 'accent' | 'warn' | 'danger';

const calloutPalette: Record<
  CalloutTone,
  { bg: string; border: string; bar: string; fg: string; icon: IconName }
> = {
  info: {
    bg: colors.infoSoft,
    border: colors.infoLine,
    bar: colors.info,
    fg: colors.infoOnSoft,
    icon: 'shield-check',
  },
  accent: {
    bg: colors.accentSoft,
    border: colors.accentLine,
    bar: colors.accent,
    fg: colors.accentOnSoft,
    icon: 'check',
  },
  warn: {
    bg: colors.warnSoft,
    border: colors.warnLine,
    bar: colors.warn,
    fg: colors.warnOnSoft,
    icon: 'alert-triangle',
  },
  danger: {
    bg: colors.dangerSoft,
    border: colors.dangerLine,
    bar: colors.danger,
    fg: colors.dangerOnSoft,
    icon: 'alert-circle',
  },
};

export function Callout({
  tone = 'info',
  icon,
  title,
  children,
  style,
}: {
  tone?: CalloutTone;
  icon?: IconName;
  title?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = calloutPalette[tone];
  const resolvedIcon = icon ?? palette.icon;
  return (
    <View
      style={[
        styles.callout,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderLeftColor: palette.bar,
        },
        style,
      ]}
    >
      <View style={[styles.calloutIconWrap, { backgroundColor: palette.bar }]}>
        <Icon name={resolvedIcon} size={13} color={colors.surface} strokeWidth={2.5} />
      </View>
      <View style={styles.calloutBody}>
        {title ? (
          <Text style={[styles.calloutTitle, { color: palette.fg }]}>{title}</Text>
        ) : null}
        <Text style={[styles.calloutText, { color: palette.fg }]}>{children}</Text>
      </View>
    </View>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

export function SectionTitle({
  index,
  title,
  subtitle,
  right,
}: {
  index?: string;
  title: string;
  subtitle?: string;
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
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {right}
    </View>
  );
}

export interface StepItem {
  id: string;
  label: string;
  status: 'done' | 'active' | 'upcoming' | 'blocked';
}

export function StepProgress({ steps }: { steps: StepItem[] }) {
  return (
    <View style={styles.stepper} accessibilityRole="summary">
      {steps.map((step, idx) => {
        const isDone = step.status === 'done';
        const isActive = step.status === 'active';
        const isBlocked = step.status === 'blocked';
        return (
          <View key={step.id} style={styles.stepItem}>
            <View style={styles.stepTopRow}>
              <View
                style={[
                  styles.stepCircle,
                  isDone && styles.stepCircleDone,
                  isActive && styles.stepCircleActive,
                  isBlocked && styles.stepCircleBlocked,
                ]}
              >
                {isDone ? (
                  <Icon name="check" size={12} color={colors.accentInk} strokeWidth={2.8} />
                ) : (
                  <Text
                    style={[
                      styles.stepNum,
                      isActive && styles.stepNumActive,
                      isBlocked && styles.stepNumBlocked,
                    ]}
                  >
                    {idx + 1}
                  </Text>
                )}
              </View>
              {idx < steps.length - 1 ? (
                <View style={[styles.stepConnector, isDone && styles.stepConnectorDone]} />
              ) : null}
            </View>
            <Text
              style={[
                styles.stepLabel,
                isActive && styles.stepLabelActive,
                isDone && styles.stepLabelDone,
                isBlocked && styles.stepLabelBlocked,
              ]}
              numberOfLines={1}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

type BadgeTone = 'neutral' | 'accent' | 'info' | 'warn' | 'danger';

const badgeTone: Record<BadgeTone, { bg: string; fg: string; dot: string }> = {
  neutral: { bg: colors.surfaceMuted, fg: colors.sub, dot: colors.faint },
  accent: { bg: colors.accentSoft, fg: colors.accentOnSoft, dot: colors.accent },
  info: { bg: colors.infoSoft, fg: colors.infoOnSoft, dot: colors.info },
  warn: { bg: colors.warnSoft, fg: colors.warnOnSoft, dot: colors.warn },
  danger: { bg: colors.dangerSoft, fg: colors.dangerOnSoft, dot: colors.danger },
};

export function Badge({
  label,
  tone = 'neutral',
  icon,
  dot = false,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
  dot?: boolean;
}) {
  const palette = badgeTone[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {icon ? (
        <Icon name={icon} size={12} color={palette.fg} strokeWidth={2.4} />
      ) : dot ? (
        <View style={[styles.badgeDot, { backgroundColor: palette.dot }]} />
      ) : null}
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
  icon,
  disabled = false,
  compact = false,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'tonal' | 'secondary' | 'ghost';
  icon?: IconName;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const iconColor =
    variant === 'primary'
      ? colors.accentInk
      : variant === 'tonal'
        ? colors.accentOnSoft
        : variant === 'ghost'
          ? colors.accent
          : colors.ink;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        variant === 'primary' && styles.btnPrimary,
        variant === 'tonal' && styles.btnTonal,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        disabled && styles.btnDisabled,
        pressed && !disabled && styles.btnPressed,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={compact ? 15 : 17} color={iconColor} strokeWidth={2.2} /> : null}
      <Text
        style={[
          styles.btnText,
          compact && styles.btnTextCompact,
          variant === 'primary'
            ? styles.btnTextPrimary
            : variant === 'tonal'
              ? styles.btnTextTonal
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
        pressed && !disabled && styles.pressedSubtle,
      ]}
    >
      {selected ? (
        <Icon name="check" size={15} color={colors.accentInk} strokeWidth={2.6} />
      ) : null}
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.chipRow}>{children}</View>;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (next: T) => void;
  compact?: boolean;
}) {
  return (
    <View style={[styles.segmentTrack, compact && styles.segmentTrackCompact]} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => [
              styles.segmentItem,
              compact && styles.segmentItemCompact,
              active && [styles.segmentItemActive, elevation.sm],
              pressed && !active && { opacity: 0.72 },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                compact && styles.segmentTextCompact,
                active && styles.segmentTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function InsetGroup({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.insetGroup, style]}>{children}</View>;
}

export function InsetRow({
  label,
  value,
  sub,
  tone = 'default',
  last = false,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'accent' | 'warn' | 'muted';
  last?: boolean;
}) {
  return (
    <View style={[styles.insetRow, last && styles.insetRowLast]}>
      <Text style={styles.insetLabel}>{label}</Text>
      <View style={styles.insetValueWrap}>
        <Text
          style={[
            styles.insetValue,
            tone === 'accent' && { color: colors.accent, fontWeight: '700' },
            tone === 'warn' && { color: colors.warn, fontWeight: '700' },
            tone === 'muted' && { color: colors.faint, fontWeight: '500' },
          ]}
        >
          {value}
        </Text>
        {sub ? <Text style={styles.insetSub}>{sub}</Text> : null}
      </View>
    </View>
  );
}

export function FieldLabel({
  children,
  required,
}: {
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={styles.fieldLabel}>{children}</Text>
      {required ? (
        <View style={styles.requiredBadge}>
          <Text style={styles.requiredBadgeText}>必須</Text>
        </View>
      ) : null}
    </View>
  );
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
        tone === 'danger' && { color: colors.danger, fontWeight: '600' },
      ]}
    >
      {children}
    </Text>
  );
}

export function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletIcon}>
        <Icon name="check" size={11} color={colors.accent} strokeWidth={3} />
      </View>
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
    paddingTop: 14,
    paddingBottom: 72,
    alignItems: 'center',
  },
  page: { width: '100%' },

  brandMark: {
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },

  topNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: space.xl,
    flexWrap: 'wrap',
  },
  backPill: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingLeft: 10,
    paddingRight: 14,
    ...elevation.sm,
  },
  backPillText: {
    fontSize: fontSize.small,
    fontWeight: '700',
    color: colors.ink,
  },
  topNavCenter: { flex: 1, minWidth: 160 },
  topNavTitle: {
    fontSize: fontSize.h2,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  topNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },

  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 22,
  },

  callout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: radius.md,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  calloutIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  calloutBody: { flex: 1, gap: 4 },
  calloutTitle: {
    fontSize: fontSize.small + 1,
    fontWeight: '800',
    lineHeight: 21,
  },
  calloutText: {
    fontSize: fontSize.small,
    lineHeight: 21,
    fontWeight: '500',
  },

  eyebrow: {
    fontSize: fontSize.micro,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: colors.faint,
    textTransform: 'uppercase',
  },

  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.xxl,
    marginBottom: space.md,
    gap: 12,
  },
  sectionTitleLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  sectionIndexBox: {
    minWidth: 30,
    height: 26,
    paddingHorizontal: 7,
    borderRadius: radius.xs,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIndex: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.accentOnSoft,
    letterSpacing: 0.4,
    ...tabularNums,
  },
  sectionTitle: {
    fontSize: fontSize.h3 + 1,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.25,
  },
  sectionSubtitle: {
    fontSize: fontSize.caption,
    color: colors.faint,
    marginTop: 2,
  },

  stepper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: space.lg,
    ...elevation.sm,
  },
  stepItem: { flex: 1, gap: 6 },
  stepTopRow: { flexDirection: 'row', alignItems: 'center' },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  stepCircleActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    borderWidth: 2,
  },
  stepCircleBlocked: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
  },
  stepNum: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.faint,
    ...tabularNums,
  },
  stepNumActive: { color: colors.accentOnSoft },
  stepNumBlocked: { color: colors.danger },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: colors.line,
    marginHorizontal: 6,
    borderRadius: 1,
  },
  stepConnectorDone: { backgroundColor: colors.accent },
  stepLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.faint,
  },
  stepLabelActive: { color: colors.accent, fontWeight: '800' },
  stepLabelDone: { color: colors.ink, fontWeight: '700' },
  stepLabelBlocked: { color: colors.danger, fontWeight: '700' },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.1 },

  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  modeText: { fontSize: 12, fontWeight: '700', color: colors.sub },

  btn: {
    minHeight: touchTarget.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderWidth: 1.5,
  },
  btnCompact: {
    minHeight: touchTarget.min,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
  },
  btnPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    ...elevation.sm,
  },
  btnTonal: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentLine,
  },
  btnSecondary: {
    backgroundColor: colors.surface,
    borderColor: colors.lineStrong,
  },
  btnGhost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    paddingVertical: 10,
    paddingHorizontal: 10,
    minHeight: touchTarget.min,
  },
  btnDisabled: { opacity: 0.45 },
  btnPressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  pressedSubtle: { opacity: 0.8 },
  btnText: { fontSize: fontSize.body, fontWeight: '700', letterSpacing: 0.1 },
  btnTextCompact: { fontSize: fontSize.small },
  btnTextPrimary: { color: colors.accentInk },
  btnTextTonal: { color: colors.accentOnSoft },
  btnTextSecondary: { color: colors.ink },
  btnTextGhost: { color: colors.accent },

  chip: {
    minHeight: touchTarget.chip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: colors.lineInteractive,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  chipSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: { fontSize: fontSize.small + 1, fontWeight: '600', color: colors.ink },
  chipTextSelected: { color: colors.accentInk, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    padding: 4,
    gap: 4,
  },
  segmentTrackCompact: {
    padding: 3,
    borderRadius: radius.pill,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.xs + 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  segmentItemCompact: {
    flex: 0,
    minHeight: 36,
    minWidth: 44,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
  },
  segmentItemActive: {
    backgroundColor: colors.surface,
  },
  segmentText: {
    fontSize: fontSize.small,
    fontWeight: '600',
    color: colors.sub,
  },
  segmentTextCompact: {
    fontSize: fontSize.caption,
    ...tabularNums,
  },
  segmentTextActive: {
    color: colors.ink,
    fontWeight: '800',
  },

  insetGroup: {
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 16,
  },
  insetRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 12,
  },
  insetRowLast: { borderBottomWidth: 0 },
  insetLabel: {
    width: 82,
    fontSize: fontSize.caption,
    fontWeight: '700',
    color: colors.faint,
    paddingTop: 2,
  },
  insetValueWrap: { flex: 1 },
  insetValue: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.ink,
    lineHeight: 23,
    ...tabularNums,
  },
  insetSub: {
    fontSize: fontSize.caption,
    color: colors.sub,
    marginTop: 2,
  },

  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: fontSize.small,
    fontWeight: '700',
    color: colors.ink,
  },
  requiredBadge: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  requiredBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.dangerOnSoft,
  },

  hint: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },

  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bulletIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  bulletText: {
    flex: 1,
    fontSize: fontSize.small + 1,
    color: colors.ink,
    lineHeight: 23,
  },

  divider: { height: 1, backgroundColor: colors.line, marginVertical: 20 },

  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 11,
  },
  demoDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.faint },
  demoBannerText: {
    fontSize: 12,
    color: colors.sub,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
