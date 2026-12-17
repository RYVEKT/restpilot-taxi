import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  Badge,
  Btn,
  Card,
  DemoBanner,
  Divider,
  Eyebrow,
  Hint,
  ModeBadge,
  Screen,
} from '@/components/ui';
import { getFleet, useApiMode } from '@/lib/client';
import { errorMessage } from '@/lib/errors';
import { feedbackLabel, formatTimestamp } from '@/lib/format';
import { colors, fontSize, maxWidth, radius, space } from '@/lib/theme';
import type { FleetDriver, FleetOverview } from '@/lib/types';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </Card>
  );
}

function DriverCard({ driver, twoCol }: { driver: FleetDriver; twoCol: boolean }) {
  const hasPlan = driver.latest_plan !== null;
  const badgeLabel = hasPlan
    ? driver.latest_plan?.has_rest
      ? '最新: 記録済み'
      : '最新: 予定'
    : '予定なし';

  return (
    <Card style={[styles.driverCard, { flexBasis: twoCol ? '46%' : '100%' }]}>
      <View style={styles.driverHead}>
        <Text style={styles.driverName}>{driver.name}</Text>
        <Badge
          label={badgeLabel}
          tone={hasPlan && driver.latest_plan?.has_rest ? 'accent' : 'neutral'}
        />
      </View>
      <Text style={styles.driverCounts}>
        保存プラン {driver.plan_count} ・ 実績記録 {driver.rest_count}
      </Text>

      <Divider />

      <Eyebrow>最新の計画</Eyebrow>
      {driver.latest_plan ? (
        <>
          <Text style={styles.planTitle}>{driver.latest_plan.stop_name}</Text>
          <Text style={styles.planLine}>
            出発 {driver.latest_plan.departure_time} ・ 休憩 {driver.latest_plan.rest_start_time}〜
            {driver.latest_plan.rest_end_time}
          </Text>
          <Text style={styles.planLine}>到着予定 {driver.latest_plan.estimated_arrival_time}</Text>
          <Text style={styles.meta}>{formatTimestamp(driver.latest_plan.created_at)} に保存</Text>
        </>
      ) : (
        <Text style={[styles.emptyText, { marginTop: 6 }]}>まだ計画はありません。</Text>
      )}

      <Divider />

      <Eyebrow>最新の実績</Eyebrow>
      {driver.latest_rest ? (
        <>
          <Text style={[styles.planLine, { marginTop: 8 }]}>
            実績 {driver.latest_rest.actual_start_time}〜{driver.latest_rest.actual_end_time}（
            {driver.latest_rest.rest_minutes}分）
          </Text>
          <Text style={styles.planLine}>
            駐車場：{feedbackLabel(driver.latest_rest.parking_feedback)}
          </Text>
        </>
      ) : (
        <Text style={[styles.emptyText, { marginTop: 6 }]}>実績記録はまだありません。</Text>
      )}
    </Card>
  );
}

export default function FleetScreen() {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();
  const twoCol = width >= 760;

  const [fleet, setFleet] = useState<FleetOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setFleet(await getFleet());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen width={maxWidth.fleet}>
      <View style={{ maxWidth: maxWidth.fleet, width: '100%' }}>
        <DemoBanner />

        <View style={styles.topBar}>
          <Pressable onPress={() => router.replace('/')} hitSlop={10} accessibilityRole="button">
            <Text style={styles.backText}>← 戻る</Text>
          </Pressable>
          <ModeBadge mode={mode} />
        </View>

        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>配車ダッシュボード</Text>
            <Text style={styles.pageSubtitle}>
              {fleet ? fleet.company.name : 'デモ運輸'} ・ 配車担当者ビュー
            </Text>
          </View>
          <Btn
            label={loading ? '更新中…' : '更新'}
            variant="secondary"
            onPress={() => void load()}
            disabled={loading}
          />
        </View>

        <Card tone="muted" style={{ marginTop: 14 }}>
          <Text style={styles.privacyText}>
            この画面には運行の予定と実績だけを表示します。睡眠・体調などの個人データは表示されません。
          </Text>
        </Card>

        {error ? (
          <View style={{ marginTop: 12 }}>
            <Hint tone="danger">{error}</Hint>
          </View>
        ) : null}

        {fleet ? (
          <>
            <View style={styles.statsRow}>
              <Stat label="ドライバー" value={fleet.totals.drivers} />
              <Stat label="保存プラン" value={fleet.totals.plans} />
              <Stat label="実績記録" value={fleet.totals.rests} />
            </View>

            <View style={styles.grid}>
              {fleet.drivers.map((driver) => (
                <DriverCard key={driver.id} driver={driver} twoCol={twoCol} />
              ))}
            </View>
          </>
        ) : !error ? (
          <Text style={[styles.emptyText, { marginTop: 18 }]}>読み込み中…</Text>
        ) : null}

        <Text style={styles.footnote}>
          表示しているデータはすべて合成データです。実データの運用には認証と権限管理の実装が必要です。
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.lg,
  },
  backText: { fontSize: fontSize.body, fontWeight: '600', color: colors.sub },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  pageTitle: { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  pageSubtitle: { fontSize: fontSize.body, color: colors.sub, marginTop: 4 },
  privacyText: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: space.lg, flexWrap: 'wrap' },
  statCard: {
    flexGrow: 1,
    flexBasis: 120,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius.md,
  },
  statLabel: { fontSize: fontSize.caption, fontWeight: '700', color: colors.faint, letterSpacing: 0.4 },
  statValue: { fontSize: 28, fontWeight: '800', color: colors.ink, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: space.lg },
  driverCard: { flexGrow: 1, minWidth: 280 },
  driverHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  driverName: { fontSize: 19, fontWeight: '800', color: colors.ink },
  driverCounts: { fontSize: fontSize.small, color: colors.sub, marginTop: 4 },
  planTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, marginTop: 6 },
  planLine: { fontSize: fontSize.small, color: colors.ink, lineHeight: 20, marginTop: 3 },
  meta: { fontSize: fontSize.caption, color: colors.faint, marginTop: 6 },
  emptyText: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 18,
    marginTop: space.xl,
  },
});
