import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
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
import {
  FREE_FLOW_MINUTES,
  formatAbsoluteShort,
  formatClock,
  formatRestWindow,
} from '@/lib/planner';
import {
  DEFAULT_SIM_CONDITIONS,
  DEFAULT_SIM_TIMELINE,
  SIM_DURATION_MS,
  SIM_START_MINUTE,
  getSimulationSnapshot,
  optimizeSimulationRoute,
  simProgressFromMinute,
  type SimulationConditions,
  type SimulationOptimizationResult,
  type SimulationTimeline,
} from '@/lib/simulation';
import { colors, fontSize, maxWidth, monoFont, radius, tabularNums } from '@/lib/theme';
import type { ParkingStatus, Recommendation, StopId } from '@/lib/types';

type OptimizeStatus = 'optimized' | 'dirty' | 'calculating' | 'replan';

const DELAY_OPTIONS = [0, 11, 20] as const;
const TARGET_OPTIONS = [60, 90] as const;
const STOP_IDS: StopId[] = ['A', 'B', 'C'];
const PARKING_OPTIONS: { value: ParkingStatus; label: string }[] = [
  { value: 'available', label: '空きあり' },
  { value: 'uncertain', label: '空き不明' },
  { value: 'full', label: '満車' },
];

const INITIAL_OPTIMIZATION = optimizeSimulationRoute(DEFAULT_SIM_CONDITIONS);
const INITIAL_ROUTE: { timeline: SimulationTimeline; recommendation: Recommendation } = {
  timeline: INITIAL_OPTIMIZATION.timeline ?? DEFAULT_SIM_TIMELINE,
  recommendation: INITIAL_OPTIMIZATION.recommendation,
};

