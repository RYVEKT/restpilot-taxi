import { StyleSheet, Text, View } from 'react-native';
import { Badge, Card, Eyebrow, Hint } from '@/components/ui';
import { feedbackLabel, formatTimestamp } from '@/lib/format';
import { colors, fontSize, monoFont, radius } from '@/lib/theme';
import type { VehicleInfo } from '@/lib/types';

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.spec}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

function stateLabel(vehicle: VehicleInfo): string {
  const { telemetry } = vehicle;
  if (telemetry.ignition_on) return '走行・アイドリング中';
  if (telemetry.parking_brake) return '停車中（PブレーキON）';
  return '停車中';
}

export function VehicleCard({
  vehicle,
  error,
}: {
  vehicle: VehicleInfo | null;
  error?: string | null;
}) {
  if (!vehicle) {
    return (
      <Card>
        <Eyebrow>きょうの車両（車台）</Eyebrow>
        <Text style={styles.loading}>{error ? '車両情報を取得できませんでした。' : '車両情報を読み込み中…'}</Text>
        {error ? <Hint tone="danger">{error}</Hint> : null}
      </Card>
    );
  }

  const { telemetry } = vehicle;
  const parked = !telemetry.ignition_on && telemetry.parking_brake;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.glyph}>
          <Text style={styles.glyphText}>車</Text>
        </View>
        <View style={styles.headerText}>
          <Eyebrow>きょうの車両（車台）</Eyebrow>
          <Text style={styles.type}>{vehicle.vehicle_type}</Text>
          <Text style={styles.plate}>{vehicle.plate_number}</Text>
        </View>
        <Badge label="車台連携済み" tone="accent" />
      </View>

      <Text style={styles.chassis}>
        車台番号 <Text style={styles.mono}>{vehicle.chassis_number}</Text>
        {'  '}・ {vehicle.telematics_source}
      </Text>

      <View style={styles.specRow}>
        <Spec label="全長" value={`${vehicle.length_m.toFixed(1)} m`} />
        <Spec label="全高" value={`${vehicle.height_m.toFixed(1)} m`} />
        <Spec label="最大積載" value={`${vehicle.max_payload_kg.toLocaleString()} kg`} />
        <Spec label="冷凍機" value={vehicle.has_reefer ? 'あり' : 'なし'} />
      </View>

      <View style={styles.sensorBox}>
        <View style={styles.sensorHead}>
          <View style={styles.sensorTitleRow}>
            <View style={[styles.sensorDot, parked && styles.sensorDotOn]} />
            <Text style={styles.sensorTitle}>車両センサー（モック）</Text>
          </View>
          <Text style={styles.sensorTime}>{formatTimestamp(telemetry.captured_at)} 時点</Text>
        </View>

        <View style={styles.sensorRow}>
          <Text style={styles.sensorLabel}>位置</Text>
          <Text style={styles.sensorValue}>{telemetry.location_label}</Text>
        </View>
        <View style={styles.sensorRow}>
          <Text style={styles.sensorLabel}>車両状態</Text>
          <Text style={styles.sensorValue}>{stateLabel(vehicle)}</Text>
        </View>
        <View style={styles.sensorRow}>
          <Text style={styles.sensorLabel}>駐車場観測</Text>
          <Text style={styles.sensorValue}>
            {telemetry.parking_observation
              ? feedbackLabel(telemetry.parking_observation)
              : '未観測'}
            {telemetry.parked_since ? ` ・ ${telemetry.parked_since} から停車` : ''}
          </Text>
        </View>
      </View>

      <Text style={styles.note}>
        車両センサーは運行管理用です。睡眠・体調などの個人データは含まれず、端末の外には送信しません。
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 0 },
  loading: { fontSize: fontSize.body, color: colors.sub, marginTop: 8, lineHeight: 22 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  glyph: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphText: { fontSize: 17, fontWeight: '800', color: colors.accent },
  headerText: { flex: 1, gap: 2 },
  type: { fontSize: fontSize.h3, fontWeight: '800', color: colors.ink, marginTop: 2 },
  plate: {
    fontSize: fontSize.body,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 3,
    letterSpacing: 0.4,
  },
  chassis: { fontSize: fontSize.caption, color: colors.faint, marginTop: 12, lineHeight: 18 },
  mono: { fontFamily: monoFont, letterSpacing: 0.2 },
  specRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  spec: { minWidth: 74, flexGrow: 1 },
  specLabel: { fontSize: 10.5, fontWeight: '700', color: colors.faint, letterSpacing: 0.4 },
  specValue: { fontSize: fontSize.small, fontWeight: '700', color: colors.ink, marginTop: 3 },
  sensorBox: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 13,
    marginTop: 16,
  },
  sensorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  sensorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 },
  sensorDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lineStrong },
  sensorDotOn: { backgroundColor: colors.accent },
  sensorTitle: { fontSize: fontSize.caption, fontWeight: '700', color: colors.ink },
  sensorTime: { fontSize: 10.5, color: colors.faint },
  sensorRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 3, gap: 10 },
  sensorLabel: { width: 76, fontSize: fontSize.caption, color: colors.faint },
  sensorValue: { flex: 1, fontSize: fontSize.small, color: colors.ink, lineHeight: 19 },
  note: { fontSize: 10.5, color: colors.faint, lineHeight: 16, marginTop: 12 },
});
