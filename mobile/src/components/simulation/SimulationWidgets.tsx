import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icons';
import { Badge, Card, Divider, Eyebrow, InsetGroup, InsetRow } from '@/components/ui';
import { formatClock } from '@/lib/planner';
import {
  SIM_START_MINUTE,
  SIM_TEMP_TARGET,
  type SimulationSnapshot,
  type SimulationTimeline,
  type SimulationTone,
} from '@/lib/simulation';
import { colors, fontSize, monoFont, radius, tabularNums } from '@/lib/theme';

export type AlertTone = 'accent' | 'warn' | 'danger';

const eventDotColor: Record<SimulationTone, string> = {
  info: colors.faint,
  ok: colors.accent,
  warn: colors.warn,
  danger: colors.danger,
};

export function clampPercent(value: number, max = 100): `${number}%` {
  const clamped = Math.min(max, Math.max(0, value));
  return `${clamped}%`;
}

export function phaseLabel(snapshot: SimulationSnapshot): string {
  if (snapshot.phase === 'arrived') return '到着';
  if (snapshot.phase === 'resting') return '休憩中';
  return '走行中';
}

export function alertFor(snapshot: SimulationSnapshot, timeline: SimulationTimeline): {
  tone: AlertTone;
  tag: string;
  title: string;
  detail: string;
} {
  if (snapshot.co2Status === 'high') {
    return {
      tone: 'warn',
      tag: '換気',
      title: 'CO2濃度が高いです',
      detail: '窓を開けて換気しましょう。',
    };
  }
  if (snapshot.cargoTempStatus === 'high') {
    return {
      tone: 'warn',
      tag: '温度',
      title: '荷室の冷却が必要です',
      detail: `荷室温度が目標範囲（${SIM_TEMP_TARGET.min}〜${SIM_TEMP_TARGET.max}°C）を上回っています。冷凍機を強運転に切り替えました。`,
    };
  }
  if (snapshot.phase === 'resting') {
    return {
      tone: 'accent',
      tag: '休憩中',
      title: `${timeline.restStop}地点で休憩中です`,
      detail: snapshot.windowOpen
        ? '窓を開けて換気しています。CO2濃度は低下中です。'
        : 'PブレーキON・停車を検知しました。休憩実績を自動で記録します。',
    };
  }
  if (snapshot.phase === 'arrived') {
    return {
      tone: 'accent',
      tag: '到着',
      title: '岐阜羽島ICに到着しました',
      detail: '運行完了。休憩実績（車両センサー・モック）を記録しました。',
    };
  }
  if (snapshot.cargoTempStatus === 'optimal') {
    return {
      tone: 'accent',
      tag: '温度',
      title: '荷室はデモ設定範囲内です',
      detail: `荷室温度は目標範囲（${SIM_TEMP_TARGET.min}〜${SIM_TEMP_TARGET.max}°C）内です。`,
    };
  }
  return {
    tone: 'accent',
    tag: '走行中',
    title: '順調に走行中です',
    detail: '車両センサーと環境センサーの値を確認しています。',
  };
}

function SensorGauge({
  leftLabel,
  rightLabel,
  valuePct,
  targetBand,
  warnAtPct,
  tone,
}: {
  leftLabel: string;
  rightLabel: string;
  valuePct: number;
  targetBand?: { start: number; end: number };
  warnAtPct?: number;
  tone: 'accent' | 'warn';
}) {
  const markerColor = tone === 'warn' ? colors.warn : colors.accent;
  return (
    <View style={styles.gaugeBlock}>
      <View style={styles.gaugeTrack}>
        <View
          style={[
            styles.gaugeTrackFill,
            {
              width: clampPercent(valuePct),
              backgroundColor: tone === 'warn' ? colors.warnLine : colors.accentLine,
            },
          ]}
        />
        {targetBand ? (
          <View
            style={[
              styles.gaugeTargetBand,
              {
                left: clampPercent(targetBand.start),
                width: clampPercent(targetBand.end - targetBand.start),
              },
            ]}
          />
        ) : null}
        {warnAtPct !== undefined ? (
          <View style={[styles.gaugeWarnLine, { left: clampPercent(warnAtPct) }]} />
        ) : null}
        <View
          style={[
            styles.gaugeMarker,
            { left: clampPercent(valuePct), backgroundColor: markerColor },
          ]}
        />
      </View>
      <View style={styles.gaugeLabels}>
        <Text style={styles.gaugeScaleText}>{leftLabel}</Text>
        <Text style={styles.gaugeScaleText}>{rightLabel}</Text>
      </View>
    </View>
  );
}

