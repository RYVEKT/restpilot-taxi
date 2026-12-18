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

function Feature({
  icon,
  label,
  detail,
}: {
  icon: IconName;
  label: string;
  detail: string;
}) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Icon name={icon} size={16} color={colors.accent} strokeWidth={2.2} />
      </View>
      <View style={styles.featureBody}>
        <Text style={styles.featureLabel}>{label}</Text>
        <Text style={styles.featureDetail}>{detail}</Text>
      </View>
    </View>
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
        <Eyebrow>休憩のタイミングを、根拠つきで</Eyebrow>
        <Text style={styles.hero}>
          休憩の計画を、{'\n'}シンプルに。
        </Text>
        <Text style={styles.lead}>
          体調と運行条件から、理由つきで休憩のタイミングを提案します。
          車両（車台）とセンサーを紐付けた実験版です。
        </Text>
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>ドライバー向け</Text>
        <View style={styles.roles}>
          <RoleCard
            index="01"
            icon="user"
            testID="role-demo-01"
            title="ドライバー 01"
            caption="計画の作成から、車両データを使った実績記録まで"
            onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-01' } })}
          />
          <RoleCard
            index="02"
            icon="truck"
            testID="role-demo-02"
            title="ドライバー 02"
            caption="記録済みのサンプルと、冷凍車の車両データを確認"
            onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-02' } })}
          />
        </View>
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>運行管理・ライブデモ</Text>
        <View style={styles.roles}>
          <RoleCard
            index="03"
            icon="dashboard"
            tone="info"
            testID="role-dispatcher"
            title="配車担当者"
            caption="PCブラウザ向けの配車ダッシュボードを開く"
            onPress={() => router.push('/fleet')}
          />
          <RoleCard
            index="04"
            icon="navigation"
            tone="info"
            testID="role-simulation"
            title="運行シミュレーション"
            caption="地図・走行アニメ・温度/CO2連動"
            onPress={() => router.push('/simulation')}
          />
        </View>
      </View>

      <Card tone="muted" style={styles.featureCard}>
        <Feature icon="shield-check" label="端末内完結" detail="睡眠は端末内のみで処理" />
        <Feature icon="radio" label="車台連携" detail="車両センサーと紐付け" />
        <Feature icon="route" label="根拠つき" detail="納得できる理由を表示" />
      </Card>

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
