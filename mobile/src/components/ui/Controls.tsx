import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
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
      {selected ? <Icon name="check" size={15} color={colors.accentInk} strokeWidth={2.6} /> : null}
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

const styles = StyleSheet.create({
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
  sectionSubtitle: { fontSize: fontSize.caption, color: colors.faint, marginTop: 2 },

  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  fieldLabel: { fontSize: fontSize.small, fontWeight: '700', color: colors.ink },
  requiredBadge: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  requiredBadgeText: { fontSize: 11, fontWeight: '800', color: colors.dangerOnSoft },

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
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent, ...elevation.sm },
  btnTonal: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  btnSecondary: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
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
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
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
  segmentTrackCompact: { padding: 3, borderRadius: radius.pill },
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
  segmentItemActive: { backgroundColor: colors.surface },
  segmentText: { fontSize: fontSize.small, fontWeight: '600', color: colors.sub },
  segmentTextCompact: { fontSize: fontSize.caption, ...tabularNums },
  segmentTextActive: { color: colors.ink, fontWeight: '800' },
});
