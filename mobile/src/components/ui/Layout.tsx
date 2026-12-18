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
import { Icon } from '@/components/Icons';
import { Eyebrow } from '@/components/ui/Controls';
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

export type CardTone = 'default' | 'low' | 'muted' | 'accent' | 'info' | 'warn' | 'danger';

const toneStyle: Record<
  CardTone,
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
  tone?: CardTone;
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

export function Divider() {
  return <View style={styles.divider} />;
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
  pressedSubtle: { opacity: 0.8 },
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

  divider: { height: 1, backgroundColor: colors.line, marginVertical: 20 },
});
