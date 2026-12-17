import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BrandMark,
  DemoBanner,
  Eyebrow,
  ModeBadge,
  Screen,
} from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { colors, fontSize, radius, space } from '@/lib/theme';

function RoleCard({
  index,
  title,
  caption,
  onPress,
  testID,
}: {
  index: string;
  title: string;
  caption: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.roleCard, pressed && { opacity: 0.8 }]}
    >
      <Text style={styles.roleIndex}>{index}</Text>
      <View style={styles.roleText}>
        <Text style={styles.roleTitle}>{title}</Text>
        <Text style={styles.roleCaption}>{caption}</Text>
      </View>
      <View style={styles.roleArrow}>
        <Text style={styles.roleArrowText}>→</Text>
      </View>
    </Pressable>
  );
}

function Feature({ mark, title }: { mark: string; title: string }) {
  return (
    <View style={styles.feature}>
      <Text style={styles.featureMark}>{mark}</Text>
      <Text style={styles.featureTitle}>{title}</Text>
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
    <Screen width={620}>
      <View style={styles.brandRow}>
        <BrandMark size={38} />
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

      <View style={styles.roles}>
        <RoleCard
          index="01"
          testID="role-demo-01"
          title="ドライバー 01"
          caption="計画の作成から、車両データを使った実績記録まで"
          onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-01' } })}
        />
        <RoleCard
          index="02"
          testID="role-demo-02"
          title="ドライバー 02"
          caption="記録済みのサンプルと、冷凍車の車両データを確認"
          onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-02' } })}
        />
        <RoleCard
          index="03"
          testID="role-dispatcher"
          title="配車担当者"
          caption="PCブラウザ向けの配車ダッシュボードを開く"
          onPress={() => router.push('/fleet')}
        />
        <RoleCard
          index="04"
          testID="role-simulation"
          title="運行シミュレーション"
          caption="地図・走行アニメ・温度/CO2連動"
          onPress={() => router.push('/simulation')}
        />
      </View>

      <View style={styles.featureCard}>
        <Feature mark="端末" title="睡眠は端末内で完結" />
        <Feature mark="車台" title="車両センサーと紐付け" />
        <Feature mark="根拠" title="納得できる理由を表示" />
      </View>

      <View style={styles.statusRow}>
        <View style={styles.statusLeft}>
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
      </View>

      <Text style={styles.footnote}>
        眠気があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
        このアプリは運転の可否を判断しません。表示しているデータはすべて合成データです。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: space.xxl },
  brandText: { gap: 2 },
  brandName: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: 0.1 },
  brandSub: { fontSize: 10.5, fontWeight: '600', color: colors.faint, letterSpacing: 0.3 },
  heroBlock: { marginBottom: space.xxl },
  hero: {
    fontSize: fontSize.display,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 46,
    letterSpacing: -0.8,
    marginTop: 10,
    marginBottom: 14,
  },
  lead: { fontSize: fontSize.bodyLg, color: colors.sub, lineHeight: 27, maxWidth: 500 },
  roles: { gap: 10 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingVertical: 17,
    paddingHorizontal: 16,
  },
  roleIndex: {
    width: 30,
    fontSize: 11,
    fontWeight: '800',
    color: colors.faint,
    letterSpacing: 0.8,
  },
  roleText: { flex: 1, gap: 4 },
  roleTitle: { fontSize: fontSize.h3, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  roleCaption: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  roleArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleArrowText: { fontSize: 17, color: colors.accent, fontWeight: '700', marginTop: -1 },
  featureCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: 14,
    marginTop: space.xl,
  },
  feature: {
    flexGrow: 1,
    flexBasis: 150,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 3,
  },
  featureMark: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.accent,
    backgroundColor: colors.accentSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  featureTitle: { flex: 1, fontSize: fontSize.caption, fontWeight: '600', color: colors.sub },
  statusRow: {
    marginTop: space.xl,
    paddingTop: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 8,
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusNote: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 19,
    marginTop: space.xl,
  },
});
