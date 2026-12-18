import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icons';
import { Badge, Card, Eyebrow, Hint, InsetGroup, InsetRow } from '@/components/ui';
import { feedbackLabel, formatTimestamp } from '@/lib/format';
import { colors, fontSize, monoFont, radius, tabularNums } from '@/lib/theme';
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
        <Text style={styles.loading}>
          {error ? '車両情報を取得できませんでした。' : '車両情報を読み込み中…'}
        </Text>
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
          <Icon name="truck" size={20} color={colors.accent} strokeWidth={2.1} />
        </View>
        <View style={styles.headerText}>
          <Eyebrow>きょうの車両（車台）</Eyebrow>
          <Text style={styles.type}>{vehicle.vehicle_type}</Text>
          <View style={styles.platePill}>
            <Text style={styles.plate}>{vehicle.plate_number}</Text>
          </View>
        </View>
        <Badge label="車台連携済み" tone="accent" icon="check" />
      </View>

      <Text style={styles.chassis}>
        車台番号 <Text style={styles.mono}>{vehicle.chassis_number}</Text>
        {'  '}・ {vehicle.telematics_source}
      </Text>

      <View style={styles.specGrid}>
        <Spec label="全長" value={`${vehicle.length_m.toFixed(1)} m`} />
        <Spec label="全高" value={`${vehicle.height_m.toFixed(1)} m`} />
        <Spec label="最大積載" value={`${vehicle.max_payload_kg.toLocaleString()} kg`} />
        <Spec label="冷凍機" value={vehicle.has_reefer ? 'あり' : 'なし'} />
      </View>

      <View style={styles.sensorHead}>
        <View style={styles.sensorTitleRow}>
          <Icon name="radio" size={14} color={parked ? colors.accent : colors.info} strokeWidth={2.2} />
          <Text style={styles.sensorTitle}>車両センサー（モック）</Text>
        </View>
        <Text style={styles.sensorTime}>{formatTimestamp(telemetry.captured_at)} 時点</Text>
      </View>

      <InsetGroup>
        <InsetRow label="位置" value={telemetry.location_label} />
        <InsetRow
          label="車両状態"
          value={stateLabel(vehicle)}
          tone={parked ? 'accent' : 'default'}
        />
        <InsetRow
          label="駐車場観測"
          value={
            telemetry.parking_observation
              ? feedbackLabel(telemetry.parking_observation)
              : '未観測'
          }
          sub={telemetry.parked_since ? `${telemetry.parked_since} から停車` : undefined}
          last
        />
      </InsetGroup>

      <View style={styles.noteRow}>
        <Icon name="shield-check" size={14} color={colors.faint} strokeWidth={2} />
        <Text style={styles.note}>
          車両センサーは運行管理用です。睡眠・体調などの個人データは含まれず、端末の外には送信しません。
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 0 },
  loading: { fontSize: fontSize.body, color: colors.sub, marginTop: 8, lineHeight: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  glyph: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, gap: 3 },
  type: { fontSize: fontSize.h3, fontWeight: '800', color: colors.ink, marginTop: 1 },
  platePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.xs,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 2,
  },
  plate: {
    fontSize: fontSize.small,
    fontWeight: '700',
    color: colors.ink,
    letterSpacing: 0.4,
    ...tabularNums,
  },
  chassis: {
    fontSize: fontSize.caption,
    color: colors.faint,
    marginTop: 12,
    lineHeight: 19,
  },
  mono: { fontFamily: monoFont, color: colors.sub, fontWeight: '600', letterSpacing: 0.2 },
  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  spec: {
    minWidth: 82,
    flexGrow: 1,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  specLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.faint,
    letterSpacing: 0.3,
  },
  specValue: {
    fontSize: fontSize.small + 1,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 3,
    ...tabularNums,
  },
  sensorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 18,
    marginBottom: 8,
  },
  sensorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  sensorTitle: { fontSize: fontSize.caption, fontWeight: '800', color: colors.ink },
  sensorTime: { fontSize: 12, color: colors.faint, ...tabularNums },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 14,
  },
  note: { flex: 1, fontSize: fontSize.caption, color: colors.faint, lineHeight: 19 },
});
