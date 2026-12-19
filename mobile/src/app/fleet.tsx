import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/Icons';
import {
  Badge,
  Btn,
  Card,
  DemoBanner,
  Divider,
  Hint,
  Eyebrow,
  InsetGroup,
  InsetRow,
  ModeBadge,
  Screen,
  TopNavBar,
} from '@/components/ui';
import { readTrip, type Trip } from '@/lib/liveTrip';
import { getFleet, useApiMode } from '@/lib/client';
import { errorMessage } from '@/lib/errors';
import { feedbackLabel, formatTimestamp } from '@/lib/format';
import { formatAbsoluteShort, formatClockRange, formatRestWindow } from '@/lib/planner';
import { colors, fontSize, maxWidth, monoFont, radius, space, tabularNums } from '@/lib/theme';
import type { FleetDriver, FleetOverview, VehicleInfo } from '@/lib/types';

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

function DriverCard({ driver, linked }: { driver: FleetDriver; linked: Trip | null }) {
  const hasPlan = driver.latest_plan !== null;
  const isRecorded = hasPlan && driver.latest_plan?.has_rest;
  const badgeLabel = linked ? '端末連携' : hasPlan ? (isRecorded ? '最新: 記録済み' : '最新: 予定') : '予定なし';
  const vehicle = driver.vehicle;

  return (
    <Card style={[styles.driverCard, { width: '100%' }]}>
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

      {linked ? (
        <View style={{ gap: 8, marginTop: 12 }}>
          <Text style={styles.cell}>東京営業所 → {linked.stop} → 岐阜羽島IC</Text>
          <Text style={styles.cell}>休憩実績　{linked.record}</Text>
          <Text style={styles.cell}>{linked.clock} 時点　{linked.status} ・ 残り {linked.remainingKm} km</Text>
        </View>
      ) : <>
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
      </>}
    </Card>
  );
}

export default function FleetScreen() {
  return <FleetDashboard live={false} />;
}

