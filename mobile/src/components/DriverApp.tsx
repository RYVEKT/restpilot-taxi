import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { journeyFrame } from '@/lib/driverJourney';
import { JourneyControls, JourneyStatus } from '@/components/DriverJourneyControls';
import { TourControls, TourTarget } from '@/components/DriverTour';
import { DriverRestMap } from '@/components/DriverRestMap';
import { Badge, BrandMark, Btn, Bullet, Card, Divider, Eyebrow, Hint } from '@/components/ui';
import { getHistory, getMyVehicle, recordRest, savePlan } from '@/lib/client';
import {
  DEMO_ASSIGNMENT,
  DEMO_DRIVER_ID,
  DEMO_HEALTH_DEVICE,
  DRIVER_DEADLINE_OPTIONS,
  DRIVER_DELAY_OPTIONS,
  DRIVER_DEPARTURE_OPTIONS,
  DRIVER_REST_TARGET_OPTIONS,
  PARKING_STATUS_OPTIONS,
  planMatchesRecommendation,
  requestFromAssignment,
  requestsEqual,
  thresholdMinutes,
} from '@/lib/driverDemo';
import { errorMessage } from '@/lib/errors';
import { feedbackLabel, formatDuration, formatTimestamp } from '@/lib/format';
import { formatAbsoluteShort, formatClockRange, formatRestWindow, recommendPlan } from '@/lib/planner';
import { colors, fontSize, monoFont, radius } from '@/lib/theme';
import type {
  HistoryResponse,
  ParkingFeedback,
  ParkingStatus,
  PlanRequest,
  Recommendation,
  SavedPlan,
  StopId,
  VehicleInfo,
} from '@/lib/types';

type Stage = 'boarding' | 'health' | 'dispatch' | 'optimizing' | 'ready';
type Tab = 'trip' | 'record';
type OptimizeStatus = 'optimized' | 'dirty' | 'calculating' | 'replan';
type BootState = 'pending' | 'active' | 'done';

let tourDismissed = false;

const SLEEP_LABEL = formatDuration(DEMO_HEALTH_DEVICE.sleepMinutes);
const DEFAULT_DRIVER_REQUEST = requestFromAssignment();

