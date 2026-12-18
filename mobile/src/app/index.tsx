import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icons';
import {
  BrandMark,
  Card,
  DemoBanner,
  Eyebrow,
  ModeBadge,
  Screen,
} from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { colors, elevation, fontSize, radius, space, touchTarget } from '@/lib/theme';

function RoleCard({
  index,
  title,
  caption,
  icon,
  tone = 'accent',
  onPress,
  testID,
}: {
  index: string;
  title: string;
  caption: string;
  icon: IconName;
  tone?: 'accent' | 'info';
  onPress: () => void;
  testID: string;
}) {
  const iconBg = tone === 'info' ? colors.infoSoft : colors.accentSoft;
  const iconFg = tone === 'info' ? colors.info : colors.accent;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.roleCard,
        elevation.sm,
        pressed && styles.roleCardPressed,
      ]}
    >
      <View style={[styles.roleIconBox, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={20} color={iconFg} strokeWidth={2.1} />
      </View>
      <View style={styles.roleText}>
        <View style={styles.roleTitleRow}>
          <Text style={styles.roleIndex}>{index}</Text>
          <Text style={styles.roleTitle}>{title}</Text>
        </View>
        <Text style={styles.roleCaption}>{caption}</Text>
      </View>
      <View style={styles.roleChevron}>
        <Icon name="chevron-right" size={18} color={colors.faint} strokeWidth={2.3} />
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const mode = useApiMode();

  useEffect(() => {
    void checkHealth();
  }, []);

  return (
    <Screen width={660}>
      <View style={styles.brandRow}>
        <BrandMark size={42} />
        <View style={styles.brandText}>
          <Text style={styles.brandName}>RestPilot</Text>
          <Text style={styles.brandSub}>トラックドライバーの休憩計画</Text>
        </View>
        <View style={{ flex: 1 }} />
        <DemoBanner />
      </View>

      <View style={styles.heroBlock}>
        <Eyebrow>2つの画面を、デモで確認</Eyebrow>
        <Text style={styles.hero}>
          現場で使う画面を、{'\n'}そのまま確認する。
        </Text>
        <Text style={styles.lead}>
          ドライバーは端末で乗務開始から休憩記録まで。運行管理者は配車と車両の状況を画面で確認します。
          表示しているデータはすべて合成データです。
        </Text>
      </View>

      <View style={styles.roles}>
        <RoleCard
          index="01"
          icon="user"
          testID="role-driver"
          title="ドライバーが見る画面"
          caption="乗務開始から、休憩計画の自動作成・実績記録まで（端末モック）"
          onPress={() => router.push('/driver')}
        />
        <RoleCard
          index="02"
          icon="dashboard"
          tone="info"
          testID="role-dispatcher"
          title="運行管理者が見る画面"
          caption="配車・運行状況と車両センサーを確認（PC ブラウザ向け）"
          onPress={() => router.push('/fleet')}
        />
      </View>

      <Text style={styles.simNote}>
        合成地図・温度/CO2 のライブ運行デモは、運行管理者画面の「ライブ運行デモ」から開けます。
      </Text>

      <Card tone="low" style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <Eyebrow>バックエンド</Eyebrow>
          <ModeBadge mode={mode} />
        </View>
        <Text style={styles.statusNote}>
          {mode === 'api'
            ? 'ローカルの FastAPI に接続しています。'
            : mode === 'offline'
              ? 'APIに接続できないため、端末内のモックで動作しています。'
              : '接続を確認しています…'}
        </Text>
      </Card>

      <Text style={styles.footnote}>
        眠気があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
        このアプリは運転の可否を判断しません。表示しているデータはすべて合成データです。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: space.xxl,
  },
  brandText: { gap: 2 },
  brandName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.2,
  },
  brandSub: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.faint,
  },

  heroBlock: { marginBottom: space.xxl },
  hero: {
    fontSize: fontSize.display,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 45,
    letterSpacing: -0.8,
    marginTop: 10,
    marginBottom: 14,
  },
  lead: {
    fontSize: fontSize.body,
    color: colors.sub,
    lineHeight: 26,
    maxWidth: 540,
  },

  group: { marginBottom: space.xl },
  groupLabel: {
    fontSize: fontSize.caption,
    fontWeight: '800',
    color: colors.faint,
    letterSpacing: 0.4,
    marginBottom: 10,
    paddingLeft: 4,
  },
  roles: { gap: 10 },
  simNote: {
    fontSize: fontSize.small,
    color: colors.sub,
    lineHeight: 20,
    marginTop: space.md,
    paddingHorizontal: 2,
  },
  roleCard: {
    minHeight: touchTarget.min + 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  roleCardPressed: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.accentLine,
    transform: [{ scale: 0.992 }],
  },
  roleIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleText: { flex: 1, gap: 4 },
  roleTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roleIndex: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.faint,
    letterSpacing: 0.5,
  },
  roleTitle: {
    fontSize: fontSize.h3,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.2,
  },
  roleCaption: {
    fontSize: fontSize.small,
    color: colors.sub,
    lineHeight: 21,
  },
  roleChevron: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },

  featureCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    marginTop: space.xs,
  },
  feature: {
    flexGrow: 1,
    flexBasis: 170,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.xs + 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureBody: { flex: 1, gap: 1 },
  featureLabel: { fontSize: fontSize.small, fontWeight: '800', color: colors.ink },
  featureDetail: { fontSize: fontSize.caption, color: colors.sub, lineHeight: 18 },

  statusCard: {
    marginTop: space.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 8,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusNote: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },

  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 20,
    marginTop: space.xl,
  },
});