export function TempSensorCard({
  snapshot,
  stacked,
}: {
  snapshot: SimulationSnapshot;
  stacked: boolean;
}) {
  const high = snapshot.cargoTempStatus === 'high';
  const temperaturePct = (snapshot.cargoTempC / 10) * 100;
  return (
    <Card style={[styles.sensorCard, stacked && styles.sensorCardStacked]}>
      <View style={styles.sensorCardHead}>
        <View style={styles.sensorTitleRow}>
          <Icon
            name="thermometer"
            size={15}
            color={high ? colors.warn : colors.accent}
            strokeWidth={2.2}
          />
          <Eyebrow>荷室温度（冷蔵貨物用）</Eyebrow>
        </View>
        <Badge
          label={high ? '要調整' : '最適'}
          tone={high ? 'warn' : 'accent'}
          icon={high ? 'alert-triangle' : 'check'}
        />
      </View>
      <View style={styles.metricRow}>
        <Text style={[styles.metricValue, high && { color: colors.warn }]}>
          {snapshot.cargoTempC.toFixed(1)}
        </Text>
        <Text style={styles.metricUnit}>°C</Text>
      </View>
      <Text style={[styles.sensorStatus, high && { color: colors.warn }]}>
        {high ? '荷室の冷却が必要です' : '荷室はデモ設定範囲内です'}
      </Text>
      <Text style={styles.sensorMeta}>
        貨物用の仮設定 {SIM_TEMP_TARGET.min}〜{SIM_TEMP_TARGET.max}°C ・ 冷凍機 {snapshot.reeferLevel}運転。運転席の適温ではありません
      </Text>
      <SensorGauge
        leftLabel="0°C"
        rightLabel="10°C"
        valuePct={temperaturePct}
        targetBand={{ start: 20, end: 60 }}
        tone={high ? 'warn' : 'accent'}
      />
    </Card>
  );
}

export function Co2SensorCard({
  snapshot,
  stacked,
}: {
  snapshot: SimulationSnapshot;
  stacked: boolean;
}) {
  const high = snapshot.co2Status === 'high';
  const ventilating = snapshot.co2Status === 'ventilating';
  const statusTitle = high
    ? 'CO2濃度が高いです'
    : ventilating
      ? '窓を開けて換気中です'
      : '車内の空気は快適です';
  const statusDetail = high
    ? '窓を開けて換気しましょう'
    : `窓は${snapshot.windowOpen ? '開いています' : '閉じています'}`;
  const ppmPct = (snapshot.co2Ppm / 1500) * 100;
  return (
    <Card style={[styles.sensorCard, stacked && styles.sensorCardStacked]}>
      <View style={styles.sensorCardHead}>
        <View style={styles.sensorTitleRow}>
          <Icon
            name="wind"
            size={15}
            color={high ? colors.warn : colors.info}
            strokeWidth={2.2}
          />
          <Eyebrow>車内 CO2</Eyebrow>
        </View>
        <Badge
          label={high ? '要換気' : ventilating ? '換気中' : '快適'}
          tone={high ? 'warn' : ventilating ? 'info' : 'neutral'}
        />
      </View>
      <View style={styles.metricRow}>
        <Text style={[styles.metricValue, high && { color: colors.warn }]}>
          {Math.round(snapshot.co2Ppm).toLocaleString('ja-JP')}
        </Text>
        <Text style={styles.metricUnit}>ppm</Text>
      </View>
      <Text style={[styles.sensorStatus, high && { color: colors.warn }]}>{statusTitle}</Text>
      <Text style={[styles.sensorMeta, high && { color: colors.warn, fontWeight: '700' }]}>
        {statusDetail}
      </Text>
      <Text style={styles.sensorMeta}>目安 1,000 ppm 以下</Text>
      <SensorGauge
        leftLabel="0"
        rightLabel="1,500 ppm"
        valuePct={ppmPct}
        warnAtPct={(1000 / 1500) * 100}
        tone={high ? 'warn' : 'accent'}
      />
    </Card>
  );
}

function Vital({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.vital, highlight && styles.vitalHighlight]}>
      <Text style={styles.vitalLabel}>{label}</Text>
      <Text style={[styles.vitalValue, highlight && { color: colors.accentOnSoft }]}>{value}</Text>
    </View>
  );
}