function MiniChip({
  label,
  selected,
  onPress,
  testID,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.miniChip,
        selected && styles.miniChipSelected,
        disabled && styles.disabled,
        pressed && !disabled && { opacity: 0.76 },
      ]}
    >
      <Text style={[styles.miniChipText, selected && styles.miniChipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function InfoItem({
  label,
  value,
  note,
  full = false,
}: {
  label: string;
  value: string;
  note?: string;
  full?: boolean;
}) {
  return (
    <View style={[styles.infoItem, full && styles.infoItemFull]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
      {note ? <Text style={styles.infoNote}>{note}</Text> : null}
    </View>
  );
}

function BootStep({
  label,
  detail,
  state,
}: {
  label: string;
  detail: string;
  state: BootState;
}) {
  return (
    <View style={styles.bootStep}>
      <View
        style={[
          styles.bootStepMark,
          state === 'done' && styles.bootStepMarkDone,
          state === 'active' && styles.bootStepMarkActive,
        ]}
      >
        {state === 'done' ? (
          <Text style={styles.bootStepMarkText}>✓</Text>
        ) : state === 'active' ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <View style={styles.bootStepPendingDot} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.bootStepLabel, state === 'pending' && { color: colors.faint }]}>
          {label}
        </Text>
        <Text style={styles.bootStepDetail}>{detail}</Text>
      </View>
    </View>
  );
}

function sensorParkingLabel(feedback: ParkingFeedback): string {
  if (feedback === 'available') return '空きあり';
  if (feedback === 'full') return '満車';
  return '空き不明';
}

export function DriverApp() {
  const [stage, setStage] = useState<Stage>('boarding');
  const [healthConnected, setHealthConnected] = useState(false);
  const [tab, setTab] = useState<Tab>('trip');

  const [draft, setDraft] = useState<PlanRequest>(DEFAULT_DRIVER_REQUEST);
  const [activeRequest, setActiveRequest] = useState<PlanRequest>(DEFAULT_DRIVER_REQUEST);
  const [activeRec, setActiveRec] = useState<Recommendation>(() =>
    recommendPlan(DEFAULT_DRIVER_REQUEST),
  );
  const [optimizeStatus, setOptimizeStatus] = useState<OptimizeStatus>('optimized');
  const [freshlyOptimized, setFreshlyOptimized] = useState(true);
  const [replanRec, setReplanRec] = useState<Recommendation | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<VehicleInfo | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SavedPlan | null>(null);

  const [manualRecordOpen, setManualRecordOpen] = useState(false);
  const [parkedConfirmed, setParkedConfirmed] = useState(false);
  const [actualStart, setActualStart] = useState('');
  const [actualEnd, setActualEnd] = useState('');
  const [feedback, setFeedback] = useState<ParkingFeedback>('available');
  const [restError, setRestError] = useState<string | null>(null);
  const [restSaving, setRestSaving] = useState(false);

  const [tourStep, setTourStep] = useState<number | null>(() => tourDismissed ? null : 0);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<ComponentRef<typeof View>>(null);
  const tourRefs = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const [fade] = useState(() => new Animated.Value(1));
  const frame = journeyFrame(activeRec, elapsed);
  const running = playing && tab === 'trip' && tourStep === null && optimizeStatus === 'optimized' && elapsed < frame.total;

  function closeTour() { tourDismissed = true; setTourStep(null); }
  function changeTour(step: number) { setPlaying(false); setTab('trip'); setTourStep(step); }
  function focusTarget(index: number) {
    const content = contentRef.current;
    if (content) tourRefs.current[index]?.measureLayout(content, (_x, y) => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: !reduceMotion });
    }, () => {});
  }
  function switchTab(next: Tab) {
    setPlaying(false);
    closeTour();
    setTab(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  function playJourney() {
    closeTour();
    if (elapsed >= frame.total) setElapsed(0);
    setPlaying(!running);
  }

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (live) setReduceMotion(value); });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const app = AppState.addEventListener('change', (state) => { if (state !== 'active') setPlaying(false); });
    return () => { live = false; motion.remove(); app.remove(); };
  }, []);

  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = Math.min(200, now - last);
      last = now;
      setElapsed((value) => Math.min(frame.total, value + delta / 60000 * frame.total));
    }, 60);
    return () => clearInterval(timer);
  }, [running, frame.total]);

  useEffect(() => {
    fade.setValue(reduceMotion ? 1 : 0.35);
    const animation = Animated.timing(fade, { toValue: 1, duration: reduceMotion ? 0 : 320, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [stage, tab, reduceMotion, fade]);

  useEffect(() => {
    if (stage !== 'ready' || tourStep === null) return;
    const timer = setTimeout(() => {
      const content = contentRef.current;
      if (content) tourRefs.current[tourStep]?.measureLayout(content, (_x, y) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: !reduceMotion });
      }, () => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [stage, tourStep, reduceMotion]);

  const bootTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const optimizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const data = await getHistory(DEMO_DRIVER_ID);
      setHistory(data);
      setHistoryError(null);
    } catch (err) {
      setHistoryError(errorMessage(err));
    }
  }, []);

  const loadVehicle = useCallback(async () => {
    try {
      const data = await getMyVehicle(DEMO_DRIVER_ID);
      setVehicle(data);
      setVehicleError(null);
    } catch (err) {
      setVehicleError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    return () => {
      bootTimersRef.current.forEach((timer) => clearTimeout(timer));
      if (optimizeTimerRef.current !== null) clearTimeout(optimizeTimerRef.current);
    };
  }, []);

  function pushBootTimer(fn: () => void, ms: number) {
    const timer = setTimeout(() => {
      bootTimersRef.current = bootTimersRef.current.filter((item) => item !== timer);
      fn();
    }, ms);
    bootTimersRef.current.push(timer);
  }

  function handleStartShift() {
    if (stage !== 'boarding') return;
    setStage('health');
    pushBootTimer(() => {
      setHealthConnected(true);
      setStage('dispatch');
      pushBootTimer(() => {
        setStage('optimizing');
        pushBootTimer(() => {
          const request = requestFromAssignment();
          const recommendation = recommendPlan(request);
          setDraft(request);
          setActiveRequest(request);
          setActiveRec(recommendation);
          setOptimizeStatus(recommendation.outcome === 'ok' ? 'optimized' : 'replan');
          setFreshlyOptimized(recommendation.outcome === 'ok');
          setReplanRec(recommendation.outcome === 'ok' ? null : recommendation);
          setStage('ready');
          void loadHistory();
          void loadVehicle();
        }, 1100);
      }, 1100);
    }, 1100);
  }

  function applyDraft(next: PlanRequest) {
    if (optimizeStatus === 'calculating') return;
    setPlaying(false);
    setDraft(next);
    setReplanRec(null);
    setFreshlyOptimized(false);
    setPlanError(null);
    setOptimizeStatus(requestsEqual(next, activeRequest) ? 'optimized' : 'dirty');
  }

  function runOptimize(requested: PlanRequest) {
    if (optimizeStatus === 'calculating') return;
    setOptimizeStatus('calculating');
    setFreshlyOptimized(false);
    setReplanRec(null);
    setPlanError(null);
    if (optimizeTimerRef.current !== null) clearTimeout(optimizeTimerRef.current);
    optimizeTimerRef.current = setTimeout(() => {
      optimizeTimerRef.current = null;
      const result = recommendPlan(requested);
      if (result.outcome === 'ok' && result.selected_stop) {
        setActiveRequest(requested);
        setActiveRec(result);
        setElapsed(0);
        setPlaying(false);
        setDraft(requested);
        setOptimizeStatus('optimized');
        setFreshlyOptimized(true);
        setReplanRec(null);
      } else {
        setReplanRec(result);
        setOptimizeStatus('replan');
      }
    }, 620);
  }

  function handleOptimizePress() {
    if (optimizeStatus === 'calculating') return;
    runOptimize({ ...draft, parking: { ...draft.parking } });
  }

  function handleResetAuto() {
    if (optimizeStatus === 'calculating') return;
    const request = requestFromAssignment();
    setDraft(request);
    runOptimize(request);
  }

  async function handleSavePlan() {
    if (optimizeStatus !== 'optimized' || savingPlan) return;
    setSavingPlan(true);
    setPlanError(null);
    try {
      const plan = await savePlan(DEMO_DRIVER_ID, activeRequest);
      setSelectedPlan(plan);
      setManualRecordOpen(false);
      setParkedConfirmed(false);
      setActualStart(plan.rest_start_time);
      setActualEnd(plan.rest_end_time);
      setFeedback('available');
      setRestError(null);
      closeTour();
      setElapsed(0);
      setPlaying(!reduceMotion);
      setTab('trip');
      setTimeout(() => focusTarget(0), 100);
      await Promise.all([loadHistory(), loadVehicle()]);
    } catch (err) {
      setPlanError(errorMessage(err));
    } finally {
      setSavingPlan(false);
    }
  }

  function selectPlan(plan: SavedPlan) {
    setSelectedPlan(plan);
    setManualRecordOpen(false);
    setParkedConfirmed(false);
    setActualStart(plan.rest_start_time);
    setActualEnd(plan.rest_end_time);
    setFeedback('available');
    setRestError(null);
  }

  function openManualRecord(plan: SavedPlan) {
    setActualStart(plan.rest_start_time);
    setActualEnd(plan.rest_end_time);
    setParkedConfirmed(false);
    setFeedback('available');
    setRestError(null);
    setManualRecordOpen(true);
  }

  const historyPlans = history?.plans ?? [];
  const fallbackPlan = historyPlans.find((plan) => plan.rest_record === null) ?? historyPlans[0] ?? null;
  const recordPlan = selectedPlan ?? fallbackPlan;
  const detectedRest = vehicle?.telemetry.rest_detected ?? null;
  const vehicleMatchesPlan = Boolean(
    recordPlan && detectedRest && detectedRest.stop_id === recordPlan.selected_stop,
  );
  const planSavedForActive = planMatchesRecommendation(selectedPlan, activeRec);

  async function handleSensorRecord() {
    if (!recordPlan || !detectedRest || !vehicleMatchesPlan || restSaving) return;
    setRestSaving(true);
    setRestError(null);
    try {
      const updated = await recordRest(DEMO_DRIVER_ID, {
        plan_id: recordPlan.id,
        parked_confirmed: true,
        actual_start_time: detectedRest.start_time,
        actual_end_time: detectedRest.end_time,
        parking_feedback: detectedRest.parking_feedback,
        recorded_via: 'vehicle_sensor',
      });
      setSelectedPlan(updated);
      setManualRecordOpen(false);
      await Promise.all([loadHistory(), loadVehicle()]);
    } catch (err) {
      setRestError(errorMessage(err));
    } finally {
      setRestSaving(false);
    }
  }

  async function handleManualRecord() {
    if (!recordPlan || restSaving) return;
    setRestSaving(true);
    setRestError(null);
    try {
      const updated = await recordRest(DEMO_DRIVER_ID, {
        plan_id: recordPlan.id,
        parked_confirmed: parkedConfirmed,
        actual_start_time: actualStart.trim(),
        actual_end_time: actualEnd.trim(),
        parking_feedback: feedback,
        recorded_via: 'manual',
      });
      setSelectedPlan(updated);
      setManualRecordOpen(false);
      await Promise.all([loadHistory(), loadVehicle()]);
    } catch (err) {
      setRestError(errorMessage(err));
    } finally {
      setRestSaving(false);
    }
  }

  if (stage !== 'ready') {
    const healthState: BootState = healthConnected ? 'done' : 'active';
    const dispatchState: BootState =
      stage === 'dispatch' ? 'active' : stage === 'optimizing' ? 'done' : 'pending';
    const optimizeState: BootState = stage === 'optimizing' ? 'active' : 'pending';

    return (
      <View style={styles.bootRoot} testID="driver-boot">
        <View style={styles.bootHeader}>
          <BrandMark size={30} />
          <View>
            <Text style={styles.bootBrand}>RestPilot</Text>
            <Text style={styles.bootBrandSub}>ドライバー端末（モック）</Text>
          </View>
        </View>

        {stage === 'boarding' ? (
          <>
            <Animated.View style={[styles.bootCenter, { opacity: fade }]}>
              <Eyebrow>DRIVER APP ・ DEMO</Eyebrow>
              <Text style={styles.bootTitle}>乗務を開始して、{'\n'}きょうの休憩を計画する。</Text>
              <Text style={styles.bootLead}>
                乗務開始を押すと、ヘルスデバイス（モック）と接続し、配車システム（モック）から本日の運行を取得して、休憩地点を自動で最適化します。
              </Text>
              <View style={styles.bootList}>
                <BootStep
                  state="pending"
                  label="ヘルスデバイスと接続"
                  detail="睡眠・体調はこの端末内だけで扱います"
                />
                <BootStep
                  state="pending"
                  label="配車システムから運行を取得"
                  detail="区間・出発時刻・車両・納品期限・法定休憩"
                />
                <BootStep
                  state="pending"
                  label="休憩地点を自動で最適化"
                  detail="渋滞と駐車場の空き状況から提案"
                />
              </View>
            </Animated.View>
            <Btn
              testID="start-shift-button"
              label="乗務を開始する"
              onPress={handleStartShift}
              style={{ marginTop: 16 }}
            />
            <Text style={styles.bootPrivacy}>{DEMO_HEALTH_DEVICE.privacyNote}</Text>
          </>
        ) : (
          <Animated.View style={[styles.bootCenter, { opacity: fade }]}>
            <Eyebrow>乗務開始</Eyebrow>
            <Text style={styles.bootTitle}>きょうの運行を準備しています</Text>
            <View style={styles.bootList}>
              <BootStep
                state={healthState}
                label="ヘルスデバイス（モック）に接続"
                detail={
                  healthConnected
                    ? `${DEMO_HEALTH_DEVICE.name} に接続しました`
                    : `${DEMO_HEALTH_DEVICE.name} と接続中…`
                }
              />
              <BootStep
                state={dispatchState}
                label="配車システムから運行を取得"
                detail={
                  stage === 'dispatch'
                    ? '配車システム（モック）から本日の運行を取得中…'
                    : stage === 'optimizing'
                      ? `運行番号 ${DEMO_ASSIGNMENT.dispatchNumber} を取得しました`
                      : '取得待ち'
                }
              />
              <BootStep
                state={optimizeState}
                label="休憩地点を自動で最適化"
                detail={stage === 'optimizing' ? '渋滞と駐車場の空き状況を確認中…' : '計算待ち'}
              />
            </View>
          </Animated.View>
        )}
      </View>
    );
  }

  const optBoxStyle =
    optimizeStatus === 'optimized'
      ? styles.optOk
      : optimizeStatus === 'replan'
        ? styles.optWarn
        : optimizeStatus === 'dirty'
          ? styles.optDirty
          : styles.optProgress;

  return (
    <View style={styles.root}>
      <TourControls step={tourStep} onChange={changeTour} onClose={closeTour} onRestart={() => changeTour(0)} />
      <JourneyStatus frame={frame} running={running} recording={tab === 'record'} />
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={{ opacity: fade }}><View ref={contentRef} collapsable={false}>
        {tab === 'trip' ? (
          <>
            <View style={styles.appHeader}>
              <View style={{ flex: 1 }}>
                <Eyebrow>DRIVER ・ きょうの運行</Eyebrow>
                <Text style={styles.appTitle}>ドライバー 01</Text>
              </View>
              <Badge label="DEMO" tone="neutral" />
            </View>

            <View style={styles.sourceBar}>
              <View style={styles.sourceDot} />
              <Text style={styles.sourceText}>{DEMO_ASSIGNMENT.sourceLabel}</Text>
            </View>

            <TourTarget index={0} active={tourStep === 0} targetRef={(node) => { tourRefs.current[0] = node; }}>
              <DriverRestMap selectedStop={activeRec.selected_stop} startTime={activeRec.rest_start_time}
                endTime={activeRec.rest_end_time} restMinutes={activeRec.rest_minutes}
                current={optimizeStatus === 'optimized'} journey={frame} />
              {planSavedForActive && <Text style={styles.journeySaved}>✓ 計画を確定しました。この地図で運行を再生します。</Text>}
              <JourneyControls frame={frame} running={running} disabled={optimizeStatus !== 'optimized'}
                onPlay={playJourney} onReset={() => { setElapsed(0); setPlaying(false); }}
                onSeek={(minute) => { closeTour(); setElapsed(minute); setPlaying(false); }}
                canRecord={planSavedForActive} onRecord={() => switchTab('record')} />
            </TourTarget>
            <Card style={styles.infoCard}>
              <View style={styles.dispatchHead}>
                <View style={{ flex: 1 }}>
                  <Eyebrow>本日の運行</Eyebrow>
                  <Text style={styles.dispatchNo}>運行番号 {DEMO_ASSIGNMENT.dispatchNumber}</Text>
                </View>
                <Badge label="自動取得" tone="accent" />
              </View>

              <View style={styles.routeBlock}>
                <View style={styles.routeRow}>
                  <View style={styles.routeDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeSmall}>出発</Text>
                    <Text style={styles.routePlace}>{DEMO_ASSIGNMENT.origin}</Text>
                  </View>
                  <Text style={styles.routeTime}>{DEMO_ASSIGNMENT.departureTime}</Text>
                </View>
                <View style={styles.routeLine} />
                <View style={styles.routeRow}>
                  <View style={[styles.routeDot, styles.routeDotGoal]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeSmall}>目的地</Text>
                    <Text style={styles.routePlace}>{DEMO_ASSIGNMENT.destination}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.routeSmall}>納品期限</Text>
                    <Text style={styles.routeTime}>{DEMO_ASSIGNMENT.deliveryDeadline}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.infoGrid}>
                <InfoItem
                  full
                  label="車両"
                  value={`${DEMO_ASSIGNMENT.plateNumber} ・ ${DEMO_ASSIGNMENT.vehicleType}`}
                  note={`車台 ${DEMO_ASSIGNMENT.chassisNumber}`}
                />
                <InfoItem
                  label="法定休憩（デモ値）"
                  value={`${DEMO_ASSIGNMENT.legalRestMinutes}分`}
                  note="デモ設定・要確認"
                />
                <InfoItem label="納品期限" value={DEMO_ASSIGNMENT.deliveryDeadline} note="到着予定の確認用" />
              </View>
              <Text style={styles.routeNote}>{DEMO_ASSIGNMENT.routeNote}</Text>
              <Text style={styles.disclaimerInline}>
                法定休憩 60分はデモ用の固定値です。実際の適用時間は法令・会社の規定に基づき要確認です。
                基本ケース（B地点・60分休憩）は休憩後の連続運転が250分となり4時間を超えるため例外扱いです。
                C地点（目標90分）を選ぶと連続運転は215分で4時間以内になります。
              </Text>
            </Card>

            <TourTarget index={1} active={tourStep === 1} targetRef={(node) => { tourRefs.current[1] = node; }}>
            <View style={styles.healthStrip} testID="health-summary">
              <View style={styles.checkCircle}>
                <Text style={styles.checkText}>✓</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.healthTitle}>{DEMO_HEALTH_DEVICE.name} 接続済み</Text>
                <Text style={styles.healthSub}>
                  睡眠 {SLEEP_LABEL}（{DEMO_HEALTH_DEVICE.bedtime}〜{DEMO_HEALTH_DEVICE.wakeTime}）・
                  端末内のみ
                </Text>
              </View>
            </View>

            </TourTarget>

            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>休憩計画</Text>
              <Badge label="自動最適化" tone="accent" />
            </View>

            <View style={[styles.optBox, optBoxStyle]} testID="optimize-status">
              {optimizeStatus === 'optimized' ? (
                <>
                  <View style={styles.optHead}>
                    <View style={styles.optCheck}>
                      <Text style={styles.optCheckText}>✓</Text>
                    </View>
                    <Text style={styles.optTitle}>
                      {freshlyOptimized ? '最適化しました' : '最適化済み'}
                    </Text>
                  </View>
                  <Text style={styles.optSummary}>
                    {activeRec.stop_name} ・ 休憩{' '}
                    {formatRestWindow(
                      activeRec.service_date,
                      activeRec.rest_start_at,
                      activeRec.rest_end_at,
                      activeRec.rest_start_time,
                      activeRec.rest_end_time,
                    )}{' '}
                    ・ 到着予定 {formatAbsoluteShort(activeRec.service_date, activeRec.estimated_arrival_at)}
                  </Text>
                  <Text style={styles.optFormula}>
                    目標{activeRequest.rest_target_minutes}分 − 早め{activeRequest.advance_minutes}分 −
                    渋滞{activeRequest.traffic_delay_minutes}分 = 出発後
                    {thresholdMinutes(activeRequest)}分以内
                  </Text>
                </>
              ) : optimizeStatus === 'dirty' ? (
                <>
                  <Text style={styles.optDirtyTitle}>条件が変わりました</Text>
                  <Text style={styles.optText}>
                    「この条件で計算」を押すと、休憩地点とルートを更新します。表示中は前回の最適化結果です。
                  </Text>
                </>
              ) : optimizeStatus === 'calculating' ? (
                <>
                  <View style={styles.optHead}>
                    <ActivityIndicator size="small" color={colors.accent} />
                    <Text style={styles.optDirtyTitle}>計算中…</Text>
                  </View>
                  <Text style={styles.optText}>
                    渋滞と駐車場の空き状況を確認し、休憩地点を最適化しています。
                  </Text>
                </>
              ) : (
                <>
                  <View style={styles.optHead}>
                    <View style={[styles.optCheck, { backgroundColor: colors.warn }]}>
                      <Text style={styles.optCheckText}>!</Text>
                    </View>
                    <Text style={[styles.optTitle, { color: colors.warn }]}>条件の見直しが必要</Text>
                    <Badge label="replan" tone="warn" />
                  </View>
                  <Text style={styles.optText}>{replanRec?.message}</Text>
                  {(replanRec?.reasons ?? []).slice(0, 2).map((reason) => (
                    <Text key={reason} style={styles.optReason}>
                      ・{reason}
                    </Text>
                  ))}
                  <Text style={styles.optFormula}>
                    表示中のルートは前回の有効な提案（{activeRec.stop_name}・
                    {formatRestWindow(
                      activeRec.service_date,
                      activeRec.rest_start_at,
                      activeRec.rest_end_at,
                      activeRec.rest_start_time,
                      activeRec.rest_end_time,
                    )}
                    ）です。
                  </Text>
                </>
              )}
            </View>

            <Card style={styles.proposalCard}>
              {optimizeStatus === 'calculating' || optimizeStatus === 'dirty' ? (
                <View style={styles.previousNote}>
                  <Text style={styles.previousNoteText}>
                    {optimizeStatus === 'calculating'
                      ? '前回の提案を表示中'
                      : '前回の最適化結果を表示中'}
                  </Text>
                </View>
              ) : null}

              <View style={styles.proposalHead}>
                <View style={{ flex: 1 }}>
                  <Eyebrow>おすすめの休憩</Eyebrow>
                  <Text style={styles.stopTitle}>{activeRec.stop_name}</Text>
                </View>
                <Badge label="空きあり（デモ）" tone="accent" />
              </View>


              <View style={styles.timeTable}>
                <View style={styles.timeRow}>
                  <Text style={styles.timeLabel}>休憩</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.timeValue}>
                      {formatRestWindow(
                        activeRec.service_date,
                        activeRec.rest_start_at,
                        activeRec.rest_end_at,
                        activeRec.rest_start_time,
                        activeRec.rest_end_time,
                      )}
                    </Text>
                    <Text style={styles.timeSub}>{activeRec.rest_minutes}分</Text>
                  </View>
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeLabel}>到着予定</Text>
                  <Text style={styles.timeValue}>
                    {formatAbsoluteShort(activeRec.service_date, activeRec.estimated_arrival_at)}
                  </Text>
                </View>
                <View style={[styles.timeRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.timeLabel}>出発</Text>
                  <Text style={styles.timeValue}>
                    {formatAbsoluteShort(activeRec.service_date, activeRec.departure_at)}
                    {activeRec.delay_minutes > 0
                      ? ` ・ 渋滞遅れ +${activeRec.delay_minutes}分`
                      : ''}
                  </Text>
                </View>
              </View>

              {activeRec.delivery_conflict ? (
                <Card tone="warn" style={{ marginTop: 12 }}>
                  <Text style={styles.warnTitle}>納品期限を過ぎる見込みです</Text>
                  <Text style={styles.warnText}>
                    休憩時間は削らず、出発時刻の見直しを検討してください。
                  </Text>
                </Card>
              ) : null}

              {activeRec.compliance && activeRec.compliance.status !== 'compliant' ? (
                <Card tone="warn" style={{ marginTop: 12 }}>
                  <Text style={styles.warnTitle}>
                    {activeRec.compliance.status === 'exception_required'
                      ? '連続運転時間が4時間を超えます（例外扱い）'
                      : '連続運転時間が改善基準告示の上限を超えます'}
                  </Text>
                  <Text style={styles.warnText}>{activeRec.compliance.note}</Text>
                </Card>
              ) : null}

              <View style={{ marginTop: 14, gap: 8 }}>
                {activeRec.reasons.slice(0, 2).map((reason, index) => (
                  <Bullet key={index}>{reason}</Bullet>
                ))}
              </View>

              {planError ? (
                <View style={{ marginTop: 10 }}>
                  <Hint tone="danger">{planError}</Hint>
                </View>
              ) : null}

              <TourTarget index={2} active={tourStep === 2} targetRef={(node) => { tourRefs.current[2] = node; }}>
              {planSavedForActive ? (
                <View style={styles.savedBox}>
                  <Badge label="計画を確定しました" tone="accent" />
                  <Text style={styles.savedText}>
                    {activeRec.stop_name} ・ {activeRec.rest_minutes}分（
                    {formatRestWindow(
                      activeRec.service_date,
                      activeRec.rest_start_at,
                      activeRec.rest_end_at,
                      activeRec.rest_start_time,
                      activeRec.rest_end_time,
                    )}
                    ）
                  </Text>
                  <Btn
                    testID="go-record-button"
                    label="実績の記録へ"
                    variant="secondary"
                    onPress={() => switchTab('record')}
                    style={{ marginTop: 12 }}
                  />
                </View>
              ) : (
                <>
                  <Btn
                    testID="save-plan-button"
                    label={savingPlan ? '確定中…' : 'この休憩で計画を確定する'}
                    onPress={() => void handleSavePlan()}
                    disabled={optimizeStatus !== 'optimized' || savingPlan}
                    style={{ marginTop: 16 }}
                  />
                  {optimizeStatus !== 'optimized' ? (
                    <Text style={styles.saveDisabledNote}>
                      計算が完了すると計画を確定できます。
                    </Text>
                  ) : null}
                </>
              )}

              </TourTarget>

              {optimizeStatus === 'calculating' ? (
                <View style={styles.calculatingOverlay} testID="driver-calculating-overlay">
                  <ActivityIndicator color={colors.accent} />
                  <Text style={styles.overlayTitle}>計算中…</Text>
                  <Text style={styles.overlayText}>休憩地点を最適化しています</Text>
                </View>
              ) : null}
            </Card>

            <Pressable
              testID="manual-edit-toggle"
              accessibilityRole="button"
              onPress={() => setManualOpen((open) => !open)}
              style={styles.manualToggle}
            >
              <Text style={styles.manualToggleText}>
                {manualOpen ? '条件の手動編集を閉じる' : '条件を手動で編集'}
              </Text>
              <Text style={styles.manualToggleArrow}>{manualOpen ? '▲' : '▼'}</Text>
            </Pressable>

            {manualOpen ? (
              <Card style={styles.manualCard}>
                <Text style={styles.manualCardTitle}>条件を手動で編集（任意）</Text>
                <Text style={styles.manualCardNote}>
                  初期値は配車システム（モック）から自動取得しています。変更した場合は「この条件で計算」を押してください。
                </Text>

                <Divider />

                <Text style={styles.manualLabel}>出発時刻</Text>
                <View style={styles.chipWrap}>
                  {DRIVER_DEPARTURE_OPTIONS.map((time) => (
                    <MiniChip
                      key={time}
                      testID={`departure-${time}`}
                      label={time}
                      selected={draft.departure_time === time}
                      disabled={optimizeStatus === 'calculating'}
                      onPress={() => applyDraft({ ...draft, departure_time: time })}
                    />
                  ))}
                </View>

                <Text style={styles.manualLabel}>目標の休憩時間（デモ値・要確認）</Text>
                <View style={styles.chipWrap}>
                  {DRIVER_REST_TARGET_OPTIONS.map((minutes) => (
                    <MiniChip
                      key={minutes}
                      testID={`target-${minutes}`}
                      label={`${minutes}分`}
                      selected={draft.rest_target_minutes === minutes}
                      disabled={optimizeStatus === 'calculating'}
                      onPress={() => applyDraft({ ...draft, rest_target_minutes: minutes })}
                    />
                  ))}
                </View>

                <Text style={styles.manualLabel}>渋滞による遅れ（デモ条件）</Text>
                <View style={styles.chipWrap}>
                  {DRIVER_DELAY_OPTIONS.map((minutes) => (
                    <MiniChip
                      key={minutes}
                      testID={`delay-${minutes}`}
                      label={minutes === 0 ? '遅れなし' : `+${minutes}分`}
                      selected={draft.traffic_delay_minutes === minutes}
                      disabled={optimizeStatus === 'calculating'}
                      onPress={() => applyDraft({ ...draft, traffic_delay_minutes: minutes })}
                    />
                  ))}
                </View>

                <Text style={styles.manualLabel}>駐車場の空き状況（デモ条件）</Text>
                {(['A', 'B', 'C'] as StopId[]).map((stopId) => (
                  <View key={stopId} style={styles.parkingRow}>
                    <Text style={styles.parkingRowLabel}>{stopId}地点</Text>
                    <View style={styles.parkingChips}>
                      {PARKING_STATUS_OPTIONS.map((option) => (
                        <MiniChip
                          key={option.value}
                          testID={`parking-${stopId}-${option.value}`}
                          label={option.label}
                          selected={draft.parking[stopId] === option.value}
                          disabled={optimizeStatus === 'calculating'}
                          onPress={() =>
                            applyDraft({
                              ...draft,
                              parking: { ...draft.parking, [stopId]: option.value as ParkingStatus },
                            })
                          }
                        />
                      ))}
                    </View>
                  </View>
                ))}

                <Text style={styles.manualLabel}>納品期限（到着予定の確認用）</Text>
                <View style={styles.chipWrap}>
                  {DRIVER_DEADLINE_OPTIONS.map((time) => (
                    <MiniChip
                      key={time ?? 'none'}
                      testID={`deadline-${time ?? 'none'}`}
                      label={time ?? '指定なし'}
                      selected={draft.arrival_deadline === time}
                      disabled={optimizeStatus === 'calculating'}
                      onPress={() => applyDraft({ ...draft, arrival_deadline: time })}
                    />
                  ))}
                </View>

                <View style={{ marginTop: 16, gap: 8 }}>
                  <Btn
                    testID="optimize-button"
                    label={optimizeStatus === 'calculating' ? '計算中…' : 'この条件で計算'}
                    onPress={handleOptimizePress}
                    disabled={optimizeStatus === 'calculating'}
                  />
                  <Btn
                    testID="reset-auto-button"
                    label="自動設定に戻して計算"
                    variant="secondary"
                    onPress={handleResetAuto}
                    disabled={optimizeStatus === 'calculating'}
                  />
                </View>
              </Card>
            ) : null}

            <Text style={styles.appFootnote}>
              表示しているデータはすべて合成データです。実際の交通情報・駐車場の満空・法令の判断には使えません。
              眠気があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
            </Text>
          </>
        ) : (
          <>
            <View style={styles.appHeader}>
              <View style={{ flex: 1 }}>
                <Eyebrow>DRIVER ・ 実績</Eyebrow>
                <Text style={styles.appTitle}>休憩の記録</Text>
              </View>
              <Badge label="DEMO" tone="neutral" />
            </View>

            <View style={styles.sourceBar}>
              <View style={styles.sourceDot} />
              <Text style={styles.sourceText}>きょうの休憩予定を確認し、実績を記録します</Text>
            </View>

            {historyError ? (
              <View style={{ marginBottom: 12 }}>
                <Hint tone="danger">{historyError}</Hint>
              </View>
            ) : null}

            {recordPlan ? (
              <Card style={styles.recordCard}>
                {recordPlan.rest_record ? (
                  <>
                    <View style={styles.successHead}>
                      <View style={styles.successMark}>
                        <Text style={styles.successMarkText}>✓</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Badge label="記録済み" tone="accent" />
                        <Text style={styles.successTitle}>休憩を記録しました</Text>
                      </View>
                    </View>
                    <Text style={styles.successPlan}>
                      {recordPlan.stop_name} ・ {recordPlan.rest_minutes}分
                    </Text>
                    <Text style={styles.successText}>
                      実績{' '}
                      {formatClockRange(
                        recordPlan.rest_record.service_date,
                        recordPlan.rest_record.actual_start_at,
                        recordPlan.rest_record.actual_end_at,
                      )}
                      （{recordPlan.rest_record.rest_minutes}分）
                    </Text>
                    <Text style={styles.successText}>
                      駐車場：{feedbackLabel(recordPlan.rest_record.parking_feedback)} ・ 記録方法：
                      {recordPlan.rest_record.recorded_via === 'vehicle_sensor'
                        ? '車両センサー（モック）'
                        : '手入力'}
                    </Text>
                  </>
                ) : (
                  <>
                    <View style={styles.recordHead}>
                      <View style={{ flex: 1 }}>
                        <Eyebrow>確定済みの休憩計画</Eyebrow>
                        <Text style={styles.stopTitle}>{recordPlan.stop_name}</Text>
                      </View>
                      <Badge label="記録待ち" tone="accent" />
                    </View>
                    <Text style={styles.recordPlanLine}>
                      予定{' '}
                      {formatRestWindow(
                        recordPlan.service_date,
                        recordPlan.rest_start_at,
                        recordPlan.rest_end_at,
                        recordPlan.rest_start_time,
                        recordPlan.rest_end_time,
                      )}
                      （{recordPlan.rest_minutes}分） ・ 到着予定{' '}
                      {formatAbsoluteShort(recordPlan.service_date, recordPlan.estimated_arrival_at)}
                    </Text>
                    <Text style={styles.recordPlanMeta}>
                      出発 {formatAbsoluteShort(recordPlan.service_date, recordPlan.departure_at)}
                      {recordPlan.vehicle ? ` ・ ${recordPlan.vehicle.plate_number}` : ''}
                    </Text>

                    <DriverRestMap selectedStop={recordPlan.selected_stop} startTime={recordPlan.rest_start_time}
                      endTime={recordPlan.rest_end_time} restMinutes={recordPlan.rest_minutes} />

                    <View
                      style={[
                        styles.sensorBox,
                        vehicleMatchesPlan && styles.sensorBoxReady,
                      ]}
                    >
                      <View style={styles.sensorHead}>
                        <View style={styles.sensorTitleRow}>
                          <View
                            style={[
                              styles.sensorDot,
                              vehicleMatchesPlan && styles.sensorDotOn,
                            ]}
                          />
                          <Text style={styles.sensorTitle}>車両センサー（モック）</Text>
                        </View>
                        {detectedRest ? <Badge label="PブレーキON" tone="accent" /> : null}
                      </View>

                      {vehicleError ? (
                        <Hint tone="danger">{vehicleError}</Hint>
                      ) : detectedRest ? (
                        <>
                          <Text style={styles.sensorText}>
                            {vehicleMatchesPlan
                              ? `${detectedRest.stop_name}で ${detectedRest.start_time}〜${detectedRest.end_time} の停車を検知しました。`
                              : `車両は${detectedRest.stop_name}で停車中です。この計画の休憩地点とは異なります。`}
                          </Text>
                          <Text style={styles.sensorSub}>
                            駐車場観測：{sensorParkingLabel(detectedRest.parking_feedback)}
                            {vehicle?.telemetry.parked_since
                              ? ` ・ ${vehicle.telemetry.parked_since} から停車`
                              : ''}
                          </Text>
                        </>
                      ) : (
                        <Text style={styles.sensorText}>
                          停車の検知データはまだありません。手入力で記録できます。
                        </Text>
                      )}

                      {vehicleMatchesPlan && detectedRest ? (
                        <Btn
                          testID="sensor-record-button"
                          label={restSaving ? '記録中…' : 'センサー検知で記録する'}
                          onPress={() => void handleSensorRecord()}
                          disabled={restSaving}
                          style={{ marginTop: 12 }}
                        />
                      ) : null}
                    </View>

                    <Pressable
                      testID="manual-record-toggle"
                      accessibilityRole="button"
                      onPress={() =>
                        manualRecordOpen ? setManualRecordOpen(false) : openManualRecord(recordPlan)
                      }
                      style={styles.manualToggle}
                    >
                      <Text style={styles.manualToggleText}>
                        {manualRecordOpen ? '手入力フォームを閉じる' : '手入力で記録する'}
                      </Text>
                      <Text style={styles.manualToggleArrow}>
                        {manualRecordOpen ? '▲' : '▼'}
                      </Text>
                    </Pressable>

                    {manualRecordOpen ? (
                      <View style={styles.manualForm}>
                        <Pressable
                          testID="parked-checkbox"
                          onPress={() => setParkedConfirmed((value) => !value)}
                          style={styles.checkRow}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: parkedConfirmed }}
                        >
                          <View style={[styles.checkbox, parkedConfirmed && styles.checkboxOn]}>
                            {parkedConfirmed ? <Text style={styles.checkboxMark}>✓</Text> : null}
                          </View>
                          <Text style={styles.checkLabel}>駐車できたことを確認しました</Text>
                        </Pressable>

                        <View style={styles.manualRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fieldLabel}>休憩開始</Text>
                            <TextInput
                              testID="actual-start-input"
                              value={actualStart}
                              onChangeText={setActualStart}
                              placeholder="08:50"
                              maxLength={5}
                              style={styles.input}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.fieldLabel}>休憩終了</Text>
                            <TextInput
                              testID="actual-end-input"
                              value={actualEnd}
                              onChangeText={setActualEnd}
                              placeholder="09:50"
                              maxLength={5}
                              style={styles.input}
                            />
                          </View>
                        </View>
                        <Text style={styles.inputHint}>
                          日付をまたぐ休憩は、終了時刻を開始時刻より前にすると翌日として記録されます（例: 23:50〜00:50）。
                          夜間運行で翌日0時以降に開始する場合は、そのままの時刻で記録できます。
                        </Text>

                        <Text style={styles.fieldLabel}>駐車場はどうでしたか？</Text>
                        <View style={styles.chipWrap}>
                          {(
                            [
                              { value: 'available', label: '空いていた' },
                              { value: 'full', label: '満車だった' },
                              { value: 'unknown', label: 'わからない' },
                            ] as { value: ParkingFeedback; label: string }[]
                          ).map((option) => (
                            <MiniChip
                              key={option.value}
                              testID={`feedback-${option.value}`}
                              label={option.label}
                              selected={feedback === option.value}
                              disabled={restSaving}
                              onPress={() => setFeedback(option.value)}
                            />
                          ))}
                        </View>

                        <Btn
                          testID="save-rest-button"
                          label={restSaving ? '記録中…' : '実績を記録する'}
                          variant="secondary"
                          onPress={() => void handleManualRecord()}
                          disabled={restSaving}
                          style={{ marginTop: 14 }}
                        />
                      </View>
                    ) : null}

                    {restError ? (
                      <View style={{ marginTop: 10 }}>
                        <Hint tone="danger">{restError}</Hint>
                      </View>
                    ) : null}
                  </>
                )}
              </Card>
            ) : (
              <Card>
                <Text style={styles.emptyText}>
                  確定済みの計画はまだありません。「きょうの運行」で休憩計画を確定してください。
                </Text>
                <Btn
                  label="きょうの運行へ"
                  variant="secondary"
                  onPress={() => switchTab('trip')}
                  style={{ marginTop: 12 }}
                />
              </Card>
            )}

            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>これまでの記録</Text>
              <Pressable
                onPress={() => void loadHistory()}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.refreshText}>更新</Text>
              </Pressable>
            </View>

            {history === null ? (
              <Text style={styles.emptyText}>読み込み中…</Text>
            ) : historyPlans.length === 0 ? (
              <Text style={styles.emptyText}>まだ計画はありません。</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {historyPlans.map((plan) => {
                  const selected = recordPlan?.id === plan.id;
                  return (
                    <View
                      key={plan.id}
                      style={[styles.historyCard, selected && styles.historyCardSelected]}
                    >
                      <View style={styles.historyHead}>
                        <Text style={styles.historyTitle}>
                          {plan.stop_name} ・ {plan.rest_minutes}分
                        </Text>
                        <Badge
                          label={plan.rest_record ? '記録済み' : '予定'}
                          tone={plan.rest_record ? 'accent' : 'neutral'}
                        />
                      </View>
                      <Text style={styles.historySub}>
                        出発 {formatAbsoluteShort(plan.service_date, plan.departure_at)} ・ 休憩{' '}
                        {formatRestWindow(
                          plan.service_date,
                          plan.rest_start_at,
                          plan.rest_end_at,
                          plan.rest_start_time,
                          plan.rest_end_time,
                        )}{' '}
                        ・ 到着予定 {formatAbsoluteShort(plan.service_date, plan.estimated_arrival_at)}
                      </Text>
                      {plan.rest_record ? (
                        <Text style={styles.historySub}>
                          実績{' '}
                          {formatClockRange(
                            plan.rest_record.service_date,
                            plan.rest_record.actual_start_at,
                            plan.rest_record.actual_end_at,
                          )}
                          （{plan.rest_record.rest_minutes}分） ・ 駐車場{' '}
                          {feedbackLabel(plan.rest_record.parking_feedback)} ・
                          {plan.rest_record.recorded_via === 'vehicle_sensor'
                            ? '車両センサー'
                            : '手入力'}
                        </Text>
                      ) : null}
                      <Text style={styles.historyMeta}>
                        {formatTimestamp(plan.created_at)}
                        {plan.vehicle ? ` ・ ${plan.vehicle.plate_number}` : ''}
                      </Text>
                      {!selected ? (
                        <Pressable
                          testID={`history-plan-${plan.id}`}
                          onPress={() => selectPlan(plan)}
                          accessibilityRole="button"
                          hitSlop={6}
                          style={{ marginTop: 8, alignSelf: 'flex-start' }}
                        >
                          <Text style={styles.linkText}>
                            {plan.rest_record ? 'この計画を表示する' : 'この計画の実績を記録する'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}

            <Text style={styles.appFootnote}>
              睡眠・体調データは端末内だけで扱い、ここでの記録や運行管理者画面には表示しません。
              表示しているデータはすべて合成データです。
            </Text>
          </>
        )}
        </View></Animated.View>
      </ScrollView>

      <View style={styles.tabBar}>
        <Pressable
          testID="tab-trip"
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'trip' }}
          onPress={() => switchTab('trip')}
          style={styles.tabItem}
        >
          <View style={[styles.tabIndicator, tab === 'trip' && styles.tabIndicatorActive]} />
          <Text style={[styles.tabLabel, tab === 'trip' && styles.tabLabelActive]}>きょうの運行</Text>
        </Pressable>
        <Pressable
          testID="tab-record"
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === 'record' }}
          onPress={() => switchTab('record')}
          style={styles.tabItem}
        >
          <View style={[styles.tabIndicator, tab === 'record' && styles.tabIndicatorActive]} />
          <Text style={[styles.tabLabel, tab === 'record' && styles.tabLabelActive]}>記録</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  journeySaved: { fontSize: 12, lineHeight: 19, color: colors.accent, paddingHorizontal: 10, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 26 },

  bootRoot: { flex: 1, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 24 },
  bootHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6 },
  bootBrand: { fontSize: 16, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  bootBrandSub: { fontSize: 10, fontWeight: '600', color: colors.faint },
  bootCenter: { flex: 1, justifyContent: 'center' },
  bootTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 33,
    letterSpacing: -0.5,
    marginTop: 8,
  },
  bootLead: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21, marginTop: 10 },
  bootList: { marginTop: 20, gap: 10 },
  bootStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  bootStepMark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootStepMarkDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  bootStepMarkActive: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  bootStepMarkText: { fontSize: 13, fontWeight: '800', color: colors.accentInk },
  bootStepPendingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lineStrong },
  bootStepLabel: { fontSize: 12.5, fontWeight: '700', color: colors.ink },
  bootStepDetail: { fontSize: 10.5, color: colors.sub, lineHeight: 15, marginTop: 2 },
  bootPrivacy: { fontSize: fontSize.caption, color: colors.faint, lineHeight: 18, marginTop: 10 },

  appHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  appTitle: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.4, marginTop: 3 },
  sourceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentLine,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  sourceDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  sourceText: { flex: 1, fontSize: 10.5, fontWeight: '700', color: colors.accent },

  infoCard: { padding: 15 },
  dispatchHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dispatchNo: { fontSize: fontSize.bodyLg, fontWeight: '800', color: colors.ink, marginTop: 3 },
  routeBlock: { marginTop: 13, gap: 0 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  routeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  routeDotGoal: { backgroundColor: colors.accent },
  routeLine: {
    width: 1,
    height: 16,
    backgroundColor: colors.accentLine,
    marginLeft: 4,
    marginVertical: 2,
  },
  routeSmall: { fontSize: 10, fontWeight: '700', color: colors.faint, letterSpacing: 0.3 },
  routePlace: { fontSize: 13.5, fontWeight: '700', color: colors.ink, marginTop: 1 },
  routeTime: { fontSize: 15, fontWeight: '800', color: colors.ink, fontFamily: monoFont },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  infoItem: { flexGrow: 1, flexBasis: 138, minWidth: 120 },
  infoItemFull: { flexBasis: '100%' },
  infoLabel: { fontSize: 10, fontWeight: '700', color: colors.faint, letterSpacing: 0.3 },
  infoValue: { fontSize: 12.5, fontWeight: '700', color: colors.ink, lineHeight: 18, marginTop: 3 },
  infoNote: { fontSize: 10.5, color: colors.sub, lineHeight: 15, marginTop: 2 },
  routeNote: { fontSize: 10.5, color: colors.faint, lineHeight: 16, marginTop: 11 },
  disclaimerInline: { fontSize: 10.5, color: colors.warn, lineHeight: 16, marginTop: 5 },

  healthStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 11,
    marginTop: 10,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { color: colors.accentInk, fontSize: 13, fontWeight: '800' },
  healthTitle: { fontSize: 12, fontWeight: '800', color: colors.ink },
  healthSub: { fontSize: 10.5, color: colors.sub, lineHeight: 15, marginTop: 2 },

  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },

  optBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 11,
    gap: 5,
    marginBottom: 10,
  },
  optOk: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  optDirty: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
  optProgress: { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
  optWarn: { backgroundColor: colors.warnSoft, borderColor: colors.warnLine },
  optHead: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  optCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optCheckText: { fontSize: 11, fontWeight: '800', color: colors.accentInk, marginTop: -1 },
  optTitle: { fontSize: 12.5, fontWeight: '800', color: colors.accent },
  optDirtyTitle: { fontSize: 12.5, fontWeight: '800', color: colors.ink },
  optSummary: { fontSize: 11.5, fontWeight: '800', color: colors.ink, lineHeight: 17 },
  optFormula: { fontSize: 10.5, color: colors.sub, lineHeight: 16 },
  optText: { fontSize: 11.5, color: colors.sub, lineHeight: 17 },
  optReason: { fontSize: 10.5, color: colors.sub, lineHeight: 16 },

  proposalCard: { padding: 15, position: 'relative' },
  previousNote: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: 9,
    marginBottom: 8,
  },
  previousNoteText: { fontSize: 10, fontWeight: '700', color: colors.sub },
  proposalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stopTitle: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.4, marginTop: 3 },
  timeTable: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 11,
    backgroundColor: colors.bg,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 10,
  },
  timeLabel: { width: 58, fontSize: 10.5, fontWeight: '700', color: colors.faint, paddingTop: 2 },
  timeValue: { flex: 1, fontSize: 14.5, fontWeight: '700', color: colors.ink, lineHeight: 20 },
  timeSub: { fontSize: 10.5, color: colors.faint, marginTop: 1 },
  warnTitle: { fontSize: 12.5, fontWeight: '700', color: colors.warn, marginBottom: 3 },
  warnText: { fontSize: 11.5, color: colors.warn, lineHeight: 17 },
  savedBox: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 13,
  },
  savedText: { fontSize: 12.5, fontWeight: '700', color: colors.ink, marginTop: 7, lineHeight: 18 },
  saveDisabledNote: { fontSize: 10.5, color: colors.faint, textAlign: 'center', marginTop: 6 },
  calculatingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(248,247,242,0.9)',
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    zIndex: 5,
  },
  overlayTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  overlayText: { fontSize: 11.5, color: colors.sub },

  manualToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  manualToggleText: { fontSize: 12.5, fontWeight: '700', color: colors.accent },
  manualToggleArrow: { fontSize: 10, color: colors.accent },
  manualCard: { padding: 14 },
  manualCardTitle: { fontSize: 13, fontWeight: '800', color: colors.ink },
  manualCardNote: { fontSize: 10.5, color: colors.sub, lineHeight: 16, marginTop: 4 },
  manualLabel: { fontSize: 11, fontWeight: '700', color: colors.sub, marginTop: 12, marginBottom: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    minHeight: 32,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  miniChipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  miniChipText: { fontSize: 11.5, fontWeight: '600', color: colors.ink },
  miniChipTextSelected: { color: colors.accentInk },
  disabled: { opacity: 0.45 },
  parkingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  parkingRowLabel: { width: 40, fontSize: 11, fontWeight: '700', color: colors.sub },
  parkingChips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },

  recordCard: { padding: 15 },
  recordHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  recordPlanLine: { fontSize: 12.5, color: colors.ink, lineHeight: 19, marginTop: 8 },
  recordPlanMeta: { fontSize: 10.5, color: colors.faint, lineHeight: 16, marginTop: 3 },
  sensorBox: {
    marginTop: 13,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 11,
  },
  sensorBoxReady: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  sensorHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sensorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  sensorDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lineStrong },
  sensorDotOn: { backgroundColor: colors.accent },
  sensorTitle: { fontSize: 11, fontWeight: '800', color: colors.ink },
  sensorText: { fontSize: 12, color: colors.ink, lineHeight: 18, marginTop: 7, fontWeight: '600' },
  sensorSub: { fontSize: 10.5, color: colors.sub, lineHeight: 16, marginTop: 3 },
  manualForm: { marginTop: 2 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 10, marginBottom: 11 },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkboxMark: { color: colors.accentInk, fontSize: 12, fontWeight: '800' },
  checkLabel: { fontSize: 12.5, fontWeight: '600', color: colors.ink },
  manualRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: colors.sub, marginBottom: 6 },
  inputHint: { fontSize: 10.5, color: colors.sub, lineHeight: 16, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.md - 2,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    color: colors.ink,
  },
  successHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  successMark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successMarkText: { color: colors.accentInk, fontSize: 15, fontWeight: '800' },
  successTitle: { fontSize: 19, fontWeight: '800', color: colors.ink, marginTop: 6 },
  successPlan: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 10 },
  successText: { fontSize: 12, color: colors.ink, lineHeight: 19, marginTop: 5 },

  emptyText: { fontSize: 12.5, color: colors.sub, lineHeight: 20 },
  refreshText: { fontSize: 11.5, fontWeight: '700', color: colors.accent },
  historyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
  },
  historyCardSelected: { borderColor: colors.accentLine, backgroundColor: colors.accentSoft },
  historyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  historyTitle: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.ink },
  historySub: { fontSize: 11, color: colors.sub, lineHeight: 17, marginTop: 3 },
  historyMeta: { fontSize: 10, color: colors.faint, marginTop: 5 },
  linkText: { fontSize: 11.5, fontWeight: '700', color: colors.accent },

  appFootnote: { fontSize: 10.5, color: colors.faint, lineHeight: 16, marginTop: 18 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    paddingBottom: 15,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingTop: 7 },
  tabIndicator: {
    width: 26,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'transparent',
    marginBottom: 5,
  },
  tabIndicatorActive: { backgroundColor: colors.accent },
  tabLabel: { fontSize: 11.5, fontWeight: '600', color: colors.faint },
  tabLabelActive: { color: colors.ink, fontWeight: '800' },
});
