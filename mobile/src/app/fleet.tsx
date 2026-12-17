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
import { colors, fontSize, maxWidth, monoFont, radius, space } from '@/lib/theme';
import type { FleetDriver, FleetOverview, VehicleInfo } from '@/lib/types';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function SensorLine({ vehicle }: { vehicle: VehicleInfo }) {
  const { telemetry } = vehicle;
  const parked = !telemetry.ignition_on && telemetry.parking_brake;
  return (
    <View style={styles.sensorBox}>
      <View style={styles.sensorHead}>
        <View style={styles.sensorTitleRow}>
          <View style={[styles.sensorDot, parked && styles.sensorDotOn]} />
          <Text style={styles.sensorTitle}>車両センサー（モック）</Text>
        </View>
        <Text style={styles.sensorTime}>{formatTimestamp(telemetry.captured_at)}</Text>
      </View>
      <Text style={styles.sensorMain}>
        {telemetry.location_label} ・{' '}
        {telemetry.ignition_on ? '走行中' : telemetry.parking_brake ? '停車中（PブレーキON）' : '停車中'}
      </Text>
      <Text style={styles.sensorSub}>
        駐車場観測：{telemetry.parking_observation ? feedbackLabel(telemetry.parking_observation) : '未観測'}
        {telemetry.parked_since ? ` ・ ${telemetry.parked_since} から` : ''}
      </Text>
    </View>
  );
}

function DriverCard({ driver, twoCol }: { driver: FleetDriver; twoCol: boolean }) {
  const hasPlan = driver.latest_plan !== null;
  const badgeLabel = hasPlan
    ? driver.latest_plan?.has_rest
      ? '最新: 記録済み'
      : '最新: 予定'
    : '予定なし';
  const vehicle = driver.vehicle;

  return (
    <Card style={[styles.driverCard, { flexBasis: twoCol ? '48%' : '100%' }]}>
      <View style={styles.driverHead}>
        <View style={styles.driverAvatar}>
          <Text style={styles.driverAvatarText}>{driver.id.replace('demo-', '')}</Text>
        </View>
        <View style={styles.driverIdentity}>
          <Text style={styles.driverName}>{driver.name}</Text>
          <Text style={styles.driverVehicle}>
            {vehicle ? `${vehicle.plate_number} ・ ${vehicle.vehicle_type}` : '車両未紐付け'}
          </Text>
        </View>
        <Badge
          label={badgeLabel}
          tone={hasPlan && driver.latest_plan?.has_rest ? 'accent' : 'neutral'}
        />
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countText}>
          保存プラン <Text style={styles.countValue}>{driver.plan_count}</Text>
        </Text>
        <Text style={styles.countDivider}>/</Text>
        <Text style={styles.countText}>
          実績記録 <Text style={styles.countValue}>{driver.rest_count}</Text>
        </Text>
      </View>

      {vehicle ? (
        <>
          <View style={styles.vehicleMeta}>
            <Text style={styles.chassisLabel}>車台</Text>
            <Text style={styles.chassisValue}>{vehicle.chassis_number}</Text>
            <Text style={styles.chassisSub}>
              {vehicle.length_m.toFixed(1)}m / {vehicle.height_m.toFixed(1)}m ・{' '}
              {vehicle.has_reefer ? '冷凍機あり' : '冷凍機なし'}
            </Text>
          </View>
          <SensorLine vehicle={vehicle} />
        </>
      ) : null}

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
        <Text style={[styles.emptyText, { marginTop: 7 }]}>まだ計画はありません。</Text>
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
            駐車場：{feedbackLabel(driver.latest_rest.parking_feedback)} ・{' '}
            {driver.latest_rest.recorded_via === 'vehicle_sensor' ? '車両センサー' : '手入力'}
          </Text>
        </>
      ) : (
        <Text style={[styles.emptyText, { marginTop: 7 }]}>実績記録はまだありません。</Text>
      )}
    </Card>
  );
}

