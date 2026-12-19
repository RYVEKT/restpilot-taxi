import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '@/components/Icons';
import {
  Badge,
  Btn,
  Callout,
  Card,
  DemoBanner,
  Divider,
  Eyebrow,
  Hint,
  InsetGroup,
  InsetRow,
  ModeBadge,
  Screen,
  TopNavBar,
} from '@/components/ui';
import { getFleet, useApiMode } from '@/lib/client';
import { errorMessage } from '@/lib/errors';
import { feedbackLabel, formatTimestamp } from '@/lib/format';
import { formatAbsoluteShort, formatClockRange, formatRestWindow } from '@/lib/planner';
import { colors, elevation, fontSize, maxWidth, monoFont, radius, space, tabularNums } from '@/lib/theme';
import type { FleetDriver, FleetOverview, VehicleInfo } from '@/lib/types';

function StatTile({
  icon,
  label,
  value,
  tone = 'accent',
}: {
  icon: IconName;
  label: string;
  value: number;
  tone?: 'accent' | 'info';
}) {
  const iconBg = tone === 'info' ? colors.infoSoft : colors.accentSoft;
  const iconFg = tone === 'info' ? colors.info : colors.accent;

  return (
    <View style={[styles.statTile, elevation.sm]}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <View style={[styles.statIconWrap, { backgroundColor: iconBg }]}>
          <Icon name={icon} size={15} color={iconFg} strokeWidth={2.2} />
        </View>
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function SensorPanel({ vehicle }: { vehicle: VehicleInfo }) {
  const { telemetry } = vehicle;
  const parked = !telemetry.ignition_on && telemetry.parking_brake;
  return (
    <View style={styles.sensorBox}>
      <View style={styles.sensorHead}>
        <View style={styles.sensorTitleRow}>
          <Icon name="radio" size={14} color={parked ? colors.accent : colors.info} strokeWidth={2.2} />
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
  const isRecorded = hasPlan && driver.latest_plan?.has_rest;
  const badgeLabel = hasPlan ? (isRecorded ? '最新: 記録済み' : '最新: 予定') : '予定なし';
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
          tone={isRecorded ? 'accent' : hasPlan ? 'info' : 'neutral'}
          dot
        />
      </View>

      <View style={styles.countRow}>
        <View style={styles.countPill}>
          <Text style={styles.countText}>
            保存プラン <Text style={styles.countValue}>{driver.plan_count}</Text>
          </Text>
        </View>
        <View style={styles.countPill}>
          <Text style={styles.countText}>
            実績記録 <Text style={styles.countValue}>{driver.rest_count}</Text>
          </Text>
        </View>
      </View>

      {vehicle ? (
        <>
          <View style={styles.vehicleMeta}>
            <View style={styles.chassisBadge}>
              <Text style={styles.chassisLabel}>車台</Text>
              <Text style={styles.chassisValue}>{vehicle.chassis_number}</Text>
            </View>
            <Text style={styles.chassisSub}>
              {vehicle.length_m.toFixed(1)}m / {vehicle.height_m.toFixed(1)}m ・{' '}
              {vehicle.has_reefer ? '冷凍機あり' : '冷凍機なし'}
            </Text>
          </View>
          <SensorPanel vehicle={vehicle} />
        </>
      ) : null}

      <Divider />

      <Eyebrow>最新の計画</Eyebrow>
      {driver.latest_plan ? (
        <View style={{ marginTop: 10 }}>
          <InsetGroup>
            <InsetRow label="休憩地点" value={driver.latest_plan.stop_name} />
            <InsetRow
              label="休憩時間"
              value={formatRestWindow(
                driver.latest_plan.service_date,
                driver.latest_plan.rest_start_at,
                driver.latest_plan.rest_end_at,
                driver.latest_plan.rest_start_time,
                driver.latest_plan.rest_end_time,
              )}
              sub={`出発 ${formatAbsoluteShort(
                driver.latest_plan.service_date,
                driver.latest_plan.departure_at,
              )}`}
            />
            <InsetRow
              label="到着予定"
              value={formatAbsoluteShort(
                driver.latest_plan.service_date,
                driver.latest_plan.estimated_arrival_at,
              )}
              sub={`${formatTimestamp(driver.latest_plan.created_at)} に保存`}
              last
            />
          </InsetGroup>
        </View>
      ) : (
        <Text style={[styles.emptyText, { marginTop: 8 }]}>まだ計画はありません。</Text>
      )}

      <View style={{ height: space.lg }} />

      <Eyebrow>最新の実績</Eyebrow>
      {driver.latest_rest ? (
        <View style={{ marginTop: 10 }}>
          <InsetGroup>
            <InsetRow
              label="休憩実績"
              value={formatClockRange(
                driver.latest_rest.service_date,
                driver.latest_rest.actual_start_at,
                driver.latest_rest.actual_end_at,
              )}
              sub={`${driver.latest_rest.rest_minutes}分`}
              tone="accent"
            />
            <InsetRow
              label="駐車場・記録"
              value={feedbackLabel(driver.latest_rest.parking_feedback)}
              sub={driver.latest_rest.recorded_via === 'vehicle_sensor' ? '車両センサー' : '手入力'}
              last
            />
          </InsetGroup>
        </View>
      ) : (
        <Text style={[styles.emptyText, { marginTop: 8 }]}>実績記録はまだありません。</Text>
      )}
    </Card>
  );
}

export default function FleetScreen() {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();
  const twoCol = width >= 840;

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

  function goHome() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen width={maxWidth.fleet}>
      <TopNavBar
        backLabel="ホーム"
        onBack={goHome}
        right={
          <>
            <DemoBanner />
            <ModeBadge mode={mode} />
          </>
        }
      />

      <View style={styles.titleRow}>
        <View style={{ flex: 1, minWidth: 240 }}>
          <Eyebrow>DISPATCHER / OPERATIONS</Eyebrow>
          <Text style={styles.pageTitle}>運行管理ダッシュボード</Text>
          <Text style={styles.pageSubtitle}>
            {fleet ? fleet.company.name : 'デモ運輸'} ・ 配車と車両の状況
          </Text>
        </View>
        <View style={styles.titleActions}>
          <Btn
            label="ライブ運行デモ"
            variant="tonal"
            icon="navigation"
            compact
            onPress={() => router.push('/simulation')}
          />
          <Btn
            label={loading ? '更新中…' : '更新'}
            variant="secondary"
            icon="refresh-cw"
            compact
            onPress={() => {
              setError(null);
              setLoading(true);
              void load();
            }}
            disabled={loading}
          />
        </View>
      </View>

      <Callout tone="info" icon="shield-check" title="プライバシー保護の境界">
        表示するのは運行の予定・実績と車両センサーの運行データだけです。睡眠・体調などの個人データは表示しません。
      </Callout>

      {error ? (
        <View style={{ marginTop: 14 }}>
          <Hint tone="danger">{error}</Hint>
        </View>
      ) : null}

      {fleet ? (
        <>
          <View style={styles.statsGrid}>
            <StatTile icon="user" label="ドライバー" value={fleet.totals.drivers} tone="accent" />
            <StatTile icon="truck" label="車両（車台）" value={vehicleCount} tone="info" />
            <StatTile icon="route" label="保存プラン" value={fleet.totals.plans} tone="info" />
            <StatTile icon="check" label="実績記録" value={fleet.totals.rests} tone="accent" />
          </View>

          <View style={styles.grid}>
            {fleet.drivers.map((driver) => (
              <DriverCard key={driver.id} driver={driver} twoCol={twoCol} />
            ))}
          </View>
        </>
      ) : !error ? (
        <Text style={[styles.emptyText, { marginTop: 20 }]}>読み込み中…</Text>
      ) : null}

      <Text style={styles.footnote}>
        表示しているデータはすべて合成データです。実データの運用には認証・権限管理・車両データの契約と、
        労使双方の合意が必要です。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 16,
    marginBottom: space.lg,
    flexWrap: 'wrap',
  },
  titleActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' },
  pageTitle: {
    fontSize: fontSize.hero,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.7,
    marginTop: 6,
  },
  pageSubtitle: { fontSize: fontSize.body, color: colors.sub, marginTop: 5 },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: space.lg,
  },
  statTile: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: 18,
    gap: 8,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statLabel: {
    fontSize: fontSize.caption,
    fontWeight: '700',
    color: colors.faint,
  },
  statIconWrap: {
    width: 30,
    height: 30,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.8,
    ...tabularNums,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: space.lg },
  driverCard: { flexGrow: 1, minWidth: 300, padding: 20 },
  driverHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  driverAvatar: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.accentOnSoft,
    ...tabularNums,
  },
  driverIdentity: { flex: 1, gap: 3 },
  driverName: {
    fontSize: fontSize.h3,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.2,
  },
  driverVehicle: { fontSize: fontSize.caption, color: colors.sub, lineHeight: 19 },

  countRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  countPill: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  countText: { fontSize: fontSize.caption, color: colors.sub, fontWeight: '600' },
  countValue: { fontWeight: '800', color: colors.ink, ...tabularNums },

  vehicleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  chassisBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chassisLabel: { fontSize: 11.5, fontWeight: '700', color: colors.faint },
  chassisValue: { fontFamily: monoFont, fontSize: fontSize.caption, fontWeight: '700', color: colors.ink },
  chassisSub: { fontSize: fontSize.caption, color: colors.sub },

  sensorBox: {
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 13,
    marginTop: 10,
  },
  sensorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sensorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  sensorTitle: { fontSize: fontSize.caption, fontWeight: '800', color: colors.ink },
  sensorTime: { fontSize: 12, color: colors.faint, ...tabularNums },
  sensorMain: { fontSize: fontSize.small, color: colors.ink, fontWeight: '700', marginTop: 7 },
  sensorSub: { fontSize: fontSize.caption, color: colors.sub, marginTop: 3, lineHeight: 19 },

  emptyText: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },
  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 20,
    marginTop: space.xxl,
  },
});
