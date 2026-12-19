import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { JourneyFrame } from '@/components/DriverJourneyControls';
import { TripPanel } from './TripPanel';
import { DriverRestMap } from '@/components/DriverRestMap';
import { Badge, BrandMark, Btn, Eyebrow, Hint } from '@/components/ui';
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
import { feedbackLabel } from '@/lib/format';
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

export type JourneyPlaybackSource = {
  rec: Recommendation;
  ready: boolean;
  saved: boolean;
  tripActive: boolean;
  record: string;
};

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

function BootStep({ label, detail, state }: { label: string; detail: string; state: BootState }) {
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
        <Text style={[styles.bootStepLabel, state === 'pending' && { color: colors.faint }]}>{label}</Text>
        <Text style={styles.bootStepDetail}>{detail}</Text>
      </View>
    </View>
  );
}

function WarningBox({ title, children }: { title: string; children: string }) {
  return (
    <View style={styles.warnBox}>
      <Text style={styles.warnTitle}>{title}</Text>
      <Text style={styles.warnText}>{children}</Text>
    </View>
  );
}

function sensorParkingLabel(feedback: ParkingFeedback): string {
  if (feedback === 'available') return '空きあり';
  if (feedback === 'full') return '満車';
  return '空き不明';
}

export function DriverApp({
  frame,
  onJourneySourceChange,
  onJourneyPause,
  onJourneyReset,
  onJourneySaved,
  onAdvance,
}: {
  frame: JourneyFrame;
  onJourneySourceChange: (source: JourneyPlaybackSource | null) => void;
  onJourneyPause: () => void;
  onJourneyReset: () => void;
  onAdvance: () => void;
  onJourneySaved: () => void;
}) {
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const [stage, setStage] = useState<Stage>('boarding');
  const [healthConnected, setHealthConnected] = useState(false);
  const [tab, setTab] = useState<Tab>('trip');

  const [draft, setDraft] = useState<PlanRequest>(DEFAULT_DRIVER_REQUEST);
  const [activeRequest, setActiveRequest] = useState<PlanRequest>(DEFAULT_DRIVER_REQUEST);
  const [activeRec, setActiveRec] = useState<Recommendation>(() => recommendPlan(DEFAULT_DRIVER_REQUEST));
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

  const planSavedForActive = planMatchesRecommendation(selectedPlan, activeRec);
  const journeySource = useMemo<JourneyPlaybackSource | null>(
    () =>
      stage === 'ready'
        ? {
            rec: activeRec,
            ready: optimizeStatus === 'optimized',
            saved: planSavedForActive,
            tripActive: tab === 'trip',
            record: selectedPlan?.rest_record
              ? selectedPlan.rest_record.actual_start_time + '〜' + selectedPlan.rest_record.actual_end_time
              : '未記録',
          }
        : null,
    [stage, activeRec, optimizeStatus, planSavedForActive, tab, selectedPlan],
  );
  useEffect(() => {
    onJourneySourceChange(journeySource);
  }, [journeySource, onJourneySourceChange]);

  function switchTab(next: Tab) {
    onJourneyPause();
    setManualOpen(false);
    setTab(next);
  }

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
    onJourneyPause();
    setDraft(next);
    setReplanRec(null);
    setFreshlyOptimized(false);
    setPlanError(null);
    setOptimizeStatus(requestsEqual(next, activeRequest) ? 'optimized' : 'dirty');
  }

  function runOptimize(requested: PlanRequest) {
    if (optimizeStatus === 'calculating') return;
    onJourneyPause();
    setManualOpen(false);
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
        onJourneyReset();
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
      onJourneySaved();
      setTab('trip');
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
  const recordPlanIndex = recordPlan ? historyPlans.findIndex((plan) => plan.id === recordPlan.id) : -1;
  const recordPlanPosition = recordPlanIndex >= 0 ? recordPlanIndex : 0;
  const detectedRest = vehicle?.telemetry.rest_detected ?? null;
  const vehicleMatchesPlan = Boolean(recordPlan && detectedRest && detectedRest.stop_id === recordPlan.selected_stop);

  function stepRecordPlan(delta: number) {
    if (historyPlans.length === 0) return;
    const current = recordPlanIndex >= 0 ? recordPlanIndex : 0;
    const next = (current + delta + historyPlans.length) % historyPlans.length;
    selectPlan(historyPlans[next]);
  }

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

  async function advanceTrip() {
    if (!selectedPlan || restSaving) return;
    if (frame.phase === 'rested' && !selectedPlan.rest_record) {
      setRestSaving(true);
      setRestError(null);
      try {
        const updated = await recordRest(DEMO_DRIVER_ID, {
          plan_id: selectedPlan.id,
          parked_confirmed: true,
          actual_start_time: selectedPlan.rest_start_time,
          actual_end_time: frame.clock,
          parking_feedback: 'available',
          recorded_via: 'manual',
        });
        setSelectedPlan(updated);
        void loadHistory();
      } catch (err) {
        setRestError('休憩の保存に失敗しました。記録タブで確認してください。' + errorMessage(err));
      } finally {
        setRestSaving(false);
      }
    }
    onAdvance();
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
            <Text style={styles.bootBrandSub}>ドライバー端末</Text>
          </View>
        </View>

        {stage === 'boarding' ? (
          <>
            <View style={styles.bootCenter}>
              <Eyebrow>DRIVER APP</Eyebrow>
              <Text style={styles.bootTitle}>乗務を開始して、{'\n'}きょうの休憩を計画する。</Text>
              <Text style={styles.bootLead}>
                乗務開始を押すと、ヘルスデバイス（モック）と接続し、配車システム（モック）から本日の運行を取得して、休憩地点を自動で最適化します。
              </Text>
              <View style={styles.bootList}>
                <BootStep state="pending" label="ヘルスデバイスと接続" detail="睡眠・体調はこの端末内だけで扱います" />
                <BootStep state="pending" label="配車システムから運行を取得" detail="区間・出発時刻・車両・納品期限・法定休憩" />
                <BootStep state="pending" label="休憩地点を自動で最適化" detail="渋滞と駐車場の空き状況から提案" />
              </View>
            </View>
            <Btn testID="start-shift-button" label="乗務を開始する" onPress={handleStartShift} style={{ marginTop: 12 }} />
            <Text style={styles.bootPrivacy}>{DEMO_HEALTH_DEVICE.privacyNote}</Text>
          </>
        ) : (
          <View style={styles.bootCenter}>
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
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {tab === 'trip' ? (
        planSavedForActive ? (
          <View style={styles.screen}>
            <View style={styles.header}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Eyebrow>DRIVER ・ {frame.label}</Eyebrow>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {frame.phase === 'arrived' ? '岐阜羽島IC に到着' :
                    frame.phase === 'resumed' ? '岐阜羽島IC まで ' + frame.remainingKm + ' km' :
                    activeRec.stop_name?.split('（')[0] + ' で休憩'}
                </Text>
              </View>
              <Badge label={frame.clock} tone="accent" />
            </View>

            <DriverRestMap
              compact
              selectedStop={activeRec.selected_stop}
              startTime={activeRec.rest_start_time}
              endTime={activeRec.rest_end_time}
              restMinutes={activeRec.rest_minutes}
              current={optimizeStatus === 'optimized'}
              journey={frame}
              style={styles.confirmedMap}
            />

            <TripPanel frame={frame} rec={activeRec} advance={advanceTrip}
              saving={restSaving} error={restError} />
            <View style={styles.confirmedCard}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.confirmedStop} numberOfLines={1}>
                  岐阜羽島IC ・ 残り {frame.remainingKm} km
                </Text>
                <Text style={styles.confirmedMeta} numberOfLines={1}>
                  休憩{' '}
                  {formatRestWindow(
                    activeRec.service_date,
                    activeRec.rest_start_at,
                    activeRec.rest_end_at,
                    activeRec.rest_start_time,
                    activeRec.rest_end_time,
                  )}{' '}
                  ・ {activeRec.rest_minutes}分
                </Text>
                <Text style={styles.confirmedMeta} numberOfLines={1}>
                  {frame.phase === 'arrived' ? '到着' : '到着予定'} {formatAbsoluteShort(activeRec.service_date, activeRec.estimated_arrival_at)}
                  {activeRec.compliance && activeRec.compliance.status !== 'compliant'
                    ? activeRec.compliance.status === 'exception_required'
                      ? ' ・ 連続運転4時間超（例外）'
                      : ' ・ 連続運転4時間30分超（違反）'
                    : ''}
                </Text>
              </View>
              <Btn
                testID="go-record-button"
                label="記録へ"
                compact
                onPress={() => switchTab('record')}
              />
            </View>
            <Text style={styles.insideNote}>地図・距離・温度・CO₂ はデモ値です</Text>
          </View>
        ) : (
          <View style={[styles.screen, narrow && styles.screenNarrow]}>
            <View style={[styles.header, narrow && styles.headerNarrow]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Eyebrow>DRIVER ・ きょうの運行</Eyebrow>
                <Text style={styles.headerTitle}>運行番号 {DEMO_ASSIGNMENT.dispatchNumber}</Text>
              </View>
              <Badge label="DEMO" tone="neutral" />
            </View>

            <View style={[styles.routeSummary, narrow && styles.routeSummaryNarrow]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.routeMiniLabel}>出発 {DEMO_ASSIGNMENT.departureTime}</Text>
                <Text style={styles.routeMiniPlace} numberOfLines={1}>
                  {DEMO_ASSIGNMENT.origin}
                </Text>
              </View>
              <Text style={styles.routeArrow}>→</Text>
              <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                <Text style={styles.routeMiniLabel}>期限 {DEMO_ASSIGNMENT.deliveryDeadline}</Text>
                <Text style={styles.routeMiniPlace} numberOfLines={1}>
                  {DEMO_ASSIGNMENT.destination}
                </Text>
              </View>
            </View>

            <View style={styles.planBody}>
              {optimizeStatus === 'calculating' ? (
                <View style={styles.centerCard} testID="driver-calculating-overlay">
                  <ActivityIndicator color={colors.accent} />
                  <Text style={styles.centerTitle}>計算中…</Text>
                  <Text style={styles.centerText}>渋滞と駐車場の空き状況から休憩地点を最適化しています</Text>
                </View>
              ) : (
                <View style={[styles.recoCard, narrow && styles.recoCardNarrow]}>
                  {optimizeStatus === 'replan' ? (
                    <>
                      <View style={styles.recoHead}>
                        <View style={{ flex: 1 }}>
                          <Eyebrow>休憩計画</Eyebrow>
                          <Text style={styles.stopTitle}>条件の見直しが必要</Text>
                        </View>
                        <Badge label="replan" tone="warn" />
                      </View>
                      <WarningBox title="この条件では休憩地点を選べません">
                        {replanRec?.message ?? '条件を変更して再計算してください。'}
                      </WarningBox>
                      {(replanRec?.reasons ?? []).slice(0, 2).map((reason) => (
                        <Text key={reason} style={styles.reason} numberOfLines={2}>
                          ・{reason}
                        </Text>
                      ))}
                      <Text style={styles.previousLine} numberOfLines={2}>
                        前回の有効な提案: {activeRec.stop_name}・
                        {formatRestWindow(
                          activeRec.service_date,
                          activeRec.rest_start_at,
                          activeRec.rest_end_at,
                          activeRec.rest_start_time,
                          activeRec.rest_end_time,
                        )}
                      </Text>
                    </>
                  ) : (
                    <>
                      <View style={styles.recoHead}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Eyebrow>おすすめの休憩</Eyebrow>
                          <Text style={[styles.stopTitle, narrow && styles.stopTitleNarrow]} numberOfLines={1}>
                            {activeRec.stop_name}
                          </Text>
                        </View>
                        <Badge
                          label={optimizeStatus === 'dirty' ? '前回の提案' : '自動最適化'}
                          tone={optimizeStatus === 'dirty' ? 'neutral' : 'accent'}
                        />
                      </View>

                      {optimizeStatus === 'dirty' ? (
                        <WarningBox title="条件が変わりました">
                          「この条件で再計算」を押すと休憩地点とルートを更新します。
                        </WarningBox>
                      ) : (
                        <Text style={styles.optState}>
                          {freshlyOptimized ? '最適化しました' : '最適化済み'}
                        </Text>
                      )}

                      <View style={[styles.timeStrip, narrow && styles.timeStripNarrow]}>
                        <View style={styles.timeCol}>
                          <Text style={styles.timeLabel}>休憩</Text>
                          <Text style={styles.timeValue} numberOfLines={1}>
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
                        <View style={styles.timeDivider} />
                        <View style={styles.timeCol}>
                          <Text style={styles.timeLabel}>到着予定</Text>
                          <Text style={styles.timeValue} numberOfLines={1}>
                            {formatAbsoluteShort(activeRec.service_date, activeRec.estimated_arrival_at)}
                          </Text>
                          <Text style={styles.timeSub} numberOfLines={1}>
                            出発 {formatAbsoluteShort(activeRec.service_date, activeRec.departure_at)}
                            {activeRec.delay_minutes > 0 ? ` ・ +${activeRec.delay_minutes}分` : ''}
                          </Text>
                        </View>
                      </View>

                      {activeRec.delivery_conflict ? (
                        <WarningBox title="納品期限を過ぎる見込みです">
                          休憩時間は削らず、出発時刻の見直しを検討してください。
                        </WarningBox>
                      ) : null}

                      {activeRec.compliance && activeRec.compliance.status !== 'compliant' ? (
                        <WarningBox
                          title={
                            activeRec.compliance.status === 'exception_required'
                              ? '連続運転時間が4時間を超えます（例外扱い）'
                              : '連続運転時間が改善基準告示の上限を超えます'
                          }
                        >
                          {activeRec.compliance.note}
                        </WarningBox>
                      ) : null}

                      {optimizeStatus !== 'dirty' ? (
                        <>
                          <View style={styles.reasons}>
                            {activeRec.reasons.slice(0, narrow ? 1 : 2).map((reason, index) => (
                              <Text key={index} style={styles.reason} numberOfLines={2}>
                                ・{reason}
                              </Text>
                            ))}
                          </View>

                          {narrow ? null : (
                            <Text style={styles.optFormula} numberOfLines={1}>
                              目標{activeRequest.rest_target_minutes}分 − 早め{activeRequest.advance_minutes}分 − 渋滞
                              {activeRequest.traffic_delay_minutes}分 = 出発後{thresholdMinutes(activeRequest)}分以内
                            </Text>
                          )}
                        </>
                      ) : null}
                    </>
                  )}

                  {planError ? <Hint tone="danger">{planError}</Hint> : null}

                  <View style={styles.recoFooter}>
                    {optimizeStatus === 'dirty' ? (
                      <Btn
                        testID="recalculate-button"
                        label="この条件で再計算"
                        onPress={handleOptimizePress}
                        disabled={savingPlan}
                      />
                    ) : null}
                    <Btn
                      testID="save-plan-button"
                      label={savingPlan ? '確定中…' : 'この休憩で計画を確定する'}
                      onPress={() => void handleSavePlan()}
                      disabled={optimizeStatus !== 'optimized' || savingPlan}
                    />
                    <Pressable
                      testID="manual-edit-toggle"
                      accessibilityRole="button"
                      onPress={() => setManualOpen(true)}
                      style={styles.manualToggle}
                    >
                      <Text style={styles.manualToggleText}>条件を変更する（出発・渋滞・駐車場）</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {manualOpen ? (
                <View style={styles.sheet} testID="manual-edit-sheet">
                  <View style={styles.sheetHead}>
                    <Text style={styles.sheetTitle}>条件を変更</Text>
                    <Pressable
                      testID="manual-edit-close"
                      accessibilityRole="button"
                      onPress={() => setManualOpen(false)}
                      style={styles.sheetClose}
                    >
                      <Text style={styles.sheetCloseText}>閉じる ×</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.sheetNote}>初期値は配車システム（モック）から取得。</Text>

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>出発時刻</Text>
                    <View style={styles.chipWrap}>
                      {DRIVER_DEPARTURE_OPTIONS.map((time) => (
                        <MiniChip
                          key={time}
                          testID={`departure-${time}`}
                          label={time}
                          selected={draft.departure_time === time}
                          onPress={() => applyDraft({ ...draft, departure_time: time })}
                        />
                      ))}
                    </View>
                  </View>

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>目標の休憩時間（デモ値）</Text>
                    <View style={styles.chipWrap}>
                      {DRIVER_REST_TARGET_OPTIONS.map((minutes) => (
                        <MiniChip
                          key={minutes}
                          testID={`target-${minutes}`}
                          label={`${minutes}分`}
                          selected={draft.rest_target_minutes === minutes}
                          onPress={() => applyDraft({ ...draft, rest_target_minutes: minutes })}
                        />
                      ))}
                    </View>
                  </View>

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>渋滞による遅れ</Text>
                    <View style={styles.chipWrap}>
                      {DRIVER_DELAY_OPTIONS.map((minutes) => (
                        <MiniChip
                          key={minutes}
                          testID={`delay-${minutes}`}
                          label={minutes === 0 ? '遅れなし' : `+${minutes}分`}
                          selected={draft.traffic_delay_minutes === minutes}
                          onPress={() => applyDraft({ ...draft, traffic_delay_minutes: minutes })}
                        />
                      ))}
                    </View>
                  </View>

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>駐車場の空き（デモ条件）</Text>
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
                  </View>

                  <View style={styles.sheetSection}>
                    <Text style={styles.sheetLabel}>納品期限</Text>
                    <View style={styles.chipWrap}>
                      {DRIVER_DEADLINE_OPTIONS.map((time) => (
                        <MiniChip
                          key={time ?? 'none'}
                          testID={`deadline-${time ?? 'none'}`}
                          label={time ?? '指定なし'}
                          selected={draft.arrival_deadline === time}
                          onPress={() => applyDraft({ ...draft, arrival_deadline: time })}
                        />
                      ))}
                    </View>
                  </View>

                  <View style={styles.sheetFooter}>
                    <Btn
                      testID="optimize-button"
                      label={optimizeStatus === 'calculating' ? '計算中…' : 'この条件で計算'}
                      compact
                      style={styles.sheetPrimary}
                      onPress={handleOptimizePress}
                      disabled={optimizeStatus === 'calculating'}
                    />
                    <Btn
                      testID="reset-auto-button"
                      label="初期値に戻す"
                      variant="secondary"
                      compact
                      style={styles.sheetSecondary}
                      onPress={handleResetAuto}
                      disabled={optimizeStatus === 'calculating'}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        )
      ) : (
        <View style={styles.screen}>
          <View style={styles.header}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Eyebrow>DRIVER ・ 実績</Eyebrow>
              <Text style={styles.headerTitle}>休憩の記録</Text>
            </View>
            <Badge label="DEMO" tone="neutral" />
          </View>

          {historyError ? <Hint tone="danger">{historyError}</Hint> : null}

          {historyPlans.length > 0 ? (
            <View style={styles.historyNav}>
              <Pressable
                testID="history-prev"
                accessibilityRole="button"
                accessibilityLabel="前の計画"
                onPress={() => stepRecordPlan(-1)}
                style={styles.historyArrow}
              >
                <Text style={styles.historyArrowText}>‹</Text>
              </Pressable>
              <Text style={styles.historyNavText}>
                計画 {recordPlanPosition + 1} / {historyPlans.length}
              </Text>
              <Pressable
                testID="history-next"
                accessibilityRole="button"
                accessibilityLabel="次の計画"
                onPress={() => stepRecordPlan(1)}
                style={styles.historyArrow}
              >
                <Text style={styles.historyArrowText}>›</Text>
              </Pressable>
              <Pressable
                testID="history-refresh"
                accessibilityRole="button"
                onPress={() => void loadHistory()}
                style={styles.historyRefresh}
              >
                <Text style={styles.historyRefreshText}>更新</Text>
              </Pressable>
            </View>
          ) : null}

          {recordPlan ? (
            <View
              style={styles.recordCard}
              testID={`history-plan-${recordPlan.id}`}
            >
              {recordPlan.rest_record ? (
                <>
                  <View style={styles.successHead}>
                    <View style={styles.successMark}>
                      <Text style={styles.successMarkText}>✓</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Badge label="記録済み" tone="accent" />
                      <Text style={styles.successTitle}>休憩を記録しました</Text>
                    </View>
                  </View>
                  <Text style={styles.successPlan} numberOfLines={1}>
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
                  {historyPlans.length > 1 ? (
                    <Text style={styles.recordHint}>左右の矢印で他の計画を確認できます。</Text>
                  ) : null}
                </>
              ) : (
                <>
                  <View style={styles.recordHead}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Eyebrow>確定済みの休憩計画</Eyebrow>
                      <Text style={styles.recordStop} numberOfLines={1}>
                        {recordPlan.stop_name}
                      </Text>
                    </View>
                    <Badge label="記録待ち" tone="accent" />
                  </View>
                  <Text style={styles.recordPlanLine} numberOfLines={2}>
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
                      <Text style={styles.inputHint} numberOfLines={2}>
                        日付をまたぐ休憩は、終了時刻を開始時刻より前にすると翌日として記録されます（例: 23:50〜00:50）。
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
                      {restError ? <Hint tone="danger">{restError}</Hint> : null}
                      <Btn
                        testID="save-rest-button"
                        label={restSaving ? '記録中…' : '実績を記録する'}
                        onPress={() => void handleManualRecord()}
                        disabled={restSaving}
                        style={{ marginTop: 4 }}
                      />
                    </View>
                  ) : (
                    <>
                      <View
                        style={[
                          styles.sensorBox,
                          vehicleMatchesPlan && styles.sensorBoxReady,
                        ]}
                      >
                        <View style={styles.sensorHead}>
                          <View style={styles.sensorTitleRow}>
                            <View style={[styles.sensorDot, vehicleMatchesPlan && styles.sensorDotOn]} />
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
                      </View>

                      {vehicleMatchesPlan && detectedRest ? (
                        <Btn
                          testID="sensor-record-button"
                          label={restSaving ? '記録中…' : 'センサー検知で記録する'}
                          onPress={() => void handleSensorRecord()}
                          disabled={restSaving}
                          style={{ marginTop: 10 }}
                        />
                      ) : null}

                      {restError ? <Hint tone="danger">{restError}</Hint> : null}
                    </>
                  )}

                  <Pressable
                    testID="manual-record-toggle"
                    accessibilityRole="button"
                    onPress={() =>
                      manualRecordOpen ? setManualRecordOpen(false) : openManualRecord(recordPlan)
                    }
                    style={styles.manualToggleRow}
                  >
                    <Text style={styles.manualToggleText}>
                      {manualRecordOpen ? '手入力フォームを閉じる' : '手入力で記録する'}
                    </Text>
                    <Text style={styles.manualToggleArrow}>{manualRecordOpen ? '▲' : '▼'}</Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : (
            <View style={styles.centerCard}>
              <Text style={styles.centerText}>
                確定済みの計画はまだありません。「きょうの運行」で休憩計画を確定してください。
              </Text>
              <Btn
                label="きょうの運行へ"
                variant="secondary"
                onPress={() => switchTab('trip')}
                style={{ marginTop: 12 }}
              />
            </View>
          )}
        </View>
      )}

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
  screen: { flex: 1, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, position: 'relative' },
  screenNarrow: { paddingHorizontal: 10, paddingTop: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  headerNarrow: { marginBottom: 6 },
  headerTitle: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: -0.4, marginTop: 2 },

  routeSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
  },
  routeSummaryNarrow: { paddingVertical: 6, marginBottom: 6 },
  routeMiniLabel: { fontSize: 10, fontWeight: '700', color: colors.faint },
  routeMiniPlace: { fontSize: 12.5, fontWeight: '800', color: colors.ink, marginTop: 1 },
  routeArrow: { fontSize: 16, fontWeight: '700', color: colors.accent },

  planBody: { flex: 1, minHeight: 0, position: 'relative' },
  recoCard: {
    flex: 1,
    minHeight: 0,
    padding: 13,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 7,
  },
  recoCardNarrow: { padding: 10, gap: 5 },
  recoHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stopTitle: { fontSize: 21, fontWeight: '800', color: colors.ink, letterSpacing: -0.4, marginTop: 2 },
  stopTitleNarrow: { fontSize: 18 },
  optState: { fontSize: 11.5, fontWeight: '800', color: colors.accent },
  optFormula: { fontSize: 10, color: colors.faint, lineHeight: 14 },
  timeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  timeStripNarrow: { paddingVertical: 6, paddingHorizontal: 8 },
  timeCol: { flex: 1, minWidth: 0 },
  timeDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.line },
  timeLabel: { fontSize: 9.5, fontWeight: '700', color: colors.faint },
  timeValue: { fontSize: 14, fontWeight: '800', color: colors.ink, marginTop: 1, fontFamily: monoFont },
  timeSub: { fontSize: 10, color: colors.sub, marginTop: 1 },
  warnBox: {
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: radius.sm,
    backgroundColor: colors.warnSoft,
    borderWidth: 1,
    borderColor: colors.warnLine,
    gap: 2,
  },
  warnTitle: { fontSize: 11.5, fontWeight: '800', color: colors.warn },
  warnText: { fontSize: 10.5, lineHeight: 15, color: colors.warn },
  reasons: { gap: 2 },
  reason: { fontSize: 10.5, lineHeight: 15, color: colors.sub },
  previousLine: { fontSize: 10.5, lineHeight: 15, color: colors.faint },
  recoFooter: { marginTop: 'auto', gap: 4 },
  manualToggle: { minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  manualToggleText: { fontSize: 11.5, fontWeight: '700', color: colors.accent },
  manualToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 2,
    marginTop: 4,
  },
  manualToggleArrow: { fontSize: 10, color: colors.accent },

  sheet: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 6,
    borderRadius: radius.lg,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 3,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  sheetClose: { minHeight: 26, paddingHorizontal: 6, justifyContent: 'center' },
  sheetCloseText: { fontSize: 11, fontWeight: '700', color: colors.accent },
  sheetNote: { fontSize: 9.5, color: colors.sub, lineHeight: 12 },
  sheetSection: { gap: 2 },
  sheetLabel: { fontSize: 10, fontWeight: '700', color: colors.sub },
  sheetFooter: { marginTop: 'auto', flexDirection: 'row', gap: 6 },
  sheetPrimary: { flex: 1.2, paddingHorizontal: 8 },
  sheetSecondary: { flex: 1, paddingHorizontal: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  miniChip: {
    minHeight: 27,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 2,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  miniChipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  miniChipText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  miniChipTextSelected: { color: colors.accentInk },
  disabled: { opacity: 0.45 },
  parkingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  parkingRowLabel: { width: 34, fontSize: 10, fontWeight: '700', color: colors.sub },
  parkingChips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 3 },

  centerCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  centerTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  centerText: { fontSize: 11.5, color: colors.sub, lineHeight: 17, textAlign: 'center' },

  confirmedMap: { flex: 1, minHeight: 0, marginTop: 8 },
  confirmedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  confirmedStop: { fontSize: 13, fontWeight: '800', color: colors.ink },
  confirmedMeta: { fontSize: 10.5, color: colors.sub, lineHeight: 15, marginTop: 1 },
  insideNote: { fontSize: 9, color: colors.faint, textAlign: 'center', marginTop: 3 },

  historyNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  historyArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  historyArrowText: { fontSize: 22, lineHeight: 24, fontWeight: '700', color: colors.accent },
  historyNavText: { flex: 1, textAlign: 'center', fontSize: 11.5, fontWeight: '800', color: colors.ink },
  historyRefresh: { minHeight: 34, paddingHorizontal: 8, justifyContent: 'center' },
  historyRefreshText: { fontSize: 11, fontWeight: '700', color: colors.accent },

  recordCard: {
    flex: 1,
    minHeight: 0,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  recordHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  recordStop: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 2 },
  recordPlanLine: { fontSize: 11, color: colors.ink, lineHeight: 16 },
  recordHint: { fontSize: 10.5, color: colors.faint, marginTop: 8 },
  sensorBox: {
    marginTop: 2,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  sensorBoxReady: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  sensorHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sensorTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  sensorDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lineStrong },
  sensorDotOn: { backgroundColor: colors.accent },
  sensorTitle: { fontSize: 11, fontWeight: '800', color: colors.ink },
  sensorText: { fontSize: 11.5, color: colors.ink, lineHeight: 17, fontWeight: '600' },
  sensorSub: { fontSize: 10, color: colors.sub, lineHeight: 15 },
  manualForm: { gap: 5 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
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
  checkLabel: { fontSize: 11.5, fontWeight: '600', color: colors.ink },
  manualRow: { flexDirection: 'row', gap: 8 },
  fieldLabel: { fontSize: 10.5, fontWeight: '600', color: colors.sub, marginBottom: 3 },
  input: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
    fontSize: 13,
    color: colors.ink,
  },
  inputHint: { fontSize: 9.5, color: colors.sub, lineHeight: 13 },

  successHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  successMark: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successMarkText: { color: colors.accentInk, fontSize: 15, fontWeight: '800' },
  successTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 5 },
  successPlan: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 4 },
  successText: { fontSize: 11.5, color: colors.ink, lineHeight: 18 },

  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
    paddingBottom: 15,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingTop: 6 },
  tabIndicator: {
    width: 26,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'transparent',
    marginBottom: 4,
  },
  tabIndicatorActive: { backgroundColor: colors.accent },
  tabLabel: { fontSize: 11.5, fontWeight: '600', color: colors.faint },
  tabLabelActive: { color: colors.ink, fontWeight: '800' },

  bootRoot: { flex: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  bootHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6 },
  bootBrand: { fontSize: 16, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  bootBrandSub: { fontSize: 10, fontWeight: '600', color: colors.faint },
  bootCenter: { flex: 1, justifyContent: 'center' },
  bootTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 31,
    letterSpacing: -0.5,
    marginTop: 8,
  },
  bootLead: { fontSize: fontSize.small, color: colors.sub, lineHeight: 20, marginTop: 9 },
  bootList: { marginTop: 16, gap: 9 },
  bootStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  bootStepMark: {
    width: 25,
    height: 25,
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
  bootStepLabel: { fontSize: 12, fontWeight: '700', color: colors.ink },
  bootStepDetail: { fontSize: 10, color: colors.sub, lineHeight: 14, marginTop: 1 },
  bootPrivacy: { fontSize: fontSize.caption, color: colors.faint, lineHeight: 17, marginTop: 8 },
});