function OptionChip({
  label,
  selected,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionChip,
        selected && styles.optionChipSelected,
        disabled && { opacity: 0.55 },
        pressed && !disabled && { opacity: 0.78 },
      ]}
    >
      <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function OptimizerPanel({
  conditions,
  status,
  optimization,
  freshlyOptimized,
  activeTimeline,
  onDelayChange,
  onTargetChange,
  onParkingChange,
  onOptimize,
}: {
  conditions: SimulationConditions;
  status: OptimizeStatus;
  optimization: SimulationOptimizationResult;
  freshlyOptimized: boolean;
  activeTimeline: SimulationTimeline;
  onDelayChange: (minutes: number) => void;
  onTargetChange: (minutes: number) => void;
  onParkingChange: (stopId: StopId, status: ParkingStatus) => void;
  onOptimize: () => void;
}) {
  const calculating = status === 'calculating';
  const recommendation = optimization.recommendation;
  const buttonLabel = calculating
    ? '計算中…'
    : status === 'dirty'
      ? 'この条件で計算'
      : 'ルートを計算';

  return (
    <View style={styles.optimizerPanel} testID="route-optimizer">
      <View style={styles.optimizerHead}>
        <View style={styles.optimizerHeadText}>
          <Text style={styles.optimizerTitle}>ルート最適化（合成条件）</Text>
          <Text style={styles.optimizerSub}>
            渋滞遅れ・目標休憩時間・駐車場の空き状況から、休憩地点を計算します。
          </Text>
        </View>
        <Pressable
          testID="optimize-button"
          accessibilityRole="button"
          accessibilityState={{ disabled: calculating }}
          disabled={calculating}
          onPress={onOptimize}
          style={({ pressed }) => [
            styles.optimizeButton,
            calculating && { opacity: 0.78 },
            pressed && !calculating && { opacity: 0.85 },
          ]}
        >
          {calculating ? <ActivityIndicator size="small" color={colors.accentInk} /> : null}
          <Text style={styles.optimizeButtonText}>{buttonLabel}</Text>
        </Pressable>
      </View>

      <View style={styles.conditionList}>
        <View style={styles.conditionRow}>
          <Text style={styles.conditionLabel}>渋滞による遅れ</Text>
          <View style={styles.optionRow}>
            {DELAY_OPTIONS.map((minutes) => (
              <OptionChip
                key={minutes}
                testID={`delay-${minutes}`}
                label={minutes === 0 ? 'なし' : `+${minutes}分`}
                selected={conditions.trafficDelayMinutes === minutes}
                disabled={calculating}
                onPress={() => onDelayChange(minutes)}
              />
            ))}
          </View>
        </View>
        <View style={styles.conditionRow}>
          <Text style={styles.conditionLabel}>目標休憩時間</Text>
          <View style={styles.optionRow}>
            {TARGET_OPTIONS.map((minutes) => (
              <OptionChip
                key={minutes}
                testID={`target-${minutes}`}
                label={`${minutes}分`}
                selected={conditions.restTargetMinutes === minutes}
                disabled={calculating}
                onPress={() => onTargetChange(minutes)}
              />
            ))}
          </View>
        </View>
        {STOP_IDS.map((stopId) => (
          <View key={stopId} style={styles.conditionRow}>
            <Text style={styles.conditionLabel}>{stopId}地点の駐車場</Text>
            <View style={styles.optionRow}>
              {PARKING_OPTIONS.map((option) => (
                <OptionChip
                  key={option.value}
                  testID={`parking-${stopId}-${option.value}`}
                  label={option.label}
                  selected={conditions.parking[stopId] === option.value}
                  disabled={calculating}
                  onPress={() => onParkingChange(stopId, option.value)}
                />
              ))}
            </View>
          </View>
        ))}
      </View>

      {calculating ? (
        <View style={[styles.optimizerResult, styles.optimizerResultProgress]} testID="optimize-status">
          <Text style={styles.optimizerProgressTitle}>計算中…</Text>
          <Text style={styles.optimizerResultText}>
            渋滞と駐車場の空き状況を確認し、休憩地点を最適化しています。
          </Text>
        </View>
      ) : status === 'dirty' ? (
        <View style={[styles.optimizerResult, styles.optimizerResultDirty]} testID="optimize-status">
          <Text style={styles.optimizerDirtyTitle}>条件が変わりました</Text>
          <Text style={styles.optimizerResultText}>
            「この条件で計算」を押すと、休憩地点とルートを更新します。地図は前回の最適化結果を表示中です。
          </Text>
        </View>
      ) : recommendation.outcome === 'ok' ? (
        <View style={[styles.optimizerResult, styles.optimizerResultOk]} testID="optimize-status">
          <View style={styles.optimizerResultHead}>
            <View style={styles.optimizerCheck}>
              <Text style={styles.optimizerCheckText}>✓</Text>
            </View>
            <Text style={styles.optimizerResultTitle}>
              {freshlyOptimized ? '最適化しました' : '最適化済み'}
            </Text>
            <Badge label={`到着枠 ${optimization.thresholdMinutes}分`} tone="accent" />
          </View>
          <Text style={styles.optimizerSummary}>
            {recommendation.selected_stop}地点で{recommendation.rest_minutes}分休憩（
            {formatRestWindow(
              recommendation.service_date,
              recommendation.rest_start_at,
              recommendation.rest_end_at,
              recommendation.rest_start_time,
              recommendation.rest_end_time,
            )}
            ）→{' '}
            {formatAbsoluteShort(recommendation.service_date, recommendation.estimated_arrival_at)}{' '}
            岐阜羽島IC到着
          </Text>
          <Text style={styles.optimizerFormula}>
            到着枠 = 目標{optimization.conditions.restTargetMinutes}分 − 早め0分 − 渋滞
            {optimization.conditions.trafficDelayMinutes}分 = 出発後{optimization.thresholdMinutes}分以内
          </Text>
          {recommendation.compliance && recommendation.compliance.status !== 'compliant' ? (
            <Text style={styles.optimizerReason}>{recommendation.compliance.note}</Text>
          ) : null}
          <View style={styles.candidateRow}>
            {recommendation.alternatives.map((alt) => {
              const selected = alt.status === 'selected';
              return (
                <View
                  key={alt.stop_id}
                  style={[styles.candidatePill, selected && styles.candidatePillSelected]}
                >
                  <Text style={[styles.candidateText, selected && styles.candidateTextSelected]}>
                    {alt.stop_id}{' '}
                    {selected ? '選定' : alt.status === 'feasible' ? '休憩可' : '対象外'}
                  </Text>
                </View>
              );
            })}
          </View>
          {recommendation.reasons.slice(0, 2).map((reason) => (
            <Text key={reason} style={styles.optimizerReason}>
              ・{reason}
            </Text>
          ))}
        </View>
      ) : (
        <View style={[styles.optimizerResult, styles.optimizerResultWarn]} testID="optimize-status">
          <View style={styles.optimizerResultHead}>
            <View style={[styles.optimizerCheck, { backgroundColor: colors.warn }]}>
              <Text style={styles.optimizerCheckText}>!</Text>
            </View>
            <Text style={[styles.optimizerResultTitle, { color: colors.warn }]}>
              条件の見直しが必要
            </Text>
            <Badge label="replan" tone="warn" />
          </View>
          <Text style={styles.optimizerResultText}>{recommendation.message}</Text>
          {recommendation.reasons.slice(0, 2).map((reason) => (
            <Text key={reason} style={styles.optimizerReason}>
              ・{reason}
            </Text>
          ))}
          <Text style={styles.optimizerFormula}>
            地図は前回の最適化結果（{activeTimeline.restStop}地点・{activeTimeline.restStartClock}
            〜{activeTimeline.restEndClock}）を表示中です。
          </Text>
        </View>
      )}
    </View>
  );
}

