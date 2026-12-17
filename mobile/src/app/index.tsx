import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, DemoBanner, Eyebrow, ModeBadge, Screen } from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { colors, fontSize, radius, space } from '@/lib/theme';

function RoleCard({
  title,
  caption,
  onPress,
  testID,
}: {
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
      style={({ pressed }) => [styles.roleCard, pressed && { opacity: 0.82 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.roleTitle}>{title}</Text>
        <Text style={styles.roleCaption}>{caption}</Text>
      </View>
      <Text style={styles.roleArrow}>→</Text>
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
    <Screen width={520}>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>R</Text>
        </View>
        <Text style={styles.brandName}>RestPilot</Text>
        <View style={{ flex: 1 }} />
        <Badge label="実験版" tone="neutral" />
      </View>

      <DemoBanner />

      <Text style={styles.hero}>
        休憩の計画を、{'\n'}シンプルに。
      </Text>
      <Text style={styles.lead}>
        ドライバーの体調と運行計画から、理由つきで休憩のタイミングを提案します。まずはデモアカウントを選んでください。
      </Text>

      <View style={styles.roles}>
        <RoleCard
          testID="role-demo-01"
          title="ドライバー 01"
          caption="デモドライバー。計画の作成から実績の記録まで試せます"
          onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-01' } })}
        />
        <RoleCard
          testID="role-demo-02"
          title="ドライバー 02"
          caption="デモドライバー。記録済みのサンプルがあります"
          onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-02' } })}
        />
        <RoleCard
          testID="role-dispatcher"
          title="配車担当者"
          caption="PCブラウザ向けの配車ダッシュボードを開きます"
          onPress={() => router.push('/fleet')}
        />
      </View>

      <View style={styles.statusRow}>
        <Eyebrow>バックエンド</Eyebrow>
        <ModeBadge mode={mode} />
      </View>
      <Text style={styles.statusNote}>
        {mode === 'api'
          ? 'ローカルの FastAPI に接続しています。'
          : mode === 'offline'
            ? 'APIに接続できないため、モックデータで動作しています。'
            : '接続を確認しています…'}
      </Text>

      <Text style={styles.footnote}>
        眠気があるときは、予定にかかわらず安全を確保して速やかに休憩してください。このアプリは運転の可否を判断しません。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: space.lg },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: colors.accentInk, fontWeight: '800', fontSize: 17 },
  brandName: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: 0.2 },
  hero: {
    fontSize: fontSize.hero,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 42,
    letterSpacing: -0.3,
    marginBottom: space.md,
  },
  lead: { fontSize: fontSize.body, color: colors.sub, lineHeight: 24, marginBottom: space.xl },
  roles: { gap: 10 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  roleTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 3 },
  roleCaption: { fontSize: fontSize.small, color: colors.sub, lineHeight: 19 },
  roleArrow: { fontSize: 20, color: colors.accent, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.xl },
  statusNote: { fontSize: fontSize.small, color: colors.sub, marginTop: 6, lineHeight: 19 },
  footnote: { fontSize: fontSize.caption, color: colors.faint, lineHeight: 18, marginTop: space.xl },
});
