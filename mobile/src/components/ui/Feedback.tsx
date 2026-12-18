import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '@/components/Icons';
import { colors, elevation, fontSize, radius, space, tabularNums } from '@/lib/theme';

export type CalloutTone = 'info' | 'accent' | 'warn' | 'danger';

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
        {title ? <Text style={[styles.calloutTitle, { color: palette.fg }]}>{title}</Text> : null}
        <Text style={[styles.calloutText, { color: palette.fg }]}>{children}</Text>
      </View>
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

export type BadgeTone = 'neutral' | 'accent' | 'info' | 'warn' | 'danger';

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

export function DemoBanner() {
  return (
    <View style={styles.demoBanner}>
      <View style={styles.demoDot} />
      <Text style={styles.demoBannerText}>DEMO ・ 合成データ</Text>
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

const styles = StyleSheet.create({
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
  stepCircleDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  stepCircleActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent, borderWidth: 2 },
  stepCircleBlocked: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  stepNum: { fontSize: 11.5, fontWeight: '800', color: colors.faint, ...tabularNums },
  stepNumActive: { color: colors.accentOnSoft },
  stepNumBlocked: { color: colors.danger },
  stepConnector: { flex: 1, height: 2, backgroundColor: colors.line, marginHorizontal: 6, borderRadius: 1 },
  stepConnectorDone: { backgroundColor: colors.accent },
  stepLabel: { fontSize: 12, fontWeight: '600', color: colors.faint },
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
  demoBannerText: { fontSize: 12, color: colors.sub, fontWeight: '700', letterSpacing: 0.2 },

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
  bulletText: { flex: 1, fontSize: fontSize.small + 1, color: colors.ink, lineHeight: 23 },
});