export default function SimulationScreen() {
  const router = useRouter();
  const mode = useApiMode();
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const sensorStacked = width < 520;

  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [conditions, setConditions] = useState<SimulationConditions>(DEFAULT_SIM_CONDITIONS);
  const [optimization, setOptimization] = useState<SimulationOptimizationResult>(INITIAL_OPTIMIZATION);
  const [optimizeStatus, setOptimizeStatus] = useState<OptimizeStatus>('optimized');
  const [freshlyOptimized, setFreshlyOptimized] = useState(false);
  const [activeRoute, setActiveRoute] = useState(INITIAL_ROUTE);
  const optimizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finished = elapsedMs >= SIM_DURATION_MS;
  const activeTimeline = activeRoute.timeline;

  useEffect(() => {
    void checkHealth();
  }, []);

  useEffect(() => {
    return () => {
      if (optimizeTimerRef.current !== null) clearTimeout(optimizeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!playing || finished) return;
    const timer = setInterval(() => {
      setElapsedMs((prev) => Math.min(SIM_DURATION_MS, prev + 50 * speed));
    }, 50);
    return () => clearInterval(timer);
  }, [playing, finished, speed]);

  const snapshot = useMemo(
    () => getSimulationSnapshot(Math.min(1, elapsedMs / SIM_DURATION_MS), activeTimeline),
    [elapsedMs, activeTimeline],
  );
  const alert = useMemo(() => alertFor(snapshot, activeTimeline), [snapshot, activeTimeline]);

  function jumpToMinute(minute: number, resume = true) {
    setElapsedMs(simProgressFromMinute(minute, activeTimeline) * SIM_DURATION_MS);
    setPlaying(resume);
  }

  function handleDelayChange(minutes: number) {
    if (optimizeStatus === 'calculating') return;
    setConditions((prev) => ({ ...prev, trafficDelayMinutes: minutes }));
    setOptimizeStatus('dirty');
    setFreshlyOptimized(false);
  }

  function handleTargetChange(minutes: number) {
    if (optimizeStatus === 'calculating') return;
    setConditions((prev) => ({ ...prev, restTargetMinutes: minutes }));
    setOptimizeStatus('dirty');
    setFreshlyOptimized(false);
  }

  function handleParkingChange(stopId: StopId, status: ParkingStatus) {
    if (optimizeStatus === 'calculating') return;
    setConditions((prev) => ({
      ...prev,
      parking: { ...prev.parking, [stopId]: status },
    }));
    setOptimizeStatus('dirty');
    setFreshlyOptimized(false);
  }

  function handleOptimize() {
    if (optimizeStatus === 'calculating') return;
    const requested: SimulationConditions = {
      trafficDelayMinutes: conditions.trafficDelayMinutes,
      restTargetMinutes: conditions.restTargetMinutes,
      parking: { ...conditions.parking },
    };
    setPlaying(false);
    setFreshlyOptimized(false);
    setOptimizeStatus('calculating');
    if (optimizeTimerRef.current !== null) clearTimeout(optimizeTimerRef.current);
    optimizeTimerRef.current = setTimeout(() => {
      optimizeTimerRef.current = null;
      const result = optimizeSimulationRoute(requested);
      setOptimization(result);
      if (result.recommendation.outcome === 'ok' && result.timeline) {
        setActiveRoute({
          timeline: result.timeline,
          recommendation: result.recommendation,
        });
        setElapsedMs(0);
        setPlaying(true);
        setFreshlyOptimized(true);
        setOptimizeStatus('optimized');
      } else {
        setOptimizeStatus('replan');
      }
    }, 1100);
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
  const totalClock = activeTimeline.arrivalClock;
  const heroNote = `${activeTimeline.departureClock} 東京出発 → ${activeTimeline.restStopName}で${activeTimeline.restMinutes}分休憩 → ${activeTimeline.arrivalClock} 岐阜羽島IC到着（合成シナリオ）`;

  function goHome() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen width={maxWidth.fleet}>
      <TopNavBar
        backLabel="ホーム"
        onBack={goHome}
        eyebrow="LIVE RUN DEMO"
        title="車載センサー詳細 ・ 自動再生"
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
            <Text style={styles.heroNote}>{heroNote}</Text>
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
          <Text style={styles.progressMetaText}>{activeTimeline.departureClock}</Text>
          <Text style={styles.progressMetaText}>
            {Math.round(snapshot.progress * 100)}% ・ 1x で約60秒（{totalClock} 完了）
          </Text>
          <Text style={styles.progressMetaText}>{totalClock}</Text>
        </View>

        <View style={styles.phaseRow}>
          {activeTimeline.phases.map((phase, index) => {
            const active = snapshot.phaseIndex === index;
            const done =
              snapshot.phaseIndex > index ||
              (snapshot.phase === 'arrived' && index === activeTimeline.phases.length - 1);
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
              <Text style={styles.cardTitle}>東京 → 岐阜羽島IC（合成ルート）</Text>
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
            <SimulationMap
              snapshot={snapshot}
              timeline={activeTimeline}
              alternatives={activeRoute.recommendation.alternatives}
            />
            <View style={styles.mapFootnote}>
              <Text style={styles.mapFootnoteText}>合成データ ・ 地図は模式図です</Text>
            </View>
            {optimizeStatus === 'calculating' ? (
              <View style={styles.mapOverlay} pointerEvents="none" testID="map-calculating">
                <View style={styles.mapOverlayCard}>
                  <ActivityIndicator color={colors.accent} />
                  <Text style={styles.mapOverlayTitle}>計算中…</Text>
                  <Text style={styles.mapOverlayText}>
                    渋滞と駐車場の空き状況から、休憩地点を最適化しています。
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
          <View style={styles.mapFooter}>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>現在地</Text>
              <Text style={styles.mapStatValue}>{snapshot.locationLabel}</Text>
            </View>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>休憩</Text>
              <Text style={styles.mapStatValue}>
                {activeTimeline.restStop}地点 {activeTimeline.restStartClock}〜{activeTimeline.restEndClock}
              </Text>
            </View>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>走行時間</Text>
              <Text style={styles.mapStatValue}>{Math.round(snapshot.travelMinute)} / {FREE_FLOW_MINUTES} 分</Text>
            </View>
            <View style={styles.mapStat}>
              <Text style={styles.mapStatLabel}>速度</Text>
              <Text style={styles.mapStatValue}>{snapshot.speedKmh} km/h</Text>
            </View>
          </View>
          <OptimizerPanel
            conditions={conditions}
            status={optimizeStatus}
            optimization={optimization}
            freshlyOptimized={freshlyOptimized}
            activeTimeline={activeTimeline}
            onDelayChange={handleDelayChange}
            onTargetChange={handleTargetChange}
            onParkingChange={handleParkingChange}
            onOptimize={handleOptimize}
          />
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
        <EventLog
          snapshot={snapshot}
          timeline={activeTimeline}
          onJump={(minute) => jumpToMinute(minute, false)}
        />
        <SummaryCard snapshot={snapshot} timeline={activeTimeline} />
      </View>

      <View style={styles.footerLinks}>
        <Btn
          label="ドライバー端末（モック）を開く"
          variant="tonal"
          icon="user"
          compact
          onPress={() => router.push('/driver')}
        />
        <Btn
          label="運行管理ダッシュボードを開く"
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

  optimizerPanel: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 11,
    gap: 8,
    marginTop: 13,
  },
  optimizerHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  optimizerHeadText: { flex: 1, minWidth: 190 },
  optimizerTitle: { fontSize: 12.5, fontWeight: '800', color: colors.ink },
  optimizerSub: { fontSize: 10.5, color: colors.faint, lineHeight: 15, marginTop: 2 },
  optimizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
    minHeight: 36,
  },
  optimizeButtonText: { color: colors.accentInk, fontSize: 12, fontWeight: '800' },
  conditionList: { gap: 5 },
  conditionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  conditionLabel: { width: 104, fontSize: 11, fontWeight: '600', color: colors.sub },
  optionRow: { flex: 1, minWidth: 190, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  optionChip: {
    minHeight: 28,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  optionChipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  optionChipText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  optionChipTextSelected: { color: colors.accentInk },
  optimizerResult: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingVertical: 9,
    paddingHorizontal: 10,
    gap: 4,
  },
  optimizerResultOk: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  optimizerResultDirty: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
  optimizerResultProgress: { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
  optimizerResultWarn: { backgroundColor: colors.warnSoft, borderColor: colors.warnLine },
  optimizerResultHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  optimizerCheck: {
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optimizerCheckText: { fontSize: 11, fontWeight: '800', color: colors.accentInk, marginTop: -1 },
  optimizerResultTitle: { flex: 1, minWidth: 90, fontSize: 12.5, fontWeight: '800', color: colors.accent },
  optimizerProgressTitle: { fontSize: 12, fontWeight: '800', color: colors.ink },
  optimizerDirtyTitle: { fontSize: 12, fontWeight: '800', color: colors.ink },
  optimizerResultText: { fontSize: 11.5, color: colors.sub, lineHeight: 17 },
  optimizerSummary: { fontSize: 12, fontWeight: '800', color: colors.ink, lineHeight: 18 },
  optimizerFormula: { fontSize: 10.5, color: colors.sub, lineHeight: 15 },
  optimizerReason: { fontSize: 10.5, color: colors.sub, lineHeight: 15 },
  candidateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 1 },
  candidatePill: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: 8,
  },
  candidatePillSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  candidateText: { fontSize: 10, fontWeight: '700', color: colors.sub },
  candidateTextSelected: { color: colors.accentInk },
  mapOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    backgroundColor: 'rgba(245,242,233,0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  mapOverlayCard: {
    maxWidth: 310,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.accentLine,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  mapOverlayTitle: { fontSize: fontSize.bodyLg, fontWeight: '800', color: colors.ink },
  mapOverlayText: { fontSize: 11.5, color: colors.sub, lineHeight: 17, textAlign: 'center' },
});
