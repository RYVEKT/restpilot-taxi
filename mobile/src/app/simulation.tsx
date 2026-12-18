import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SimulationMap } from '@/components/SimulationMap';
import {
  Co2SensorCard,
  EventLog,
  SimVehicleCard,
  SummaryCard,
  TempSensorCard,
  alertFor,
  clampPercent,
} from '@/components/simulation/SimulationWidgets';
import {
  Badge,
  Btn,
  Callout,
  Card,
  DemoBanner,
  Eyebrow,
  ModeBadge,
  Screen,
  SegmentedControl,
  TopNavBar,
} from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { formatClock } from '@/lib/planner';
import {
  SIM_DURATION_MS,
  SIM_PHASES,
  SIM_START_MINUTE,
  SIM_TOTAL_MINUTES,
  getSimulationSnapshot,
  simProgressFromMinute,
} from '@/lib/simulation';
import { colors, fontSize, maxWidth, monoFont, radius, tabularNums } from '@/lib/theme';

export default function SimulationScreen() {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();
  const wide = width >= 920;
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
  const playIcon = finished ? 'rotate-ccw' : playing ? 'pause' : 'play';
  const elapsedClock = formatClock(SIM_START_MINUTE + snapshot.simMinute);
  const phaseStartClock = (minute: number) => formatClock(SIM_START_MINUTE + minute);
  const totalClock = formatClock(SIM_START_MINUTE + SIM_TOTAL_MINUTES);

  return (
    <Screen width={maxWidth.fleet}>
      <TopNavBar
        backLabel="ホーム"
        onBack={() => router.replace('/')}
        eyebrow="LIVE RUN DEMO"
        title="運行シミュレーション"
        right={
          <>
            <ModeBadge mode={mode} />
            <DemoBanner />
          </>
        }
      />

      <Card style={styles.heroCard}>
        <View style={[styles.heroRow, !wide && styles.heroRowNarrow]}>
          <View style={styles.heroLeft}>
            <Eyebrow>デモ時刻</Eyebrow>
            <View style={styles.clockRow}>
              <Text style={styles.clockText}>{elapsedClock}</Text>
              <Badge
                label={alert.tag}
                tone={alert.tone === 'danger' ? 'danger' : alert.tone === 'warn' ? 'warn' : 'accent'}
                dot
              />
            </View>
            <Text style={styles.locationText}>{snapshot.locationLabel}</Text>
            <Text style={styles.heroNote}>
              07:00 東京出発 → A地点で60分休憩 → 10:20 静岡到着（合成シナリオ）
            </Text>
          </View>

          <View style={[styles.controls, !wide && styles.controlsNarrow]}>
            <View style={[styles.controlRow, !wide && styles.controlRowNarrow]}>
              <Btn label={playLabel} icon={playIcon} compact onPress={handlePlayToggle} />
              <Btn
                label="最初から"
                variant="secondary"
                icon="rotate-ccw"
                compact
                onPress={handleReset}
              />
            </View>
            <View style={[styles.speedRow, !wide && styles.speedRowNarrow]}>
              <Text style={styles.speedLabel}>再生速度</Text>
              <SegmentedControl
                compact
                value={speed}
                onChange={setSpeed}
                options={[
                  { label: '1x', value: 1 },
                  { label: '2x', value: 2 },
                  { label: '4x', value: 4 },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: clampPercent(snapshot.progress * 100) }]} />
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
              snapshot.phaseIndex > index ||
              (snapshot.phase === 'arrived' && index === SIM_PHASES.length - 1);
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
                <Text style={[styles.phaseLabel, active && { color: colors.accentOnSoft }]}>
                  {phase.label}
                </Text>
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
            <Badge
              label={
                snapshot.speedKmh > 0
                  ? 'DRIVING'
                  : snapshot.phase === 'arrived'
                    ? 'ARRIVED'
                    : 'PARKED'
              }
              tone={snapshot.phase === 'resting' ? 'warn' : 'accent'}
              dot
            />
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
              <Text style={styles.mapStatValue}>{Math.round(snapshot.travelMinute)} / 140 分</Text>
            </View>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>速度</Text>
              <Text style={styles.mapStatValue}>{snapshot.speedKmh} km/h</Text>
            </View>
          </View>
        </Card>

        <View style={[styles.rightCol, wide && styles.rightColWide]}>
          <SimVehicleCard snapshot={snapshot} />

          <Callout tone={alert.tone} title={alert.title}>
            {alert.detail}
          </Callout>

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
        <Btn
          label="ドライバー画面（demo-02）を開く"
          variant="tonal"
          icon="user"
          compact
          onPress={() => router.push({ pathname: '/driver', params: { id: 'demo-02' } })}
        />
        <Btn
          label="配車ダッシュボードを開く"
          variant="secondary"
          icon="dashboard"
          compact
          onPress={() => router.push('/fleet')}
        />
      </View>

      <Text style={styles.disclaimer}>
        すべて合成データのデモです。実際の運行判断・運転の可否の判断には使えません。眠気や体調に不安があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: { padding: 20 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 18 },
  heroRowNarrow: { flexDirection: 'column' },
  heroLeft: { flex: 1, minWidth: 220 },
  clockRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap' },
  clockText: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: monoFont,
    letterSpacing: -1.2,
    ...tabularNums,
  },
  locationText: { fontSize: fontSize.body, fontWeight: '800', color: colors.ink, marginTop: 4 },
  heroNote: { fontSize: fontSize.caption, color: colors.sub, marginTop: 4, lineHeight: 19 },

  controls: { gap: 10, alignItems: 'flex-end' },
  controlsNarrow: { alignItems: 'flex-start' },
  controlRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' },
  controlRowNarrow: { justifyContent: 'flex-start' },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  speedRowNarrow: { justifyContent: 'flex-start' },
  speedLabel: { fontSize: fontSize.caption, color: colors.sub, fontWeight: '700' },

  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
    marginTop: 18,
    overflow: 'hidden',
  },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  progressMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 7 },
  progressMetaText: { fontSize: 12, color: colors.faint, fontFamily: monoFont, ...tabularNums },

  phaseRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  phaseCard: {
    flexGrow: 1,
    flexBasis: 150,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceLow,
    paddingVertical: 12,
    paddingHorizontal: 13,
    gap: 3,
  },
  phaseCardActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentLine,
  },
  phaseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  phaseIndex: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.faint,
    fontFamily: monoFont,
    ...tabularNums,
  },
  phaseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lineStrong },
  phaseLabel: { fontSize: fontSize.small, fontWeight: '800', color: colors.ink },
  phaseCaption: { fontSize: 12, color: colors.sub, lineHeight: 17 },
  phaseTime: {
    fontSize: 11.5,
    color: colors.faint,
    fontFamily: monoFont,
    marginTop: 3,
    ...tabularNums,
  },

  mainGrid: { flexDirection: 'row', gap: 14, marginTop: 14, alignItems: 'flex-start' },
  mainGridNarrow: { flexDirection: 'column' },
  mapCard: { padding: 20, width: '100%' },
  mapCardWide: { flex: 1.35, width: undefined },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: fontSize.h3,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 3,
    letterSpacing: -0.2,
  },
  mapViewport: {
    width: '100%',
    aspectRatio: 800 / 460,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#F5F7F6',
    overflow: 'hidden',
  },
  mapFootnote: { position: 'absolute', left: 12, top: 10 },
  mapFootnoteText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.sub,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  mapFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  mapStat: { flexGrow: 1, flexBasis: 120, gap: 3 },
  mapStatLabel: { fontSize: 12, fontWeight: '700', color: colors.faint },
  mapStatValue: {
    fontSize: fontSize.small + 1,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 20,
    ...tabularNums,
  },

  rightCol: { width: '100%', gap: 12 },
  rightColWide: { flex: 1, width: undefined },
  sensorRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  sensorRowStacked: { flexDirection: 'column' },

  bottomGrid: { flexDirection: 'row', gap: 14, marginTop: 14, alignItems: 'flex-start' },
  bottomGridNarrow: { flexDirection: 'column' },

  footerLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  disclaimer: { fontSize: fontSize.caption, color: colors.faint, lineHeight: 19, marginTop: 14 },
});
