import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SimulationMap } from '@/components/SimulationMap';
import {
  Badge,
  Card,
  DemoBanner,
  Divider,
  Eyebrow,
  ModeBadge,
  Screen,
} from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { formatClock } from '@/lib/planner';
import {
  SIM_DURATION_MS,
  SIM_EVENTS,
  SIM_PHASES,
  SIM_REST_END_MINUTE,
  SIM_REST_START_MINUTE,
  SIM_START_MINUTE,
  SIM_TEMP_TARGET,
  SIM_TOTAL_MINUTES,
  getSimulationSnapshot,
  simProgressFromMinute,
  type SimulationSnapshot,
  type SimulationTone,
} from '@/lib/simulation';
import { colors, fontSize, maxWidth, monoFont, radius, space } from '@/lib/theme';

type AlertTone = 'accent' | 'warn' | 'danger';

const alertPalette: Record<AlertTone, { bg: string; border: string; fg: string }> = {
  accent: { bg: colors.accentSoft, border: colors.accentLine, fg: colors.accent },
  warn: { bg: colors.warnSoft, border: colors.warnLine, fg: colors.warn },
  danger: { bg: colors.dangerSoft, border: colors.dangerLine, fg: colors.danger },
};

const eventDotColor: Record<SimulationTone, string> = {
  info: colors.faint,
  ok: colors.accent,
  warn: colors.warn,
  danger: colors.danger,
};

function percent(value: number, max = 100): `${number}%` {
  const clamped = Math.min(max, Math.max(0, value));
  return `${clamped}%`;
}

function phaseLabel(snapshot: SimulationSnapshot): string {
  if (snapshot.phase === 'arrived') return '到着';
  if (snapshot.phase === 'resting') return '休憩中';
  if (snapshot.phase === 'driving_to_rest') return '走行中';
  return '走行中';
}

function alertFor(snapshot: SimulationSnapshot): {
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
      title: '温度を下げましょう',
      detail: `荷室温度が目標範囲（${SIM_TEMP_TARGET.min}〜${SIM_TEMP_TARGET.max}°C）を上回っています。冷凍機を強運転に切り替えました。`,
    };
  }
  if (snapshot.phase === 'resting') {
    return {
      tone: 'accent',
      tag: '休憩中',
      title: 'A地点で休憩中です',
      detail: snapshot.windowOpen
        ? '窓を開けて換気しています。CO2濃度は低下中です。'
        : 'PブレーキON・停車を検知しました。休憩実績を自動で記録します。',
    };
  }
  if (snapshot.phase === 'arrived') {
    return {
      tone: 'accent',
      tag: '到着',
      title: '静岡に到着しました',
      detail: '運行完了。休憩実績（車両センサー・モック）を記録しました。',
    };
  }
  if (snapshot.cargoTempStatus === 'optimal') {
    return {
      tone: 'accent',
      tag: '温度',
      title: '今の温度は最適です',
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
            { width: percent(valuePct), backgroundColor: tone === 'warn' ? colors.warnLine : colors.accentLine },
          ]}
        />
        {targetBand ? (
          <View
            style={[
              styles.gaugeTargetBand,
              {
                left: percent(targetBand.start),
                width: percent(targetBand.end - targetBand.start),
              },
            ]}
          />
        ) : null}
        {warnAtPct !== undefined ? (
          <View style={[styles.gaugeWarnLine, { left: percent(warnAtPct) }]} />
        ) : null}
        <View style={[styles.gaugeMarker, { left: percent(valuePct), backgroundColor: markerColor }]} />
      </View>
      <View style={styles.gaugeLabels}>
        <Text style={styles.gaugeScaleText}>{leftLabel}</Text>
        <Text style={styles.gaugeScaleText}>{rightLabel}</Text>
      </View>
    </View>
  );
}