export function SimVehicleCard({ snapshot }: { snapshot: SimulationSnapshot }) {
  const badgeTone = snapshot.phase === 'resting' ? 'warn' : 'accent';
  return (
    <Card style={styles.vehicleCard}>
      <View style={styles.vehicleHead}>
        <View style={styles.vehicleGlyph}>
          <Icon name="truck" size={20} color={colors.accent} strokeWidth={2.1} />
        </View>
        <View style={styles.vehicleHeadText}>
          <Eyebrow>車両・センサー（合成）</Eyebrow>
          <Text style={styles.vehicleTitle}>中型冷凍トラック 02</Text>
          <Text style={styles.vehicleSub}>静岡 200 い 56-78 ・ 車台 RP2-DEMO-0002</Text>
        </View>
        <Badge label={phaseLabel(snapshot)} tone={badgeTone} dot />
      </View>
      <View style={styles.vitalsRow}>
        <Vital label="速度" value={`${snapshot.speedKmh} km/h`} />
        <Vital label="点火" value={snapshot.ignitionOn ? 'ON' : 'OFF'} />
        <Vital
          label="Pブレーキ"
          value={snapshot.parkingBrake ? 'ON' : 'OFF'}
          highlight={snapshot.parkingBrake}
        />
        <Vital label="冷凍機" value={snapshot.reeferLevel} />
        <Vital
          label="窓"
          value={snapshot.windowOpen ? '開（換気）' : '閉'}
          highlight={snapshot.windowOpen}
        />
      </View>
    </Card>
  );
}