export default function FleetScreen() {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();
  const twoCol = width >= 820;

  const [fleet, setFleet] = useState<FleetOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await getFleet();
      setFleet(data);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 初回取得。状態更新は非同期リクエスト完了後に行う。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const vehicleCount = fleet?.drivers.filter((driver) => driver.vehicle !== null).length ?? 0;

  return (
    <Screen width={maxWidth.fleet}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.replace('/')}
          hitSlop={10}
          accessibilityRole="button"
          style={styles.backButton}
        >
          <Text style={styles.backText}>← 戻る</Text>
        </Pressable>
        <View style={styles.topRight}>
          <DemoBanner />
          <ModeBadge mode={mode} />
        </View>
      </View>

      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Eyebrow>DISPATCHER</Eyebrow>
          <Text style={styles.pageTitle}>配車ダッシュボード</Text>
          <Text style={styles.pageSubtitle}>
            {fleet ? fleet.company.name : 'デモ運輸'} ・ 運行と車両の状況
          </Text>
        </View>
        <View style={styles.titleActions}>
          <Btn
            label="ライブ運行デモ"
            variant="secondary"
            onPress={() => router.push('/simulation')}
          />
          <Btn
            label={loading ? '更新中…' : '更新'}
            variant="secondary"
            onPress={() => {
              setError(null);
              setLoading(true);
              void load();
            }}
            disabled={loading}
          />
        </View>
      </View>

      <View style={styles.privacyBar}>
        <View style={styles.privacyMark} />
        <Text style={styles.privacyText}>
          表示するのは運行の予定・実績と車両センサーの運行データだけです。睡眠・体調などの個人データは表示しません。
        </Text>
      </View>

      {error ? (
        <View style={{ marginTop: 12 }}>
          <Hint tone="danger">{error}</Hint>
        </View>
      ) : null}

      {fleet ? (
        <>
          <View style={styles.statsCard}>
            <Stat label="ドライバー" value={fleet.totals.drivers} />
            <Stat label="車両（車台）" value={vehicleCount} />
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
        表示しているデータはすべて合成データです。実データの運用には認証・権限管理・車両データの契約と、
        労使双方の合意が必要です。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.xl,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  backButton: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  backText: { fontSize: fontSize.small, fontWeight: '600', color: colors.sub },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, marginBottom: space.lg, flexWrap: 'wrap' },
  titleActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  pageTitle: {
    fontSize: fontSize.hero,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.7,
    marginTop: 6,
  },
  pageSubtitle: { fontSize: fontSize.body, color: colors.sub, marginTop: 5 },
  privacyBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 14,
  },
  privacyMark: { width: 3, borderRadius: 2, backgroundColor: colors.accent },
  privacyText: { flex: 1, fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  statsCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginTop: space.lg,
    gap: 4,
  },
  stat: { flexGrow: 1, flexBasis: 120, paddingVertical: 4, paddingHorizontal: 6 },
  statLabel: { fontSize: 10.5, fontWeight: '700', color: colors.faint, letterSpacing: 0.5 },
  statValue: { fontSize: 30, fontWeight: '800', color: colors.ink, marginTop: 3, letterSpacing: -0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: space.lg },
  driverCard: { flexGrow: 1, minWidth: 300, padding: 18 },
  driverHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  driverAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverAvatarText: { fontSize: 12, fontWeight: '800', color: colors.accent, letterSpacing: 0.3 },
  driverIdentity: { flex: 1, gap: 3 },
  driverName: { fontSize: fontSize.h3, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  driverVehicle: { fontSize: fontSize.caption, color: colors.sub, lineHeight: 17 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  countText: { fontSize: fontSize.caption, color: colors.faint },
  countValue: { fontWeight: '800', color: colors.ink },
  countDivider: { fontSize: fontSize.caption, color: colors.lineStrong },
  vehicleMeta: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 12,
  },
  chassisLabel: { fontSize: 10.5, fontWeight: '700', color: colors.faint },
  chassisValue: { fontFamily: monoFont, fontSize: fontSize.caption, color: colors.ink },
  chassisSub: { fontSize: fontSize.caption, color: colors.sub },
  sensorBox: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 10,
  },
  sensorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sensorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  sensorDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lineStrong },
  sensorDotOn: { backgroundColor: colors.accent },
  sensorTitle: { fontSize: 10.5, fontWeight: '700', color: colors.ink },
  sensorTime: { fontSize: 10.5, color: colors.faint },
  sensorMain: { fontSize: fontSize.small, color: colors.ink, fontWeight: '600', marginTop: 7 },
  sensorSub: { fontSize: fontSize.caption, color: colors.sub, marginTop: 3 },
  planTitle: { fontSize: fontSize.bodyLg, fontWeight: '700', color: colors.ink, marginTop: 7 },
  planLine: { fontSize: fontSize.small, color: colors.ink, lineHeight: 20, marginTop: 3 },
  meta: { fontSize: fontSize.caption, color: colors.faint, marginTop: 7 },
  emptyText: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20 },
  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 19,
    marginTop: space.xxl,
  },
});