function TempSensorCard({ snapshot, stacked }: { snapshot: SimulationSnapshot; stacked: boolean }) {
  const high = snapshot.cargoTempStatus === 'high';
  const temperaturePct = (snapshot.cargoTempC / 10) * 100;
  return (
    <Card style={[styles.sensorCard, stacked && styles.sensorCardStacked]}>
      <View style={styles.sensorCardHead}>
        <Eyebrow>荷室温度</Eyebrow>
        <Badge label={high ? '要調整' : '最適'} tone={high ? 'warn' : 'accent'} />
      </View>
      <View style={styles.metricRow}>
        <Text style={[styles.metricValue, high && { color: colors.warn }]}>
          {snapshot.cargoTempC.toFixed(1)}
        </Text>
        <Text style={styles.metricUnit}>°C</Text>
      </View>
      <Text style={[styles.sensorStatus, high && { color: colors.warn }]}>
        {high ? '温度を下げましょう' : '今の温度は最適です'}
      </Text>
      <Text style={styles.sensorMeta}>
        目標 {SIM_TEMP_TARGET.min}〜{SIM_TEMP_TARGET.max}°C ・ 冷凍機 {snapshot.reeferLevel}運転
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

function Co2SensorCard({ snapshot, stacked }: { snapshot: SimulationSnapshot; stacked: boolean }) {
  const high = snapshot.co2Status === 'high';
  const ventilating = snapshot.co2Status === 'ventilating';
  const statusTitle = high
    ? 'CO2濃度が高いです'
    : ventilating
      ? '窓を開けて換気中です'
      : '車内の空気は快適です';
  const statusDetail = high ? '窓を開けて換気しましょう' : `窓は${snapshot.windowOpen ? '開いています' : '閉じています'}`;
  const ppmPct = (snapshot.co2Ppm / 1500) * 100;
  return (
    <Card style={[styles.sensorCard, stacked && styles.sensorCardStacked]}>
      <View style={styles.sensorCardHead}>
        <Eyebrow>車内 CO2</Eyebrow>
        <Badge
          label={high ? '要換気' : ventilating ? '換気中' : '快適'}
          tone={high ? 'warn' : ventilating ? 'accent' : 'neutral'}
        />
      </View>
      <View style={styles.metricRow}>
        <Text style={[styles.metricValue, high && { color: colors.warn }]}>
          {Math.round(snapshot.co2Ppm).toLocaleString('ja-JP')}
        </Text>
        <Text style={styles.metricUnit}>ppm</Text>
      </View>
      <Text style={[styles.sensorStatus, high && { color: colors.warn }]}>{statusTitle}</Text>
      <Text style={[styles.sensorMeta, high && { color: colors.warn }]}>{statusDetail}</Text>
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

function VehicleCard({ snapshot }: { snapshot: SimulationSnapshot }) {
  const badgeTone = snapshot.phase === 'resting' ? 'warn' : snapshot.phase === 'arrived' ? 'accent' : 'accent';
  return (
    <Card style={styles.vehicleCard}>
      <View style={styles.vehicleHead}>
        <View style={styles.vehicleGlyph}>
          <Text style={styles.vehicleGlyphText}>車</Text>
        </View>
        <View style={styles.vehicleHeadText}>
          <Eyebrow>車両・センサー（合成）</Eyebrow>
          <Text style={styles.vehicleTitle}>中型冷凍トラック 02</Text>
          <Text style={styles.vehicleSub}>静岡 200 い 56-78 ・ 車台 RP2-DEMO-0002</Text>
        </View>
        <Badge label={phaseLabel(snapshot)} tone={badgeTone} />
      </View>
      <View style={styles.vitalsRow}>
        <Vital label="速度" value={`${snapshot.speedKmh} km/h`} />
        <Vital label="点火" value={snapshot.ignitionOn ? 'ON' : 'OFF'} />
        <Vital label="Pブレーキ" value={snapshot.parkingBrake ? 'ON' : 'OFF'} highlight={snapshot.parkingBrake} />
        <Vital label="冷凍機" value={snapshot.reeferLevel} />
        <Vital label="窓" value={snapshot.windowOpen ? '開（換気）' : '閉'} highlight={snapshot.windowOpen} />
      </View>
    </Card>
  );
}

function Vital({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.vital}>
      <Text style={styles.vitalLabel}>{label}</Text>
      <Text style={[styles.vitalValue, highlight && { color: colors.accent }]}>{value}</Text>
    </View>
  );
}

function EventLog({
  snapshot,
  onJump,
}: {
  snapshot: SimulationSnapshot;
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
        {SIM_EVENTS.map((event, index) => {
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
                  !active && past && { opacity: 0.55 },
                  !active && !past && { opacity: 0.35 },
                ]}
              />
              <View style={styles.eventBody}>
                <Text
                  style={[
                    styles.eventTitle,
                    active && { color: colors.ink, fontWeight: '700' },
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

function SummaryCard({ snapshot }: { snapshot: SimulationSnapshot }) {
  const restDetected = snapshot.simMinute >= SIM_REST_START_MINUTE;
  const restComplete = snapshot.simMinute >= SIM_REST_END_MINUTE;
  return (
    <Card style={styles.summaryCard}>
      <View style={styles.cardHeadRow}>
        <View>
          <Eyebrow>計画と実績</Eyebrow>
          <Text style={styles.cardTitle}>運行サマリー</Text>
        </View>
        <Badge
          label={snapshot.phase === 'arrived' ? '完了' : '進行中'}
          tone={snapshot.phase === 'arrived' ? 'accent' : 'neutral'}
        />
      </View>

      <Text style={styles.summarySection}>計画</Text>
      <SummaryRow label="出発" value="07:00 東京（デモ出発地）" />
      <SummaryRow label="休憩地点" value="A地点（デモ）・60分" />
      <SummaryRow label="休憩時間" value="07:20〜08:20" />
      <SummaryRow label="到着予定" value="10:20 静岡（デモ目的地）" />

      <Divider />

      <Text style={styles.summarySection}>車両センサー（モック）</Text>
      <SummaryRow
        label="停車検知"
        value={restDetected ? 'A地点・PブレーキON' : '未検知'}
        tone={restDetected ? 'accent' : 'muted'}
      />
      <SummaryRow
        label="休憩検知"
        value={restComplete ? '07:20〜08:20（60分）' : restDetected ? '検知中…' : '未検知'}
        tone={restComplete ? 'accent' : 'muted'}
      />
      <SummaryRow
        label="記録方法"
        value={restComplete ? '車両センサー（vehicle_sensor）' : '未記録'}
        tone={restComplete ? 'accent' : 'muted'}
      />
      <SummaryRow label="環境センサー" value="荷室温度・車内CO2（合成値）" tone="muted" />

      <Divider />

      <Text style={styles.privacyNote}>
        睡眠・体調データは端末内のみで扱い、このダッシュボードには表示・送信しません。表示はすべて合成データです。
      </Text>
    </Card>
  );
}

function SummaryRow({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'accent' | 'muted';
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text
        style={[
          styles.summaryValue,
          tone === 'accent' && { color: colors.accent, fontWeight: '700' },
          tone === 'muted' && { color: colors.faint },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function ControlButton({
  label,
  onPress,
  active,
  primary,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.controlButton,
        primary && styles.controlButtonPrimary,
        active && styles.controlButtonActive,
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text
        style={[
          styles.controlButtonText,
          primary && styles.controlButtonTextPrimary,
          active && styles.controlButtonTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function SimulationScreen() {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const sensorStacked = width < 520;

  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const finished = elapsedMs >= SIM_DURATION_MS;

  useEffect(() => {
    void checkHealth();
  }, []);

  useEffect(() => {
    if (!playing || finished) return;
    const timer = setInterval(() => {
      setElapsedMs((prev) => Math.min(SIM_DURATION_MS, prev + 50 * speed));
    }, 50);
    return () => clearInterval(timer);
  }, [playing, finished, speed]);

  const snapshot = useMemo(
    () => getSimulationSnapshot(Math.min(1, elapsedMs / SIM_DURATION_MS)),
    [elapsedMs],
  );
  const alert = useMemo(() => alertFor(snapshot), [snapshot]);
  const palette = alertPalette[alert.tone];

  function jumpToMinute(minute: number, resume = true) {
    setElapsedMs(simProgressFromMinute(minute) * SIM_DURATION_MS);
    setPlaying(resume);
  }

  function handlePlayToggle() {
    if (finished) {
      setElapsedMs(0);
      setPlaying(true);
      return;
    }
    setPlaying((prev) => !prev);
  }

  function handleReset() {
    setElapsedMs(0);
    setSpeed(1);
    setPlaying(true);
  }

  const playLabel = finished ? 'もう一度再生' : playing ? '一時停止' : '再生';
  const elapsedClock = formatClock(SIM_START_MINUTE + snapshot.simMinute);
  const phaseStartClock = (minute: number) => formatClock(SIM_START_MINUTE + minute);
  const totalClock = formatClock(SIM_START_MINUTE + SIM_TOTAL_MINUTES);

  return (
    <Screen width={maxWidth.fleet}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.replace('/')}
          hitSlop={10}
          accessibilityRole="button"
          style={styles.backButton}
        >
          <Text style={styles.backText}>← ホーム</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Eyebrow>LIVE RUN DEMO</Eyebrow>
          <Text style={styles.pageTitle}>運行シミュレーション</Text>
        </View>
        <View style={styles.topRight}>
          <ModeBadge mode={mode} />
          <DemoBanner />
        </View>
      </View>

      <Card style={styles.heroCard}>
        <View style={[styles.heroRow, !wide && styles.heroRowNarrow]}>
          <View style={styles.heroLeft}>
            <Eyebrow>デモ時刻</Eyebrow>
            <View style={styles.clockRow}>
              <Text style={styles.clockText}>{elapsedClock}</Text>
              <Badge
                label={alert.tag}
                tone={alert.tone === 'danger' ? 'danger' : alert.tone === 'warn' ? 'warn' : 'accent'}
              />
            </View>
            <Text style={styles.locationText}>{snapshot.locationLabel}</Text>
            <Text style={styles.heroNote}>
              07:00 東京出発 → A地点で60分休憩 → 10:20 静岡到着（合成シナリオ）
            </Text>
          </View>

          <View style={[styles.controls, !wide && styles.controlsNarrow]}>
            <View style={[styles.controlRow, !wide && styles.controlRowNarrow]}>
              <ControlButton label={playLabel} onPress={handlePlayToggle} primary />
              <ControlButton label="最初から" onPress={handleReset} />
            </View>
            <View style={[styles.speedRow, !wide && styles.speedRowNarrow]}>
              <Text style={styles.speedLabel}>再生速度</Text>
              {([1, 2, 4] as const).map((value) => (
                <ControlButton
                  key={value}
                  label={`${value}x`}
                  onPress={() => setSpeed(value)}
                  active={speed === value}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: percent(snapshot.progress * 100) }]} />
        </View>
        <View style={styles.progressMeta}>
          <Text style={styles.progressMetaText}>07:00</Text>
          <Text style={styles.progressMetaText}>
            {Math.round(snapshot.progress * 100)}% ・ 1x で約60秒（{totalClock} 完了）
          </Text>
          <Text style={styles.progressMetaText}>{totalClock}</Text>
        </View>

        <View style={styles.phaseRow}>
          {SIM_PHASES.map((phase, index) => {
            const active = snapshot.phaseIndex === index;
            const done =
              snapshot.phaseIndex > index || (snapshot.phase === 'arrived' && index === SIM_PHASES.length - 1);
            return (
              <Pressable
                key={phase.id}
                onPress={() => jumpToMinute(phase.startMinute)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.phaseCard,
                  active && styles.phaseCardActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.phaseTop}>
                  <Text style={[styles.phaseIndex, active && { color: colors.accent }]}>
                    {String(index + 1).padStart(2, '0')}
                  </Text>
                  <View
                    style={[
                      styles.phaseDot,
                      (active || done) && { backgroundColor: colors.accent },
                    ]}
                  />
                </View>
                <Text style={[styles.phaseLabel, active && { color: colors.accent }]}>{phase.label}</Text>
                <Text style={styles.phaseCaption}>{phase.caption}</Text>
                <Text style={styles.phaseTime}>
                  {phaseStartClock(phase.startMinute)}〜{phaseStartClock(phase.endMinute)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <View style={[styles.mainGrid, !wide && styles.mainGridNarrow]}>
        <Card style={[styles.mapCard, wide && styles.mapCardWide]}>
          <View style={styles.mapHeader}>
            <View>
              <Eyebrow>ROUTE MAP</Eyebrow>
              <Text style={styles.cardTitle}>東京 → 静岡（合成ルート）</Text>
            </View>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>{snapshot.speedKmh > 0 ? 'DRIVING' : snapshot.phase === 'arrived' ? 'ARRIVED' : 'PARKED'}</Text>
            </View>
          </View>
          <View style={styles.mapViewport}>
            <SimulationMap snapshot={snapshot} />
            <View style={styles.mapFootnote}>
              <Text style={styles.mapFootnoteText}>合成データ ・ 地図は模式図です</Text>
            </View>
          </View>
          <View style={styles.mapFooter}>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>現在地</Text>
              <Text style={styles.mapStatValue}>{snapshot.locationLabel}</Text>
            </View>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>走行時間</Text>
              <Text style={styles.mapStatValue}>
                {Math.round(snapshot.travelMinute)} / 140 分
              </Text>
            </View>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>速度</Text>
              <Text style={styles.mapStatValue}>{snapshot.speedKmh} km/h</Text>
            </View>
          </View>
        </Card>

        <View style={[styles.rightCol, wide && styles.rightColWide]}>
          <VehicleCard snapshot={snapshot} />

          <View style={[styles.alertBanner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
            <View style={styles.alertTop}>
              <View style={[styles.alertIcon, { backgroundColor: palette.fg }]}>
                <Text style={styles.alertIconText}>{alert.tone === 'accent' ? '✓' : '!'}</Text>
              </View>
              <Text style={[styles.alertTitle, { color: palette.fg }]}>{alert.title}</Text>
            </View>
            <Text style={styles.alertDetail}>{alert.detail}</Text>
          </View>

          <View style={[styles.sensorRow, sensorStacked && styles.sensorRowStacked]}>
            <TempSensorCard snapshot={snapshot} stacked={sensorStacked} />
            <Co2SensorCard snapshot={snapshot} stacked={sensorStacked} />
          </View>
        </View>
      </View>

      <View style={[styles.bottomGrid, !wide && styles.bottomGridNarrow]}>
        <EventLog snapshot={snapshot} onJump={(minute) => jumpToMinute(minute, false)} />
        <SummaryCard snapshot={snapshot} />
      </View>

      <View style={styles.footerLinks}>
        <Pressable onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-02' } })} accessibilityRole="button">
          <Text style={styles.footerLink}>ドライバー画面（demo-02）を開く →</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/fleet')} accessibilityRole="button">
          <Text style={styles.footerLink}>配車ダッシュボードを開く →</Text>
        </Pressable>
      </View>

      <Text style={styles.disclaimer}>
        すべて合成データのデモです。実際の運行判断・運転の可否の判断には使えません。眠気や体調に不安があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
    marginBottom: space.lg,
  },
  backButton: {
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  backText: { fontSize: fontSize.caption, fontWeight: '700', color: colors.sub },
  topTitleWrap: { flex: 1, minWidth: 190 },
  pageTitle: { fontSize: fontSize.h2, fontWeight: '800', color: colors.ink, letterSpacing: -0.3, marginTop: 2 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },

  heroCard: { gap: 0, padding: 18 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 18 },
  heroRowNarrow: { flexDirection: 'column' },
  heroLeft: { flex: 1, minWidth: 220 },
  clockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 3, flexWrap: 'wrap' },
  clockText: { fontSize: 38, fontWeight: '800', color: colors.ink, fontFamily: monoFont, letterSpacing: -1 },
  locationText: { fontSize: fontSize.body, fontWeight: '700', color: colors.ink, marginTop: 3 },
  heroNote: { fontSize: fontSize.caption, color: colors.faint, marginTop: 5, lineHeight: 18 },
  controls: { gap: 8, alignItems: 'flex-end' },
  controlsNarrow: { alignItems: 'flex-start' },
  controlRow: { flexDirection: 'row', gap: 7, flexWrap: 'wrap', justifyContent: 'flex-end' },
  controlRowNarrow: { justifyContent: 'flex-start' },
  speedRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' },
  speedRowNarrow: { justifyContent: 'flex-start' },
  speedLabel: { fontSize: 11, color: colors.faint, fontWeight: '600', marginRight: 2 },
  controlButton: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  controlButtonPrimary: { backgroundColor: colors.accent, borderColor: colors.accent, paddingHorizontal: 18 },
  controlButtonActive: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  controlButtonText: { fontSize: fontSize.caption, fontWeight: '700', color: colors.ink },
  controlButtonTextPrimary: { color: colors.accentInk },
  controlButtonTextActive: { color: colors.accent },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceMuted,
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  progressMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  progressMetaText: { fontSize: 10.5, color: colors.faint, fontFamily: monoFont },
  phaseRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  phaseCard: {
    flexGrow: 1,
    flexBasis: 140,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
  phaseCardActive: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  phaseTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  phaseIndex: { fontSize: 10, fontWeight: '800', color: colors.faint, fontFamily: monoFont },
  phaseDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lineStrong },
  phaseLabel: { fontSize: 13, fontWeight: '700', color: colors.ink },
  phaseCaption: { fontSize: 10.5, color: colors.sub, lineHeight: 15 },
  phaseTime: { fontSize: 10, color: colors.faint, fontFamily: monoFont, marginTop: 2 },

  mainGrid: { flexDirection: 'row', gap: 14, marginTop: 14, alignItems: 'flex-start' },
  mainGridNarrow: { flexDirection: 'column' },
  mapCard: { padding: 18, width: '100%' },
  mapCardWide: { flex: 1.35, width: undefined },
  mapHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  cardTitle: { fontSize: fontSize.h3, fontWeight: '800', color: colors.ink, marginTop: 3, letterSpacing: -0.2 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.accentLine,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  liveText: { fontSize: 10, fontWeight: '800', color: colors.accent, letterSpacing: 0.7 },
  mapViewport: {
    width: '100%',
    aspectRatio: 800 / 460,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#F5F2E9',
    overflow: 'hidden',
  },
  mapFootnote: { position: 'absolute', left: 12, top: 10 },
  mapFootnoteText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.sub,
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  mapFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  mapStat: { flexGrow: 1, flexBasis: 110, gap: 2 },
  mapStatLabel: { fontSize: 10.5, fontWeight: '700', color: colors.faint, letterSpacing: 0.4 },
  mapStatValue: { fontSize: fontSize.small, fontWeight: '700', color: colors.ink, lineHeight: 19 },

  rightCol: { width: '100%', gap: 10 },
  rightColWide: { flex: 1, width: undefined },
  vehicleCard: { padding: 16 },
  vehicleHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  vehicleGlyph: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleGlyphText: { fontSize: 16, fontWeight: '800', color: colors.accent },
  vehicleHeadText: { flex: 1, gap: 2 },
  vehicleTitle: { fontSize: fontSize.body, fontWeight: '800', color: colors.ink },
  vehicleSub: { fontSize: 11, color: colors.faint, lineHeight: 16 },
  vitalsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  vital: {
    flexGrow: 1,
    flexBasis: 68,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 7,
    paddingHorizontal: 8,
    gap: 2,
  },
  vitalLabel: { fontSize: 10, fontWeight: '600', color: colors.faint },
  vitalValue: { fontSize: 12, fontWeight: '800', color: colors.ink },

  alertBanner: { borderWidth: 1, borderRadius: radius.lg, padding: 14, gap: 5 },
  alertTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alertIcon: {
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertIconText: { fontSize: 12, fontWeight: '800', color: colors.surface, marginTop: -1 },
  alertTitle: { flex: 1, fontSize: fontSize.bodyLg, fontWeight: '800', letterSpacing: -0.1 },
  alertDetail: { fontSize: fontSize.caption, color: colors.sub, lineHeight: 19, paddingLeft: 27 },

  sensorRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  sensorRowStacked: { flexDirection: 'column' },
  sensorCard: { flex: 1, padding: 14, gap: 3 },
  sensorCardStacked: { width: '100%' },
  sensorCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  metricRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 5 },
  metricValue: { fontSize: 29, fontWeight: '800', color: colors.ink, fontFamily: monoFont, letterSpacing: -0.8 },
  metricUnit: { fontSize: 12, fontWeight: '700', color: colors.sub },
  sensorStatus: { fontSize: 13, fontWeight: '800', color: colors.accent, lineHeight: 18 },
  sensorMeta: { fontSize: 10.5, color: colors.faint, lineHeight: 15, marginTop: 1 },
  gaugeBlock: { marginTop: 12 },
  gaugeTrack: {
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
  },
  gaugeTrackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, opacity: 0.55 },
  gaugeTargetBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: colors.accentSoft,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.accentLine,
  },
  gaugeWarnLine: { position: 'absolute', top: -2, bottom: -2, width: 1.5, backgroundColor: colors.warnLine },
  gaugeMarker: {
    position: 'absolute',
    top: -2,
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: colors.surface,
  },
  gaugeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  gaugeScaleText: { fontSize: 9.5, color: colors.faint, fontFamily: monoFont },

  bottomGrid: { flexDirection: 'row', gap: 14, marginTop: 14, alignItems: 'flex-start' },
  bottomGridNarrow: { flexDirection: 'column' },
  eventsCard: { flex: 1.08, padding: 18 },
  summaryCard: { flex: 0.92, padding: 18 },
  cardHeadRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  smallHint: { fontSize: 10.5, color: colors.faint, marginTop: 4 },
  eventList: { gap: 2 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 7,
    borderRadius: radius.sm,
  },
  eventRowActive: { backgroundColor: colors.accentSoft },
  eventTime: { width: 42, fontSize: 10.5, fontWeight: '700', color: colors.faint, fontFamily: monoFont, marginTop: 2 },
  eventDot: { width: 7, height: 7, borderRadius: 4, marginTop: 5 },
  eventBody: { flex: 1, gap: 2 },
  eventTitle: { fontSize: 12.5, color: colors.ink, lineHeight: 18, fontWeight: '600' },
  eventDetail: { fontSize: 11.5, color: colors.sub, lineHeight: 17 },

  summarySection: { fontSize: 11, fontWeight: '800', color: colors.accent, letterSpacing: 0.4, marginBottom: 5 },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  summaryLabel: { width: 78, fontSize: 11.5, color: colors.faint },
  summaryValue: { flex: 1, fontSize: 12.5, fontWeight: '600', color: colors.ink, lineHeight: 18 },
  privacyNote: { fontSize: 10.5, color: colors.faint, lineHeight: 16 },

  footerLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  footerLink: { fontSize: fontSize.caption, fontWeight: '700', color: colors.accent },
  disclaimer: { fontSize: 10.5, color: colors.faint, lineHeight: 16, marginTop: 12 },
});