export function EventLog({
  snapshot,
  timeline,
  onJump,
}: {
  snapshot: SimulationSnapshot;
  timeline: SimulationTimeline;
  onJump: (minute: number) => void;
}) {
  return (
    <Card style={styles.eventsCard}>
      <View style={styles.cardHeadRow}>
        <View>
          <Eyebrow>イベントログ</Eyebrow>
          <Text style={styles.cardTitle}>一連の流れ</Text>
        </View>
        <Text style={styles.smallHint}>行を押すとその時点で一時停止</Text>
      </View>
      <View style={styles.eventList}>
        {timeline.events.map((event, index) => {
          const active = index === snapshot.currentEventIndex;
          const past = index < snapshot.currentEventIndex;
          return (
            <Pressable
              key={`${event.atMinute}-${event.title}`}
              onPress={() => onJump(event.atMinute)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.eventRow,
                active && styles.eventRowActive,
                pressed && { opacity: 0.78 },
              ]}
            >
              <Text style={[styles.eventTime, active && { color: colors.accent }]}>
                {formatClock(SIM_START_MINUTE + event.atMinute)}
              </Text>
              <View
                style={[
                  styles.eventDot,
                  { backgroundColor: eventDotColor[event.tone] },
                  !active && past && { opacity: 0.6 },
                  !active && !past && { opacity: 0.35 },
                ]}
              />
              <View style={styles.eventBody}>
                <Text
                  style={[
                    styles.eventTitle,
                    active && { color: colors.ink, fontWeight: '800' },
                    past && !active && { color: colors.sub },
                    !active && !past && { color: colors.faint },
                  ]}
                >
                  {event.title}
                </Text>
                {active ? <Text style={styles.eventDetail}>{event.detail}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

export function SummaryCard({
  snapshot,
  timeline,
}: {
  snapshot: SimulationSnapshot;
  timeline: SimulationTimeline;
}) {
  const restDetected = snapshot.simMinute >= timeline.restStartMinute;
  const restComplete = snapshot.simMinute >= timeline.restEndMinute;
  return (
    <Card style={styles.summaryCard}>
      <View style={styles.cardHeadRow}>
        <View>
          <Eyebrow>計画と実績</Eyebrow>
          <Text style={styles.cardTitle}>運行サマリー</Text>
        </View>
        <Badge
          label={snapshot.phase === 'arrived' ? '完了' : '進行中'}
          tone={snapshot.phase === 'arrived' ? 'accent' : 'info'}
          dot
        />
      </View>

      <Text style={styles.summarySection}>計画</Text>
      <InsetGroup>
        <InsetRow label="出発" value={`${timeline.departureClock} 東京（デモ出発地）`} />
        <InsetRow
          label="休憩地点"
          value={`${timeline.restStop}地点（デモ）・${timeline.restMinutes}分`}
        />
        <InsetRow label="休憩時間" value={`${timeline.restStartClock} 〜 ${timeline.restEndClock}`} />
        <InsetRow
          label="渋滞遅れ"
          value={
            timeline.trafficDelayMinutes > 0
              ? `+${timeline.trafficDelayMinutes}分（合成条件）`
              : 'なし（合成条件）'
          }
        />
        <InsetRow label="到着予定" value={`${timeline.arrivalClock} 岐阜羽島IC（デモ目的地）`} last />
      </InsetGroup>

      <Text style={[styles.summarySection, { marginTop: 18 }]}>車両センサー（モック）</Text>
      <InsetGroup>
        <InsetRow
          label="停車検知"
          value={restDetected ? `${timeline.restStop}地点・PブレーキON` : '未検知'}
          tone={restDetected ? 'accent' : 'muted'}
        />
        <InsetRow
          label="休憩検知"
          value={
            restComplete
              ? `${timeline.restStartClock}〜${timeline.restEndClock}（${timeline.restMinutes}分）`
              : restDetected
                ? '検知中…'
                : '未検知'
          }
          tone={restComplete ? 'accent' : 'muted'}
        />
        <InsetRow
          label="記録方法"
          value={restComplete ? '車両センサー（vehicle_sensor）' : '未記録'}
          tone={restComplete ? 'accent' : 'muted'}
        />
        <InsetRow label="環境センサー" value="荷室温度・車内CO2（合成値）" tone="muted" last />
      </InsetGroup>

      <Divider />

      <View style={styles.privacyRow}>
        <Icon name="shield-check" size={14} color={colors.faint} strokeWidth={2} />
        <Text style={styles.privacyNote}>
          睡眠・体調データは端末内のみで扱い、このダッシュボードには表示・送信しません。表示はすべて合成データです。
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: fontSize.h3,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 3,
    letterSpacing: -0.2,
  },
  vehicleCard: { padding: 18 },
  vehicleHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  vehicleGlyph: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleHeadText: { flex: 1, gap: 2 },
  vehicleTitle: { fontSize: fontSize.body, fontWeight: '800', color: colors.ink },
  vehicleSub: { fontSize: 12, color: colors.faint, lineHeight: 17 },
  vitalsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  vital: {
    flexGrow: 1,
    flexBasis: 74,
    backgroundColor: colors.surfaceLow,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 8,
    paddingHorizontal: 9,
    gap: 2,
  },
  vitalHighlight: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentLine,
  },
  vitalLabel: { fontSize: 11.5, fontWeight: '700', color: colors.faint },
  vitalValue: { fontSize: 13, fontWeight: '800', color: colors.ink, ...tabularNums },

  sensorCard: { flex: 1, padding: 16, gap: 4 },
  sensorCardStacked: { width: '100%' },
  sensorCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sensorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metricRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 },
  metricValue: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: monoFont,
    letterSpacing: -0.8,
    ...tabularNums,
  },
  metricUnit: { fontSize: 13, fontWeight: '700', color: colors.sub },
  sensorStatus: {
    fontSize: fontSize.small,
    fontWeight: '800',
    color: colors.accent,
    lineHeight: 20,
  },
  sensorMeta: { fontSize: 12, color: colors.faint, lineHeight: 17, marginTop: 1 },
  gaugeBlock: { marginTop: 14 },
  gaugeTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
  },
  gaugeTrackFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 6,
    opacity: 0.6,
  },
  gaugeTargetBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: colors.accentSoft,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: colors.accentLine,
  },
  gaugeWarnLine: {
    position: 'absolute',
    top: -3,
    bottom: -3,
    width: 2,
    backgroundColor: colors.warn,
  },
  gaugeMarker: {
    position: 'absolute',
    top: -3,
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: colors.surface,
  },
  gaugeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  gaugeScaleText: { fontSize: 11, color: colors.faint, fontFamily: monoFont, ...tabularNums },

  eventsCard: { flex: 1.08, padding: 20 },
  summaryCard: { flex: 0.92, padding: 20 },
  cardHeadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  smallHint: { fontSize: 12, color: colors.faint, marginTop: 4 },
  eventList: { gap: 4 },
  eventRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  eventRowActive: { backgroundColor: colors.accentSoft },
  eventTime: {
    width: 46,
    fontSize: 12,
    fontWeight: '700',
    color: colors.faint,
    fontFamily: monoFont,
    marginTop: 2,
    ...tabularNums,
  },
  eventDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  eventBody: { flex: 1, gap: 3 },
  eventTitle: { fontSize: fontSize.small, color: colors.ink, lineHeight: 20, fontWeight: '600' },
  eventDetail: { fontSize: fontSize.caption, color: colors.sub, lineHeight: 19 },

  summarySection: {
    fontSize: fontSize.caption,
    fontWeight: '800',
    color: colors.accent,
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  privacyNote: { flex: 1, fontSize: fontSize.caption, color: colors.faint, lineHeight: 19 },
});