export function FleetDashboard({ live }: { live: boolean }) {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();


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

  const [selected, select] = useState('');
  const [trip, setTrip] = useState(readTrip);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTrip(readTrip());
      if (live) setTick(n => n + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [live]);

  const rows = (fleet?.drivers ?? []).map(driver => {
    const current = driver.id === 'demo-01' ? trip : null;
    const sensor = driver.vehicle?.telemetry;
    const plan = driver.latest_plan;
    return {
      id: driver.id, name: driver.name, plate: driver.vehicle?.plate_number ?? '未配車',
      status: current?.status ?? (!sensor ? '未接続' : sensor.speed_kmh ? '走行中' : sensor.rest_detected ? '休憩中' : '停車中'),
      location: current?.location ?? sensor?.location_label.split('（')[0] ?? '—',
      eta: current?.eta ?? plan?.estimated_arrival_time ?? '—',
      duration: current ? current.minutes + ' 分' : '—',
      progress: current?.progress,
      detail: current ? `${current.clock} 時点　休憩地 ${current.stop}　岐阜羽島ICまで ${current.remainingKm} km`
        : plan ? '休憩予定　' + plan.stop_name + '　' + plan.rest_start_time + '〜' + plan.rest_end_time : '保存プランなし',
    };
  });
  if (fleet && mode === 'offline') {
    const elapsed = Math.min(tick, 55);
    rows.push(
      { id: 'sample-03', name: 'ドライバー 03', plate: '名古屋 100 か 28-06',
        status: elapsed === 55 ? '運行完了' : '走行中', location: elapsed === 55 ? '静岡IC' : '新東名高速',
        duration: 72 + elapsed + ' 分', eta: '11:15', progress: 45 + elapsed,
        detail: 'サンプル便　名古屋 → 静岡IC　残り ' + (55 - elapsed) + ' km' },
      { id: 'sample-04', name: 'ドライバー 04', plate: '岐阜 100 さ 31-52',
        status: '休憩推奨', location: '浜松方面', duration: '215 分', eta: '13:40', progress: 68,
        detail: 'サンプル便　東京 → 岐阜羽島IC　次の休憩候補　浜松SA' },
    );
  }
  const active = rows.find(row => row.id === selected);
  const driver = fleet?.drivers.find(item => item.id === selected);
  const compact = width < 760;

  return (
    <Screen width={maxWidth.fleet}>
      <TopNavBar backLabel={live ? '運行一覧' : 'ホーム'}
        onBack={() => router.canGoBack() ? router.back() : router.replace(live ? '/fleet' : '/')}
        right={<><DemoBanner /><ModeBadge mode={mode} /></>} />
      <View style={[styles.tablet, compact && { borderWidth: 5, borderRadius: 22 }]}>
        <View style={styles.mast}>
          <Text style={styles.brand}>RestPilot　 /　{fleet?.company.name ?? '運行管理'}</Text>
          <Text style={styles.signal}>{live ? '●  LIVE　デモ' : '運行管理'}　 ▰</Text>
        </View>
        <View style={[styles.toolbar, compact && { padding: 12 }]}>
          <View>
            <Text style={styles.title}>{live ? 'ライブ運行' : '本日の運行'}</Text>
            <Text style={styles.meta}>全 {rows.length} 台　・　休憩中 {rows.filter(r => r.status === '休憩中').length} 台　・　休憩推奨 {rows.filter(r => r.status === '休憩推奨').length} 台</Text>
          </View>
          <View style={styles.actions}>
            {!live && <Btn label="ライブ運行デモ" icon="navigation" compact onPress={() => router.push('/simulation')} />}
            <Btn label={loading ? '更新中…' : '更新'} variant="secondary" icon="refresh-cw" compact
              disabled={loading} onPress={() => { setLoading(true); void load(); }} />
          </View>
        </View>
        {error && <Hint tone="danger">{error}</Hint>}
        {!compact && <View style={styles.columns}>
          {['乗務員 / 車両', '運行状況', '現在地', '連続運転', '到着予定'].map((label, i) =>
            <Text key={label} style={[styles.meta, { flex: weights[i] }]}>{label}</Text>)}
        </View>}
        {rows.map(row => {
          const open = selected === row.id;
          const warn = row.status === '休憩推奨';
          const rest = row.status.includes('休憩中');
          return (
            <Pressable key={row.id} accessibilityRole="button" accessibilityState={{ expanded: open }}
              onPress={() => select(open ? '' : row.id)}
              style={[styles.row, compact && { paddingHorizontal: 12 }, open && { backgroundColor: '#e8f6f1' }]}>
              <View style={styles.line}>
                <View style={{ flex: weights[0] }}>
                  <Text style={styles.name}>{row.name}</Text>
                  <Text style={styles.meta}>{row.plate}</Text>
                </View>
                <View style={{ flex: weights[1], alignItems: 'flex-start' }}>
                  <Badge label={row.status} tone={warn ? 'warn' : rest ? 'info' : 'accent'} dot />
                </View>
                {!compact && <>
                  <Text style={[styles.cell, { flex: weights[2] }]}>{row.location}</Text>
                  <Text style={[styles.cell, { flex: weights[3], color: warn ? colors.warn : colors.ink }]}>{row.duration}</Text>
                  <Text style={[styles.name, { flex: weights[4] }]}>{row.eta}</Text>
                </>}
                <Text style={styles.meta}>{open ? '−' : '＋'}</Text>
              </View>
              {compact && <Text style={styles.meta}>{row.location}　連続 {row.duration}　到着 {row.eta}</Text>}
              {row.progress !== undefined && <View style={styles.track}>
                <View style={{ backgroundColor: warn ? '#cf791e' : '#108567', height: 3, width: `${row.progress}%` }} />
              </View>}
              {open && <Text style={styles.detail}>{row.detail}</Text>}
            </Pressable>
          );
        })}
        <Text style={styles.note}>行をタップして詳細を表示　・　合成データ{mode === 'offline' ? '（03・04 はサンプル便）' : ''}</Text>
        <View style={styles.homeBar} />
      </View>
      {active && driver && <View style={{ marginTop: 14 }}>
        <DriverCard driver={driver} linked={driver.id === 'demo-01' ? trip : null} />
      </View>}
      <Text style={styles.footnote}>睡眠・体調データはドライバー端末内にのみ保存されます。運行状況はデモ用です。</Text>
    </Screen>
  );
}

const weights = [1.65, 1.55, 1.35, 1, 0.85];
const styles = StyleSheet.create({
  tablet: { borderWidth: 13, borderColor: '#17212b', borderRadius: 34, backgroundColor: '#fff', overflow: 'hidden' },
  mast: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, backgroundColor: '#103e36' },
  brand: { color: '#fff', fontWeight: '700', fontSize: 14 },
  signal: { color: '#a9f3d6', fontSize: 12, fontWeight: '700' },
  toolbar: { padding: 22, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  title: { color: colors.ink, fontSize: 24, fontWeight: '800', marginBottom: 5 },
  meta: { color: colors.faint, fontSize: 12, lineHeight: 19 },
  columns: { backgroundColor: '#f0f5f4', flexDirection: 'row', paddingVertical: 10, paddingLeft: 22, paddingRight: 34 },
  row: { paddingVertical: 16, paddingHorizontal: 22, borderBottomWidth: 1, borderColor: colors.line, gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center' },
  name: { color: colors.ink, fontSize: 15, fontWeight: '700', ...tabularNums },
  cell: { color: colors.sub, fontSize: 14, ...tabularNums },
  track: { height: 3, backgroundColor: '#e6eeeb', borderRadius: 3, overflow: 'hidden' },
  detail: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  note: { color: colors.faint, fontSize: 12, padding: 16 },
  homeBar: { backgroundColor: '#18232c', width: 128, height: 4, borderRadius: 4, alignSelf: 'center', marginBottom: 8 },
  driverCard: { flexGrow: 1, minWidth: 0, padding: 20 },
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
