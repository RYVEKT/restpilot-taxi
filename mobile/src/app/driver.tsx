import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icons';
import { RouteStrip } from '@/components/RouteStrip';
import { VehicleCard } from '@/components/VehicleCard';
import {
  Badge,
  Btn,
  Bullet,
  Callout,
  Card,
  Chip,
  ChipRow,
  DemoBanner,
  Divider,
  Eyebrow,
  FieldLabel,
  Hint,
  InsetGroup,
  InsetRow,
  ModeBadge,
  Screen,
  SectionTitle,
  SegmentedControl,
  StepProgress,
  TopNavBar,
  type StepItem,
} from '@/components/ui';
import {
  fetchEta,
  getHistory,
  getMyVehicle,
  recommend,
  recordRest,
  savePlan,
  useApiMode,
} from '@/lib/client';
import { errorMessage } from '@/lib/errors';
import { feedbackLabel, formatDuration, formatTimestamp } from '@/lib/format';
import { FREE_FLOW_MINUTES } from '@/lib/planner';
import { colors, fontSize, maxWidth, radius, space, tabularNums, touchTarget } from '@/lib/theme';
import type {
  DriverId,
  EtaInfo,
  HistoryResponse,
  ParkingFeedback,
  ParkingStatus,
  PlanRequest,
  Recommendation,
  RecordedVia,
  SavedPlan,
  VehicleInfo,
} from '@/lib/types';

const DRIVER_NAMES: Record<DriverId, string> = {
  'demo-01': 'ドライバー 01',
  'demo-02': 'ドライバー 02',
};

const MOCK_SLEEP = {
  source: 'b.ring G2（モック）',
  totalMinutes: 6 * 60 + 40,
  bedtime: '23:10',
  wakeTime: '05:50',
};

const DEPARTURE_OPTIONS = ['07:00', '08:00', '09:00', '10:00', '11:00'];
const REST_TARGET_OPTIONS = [45, 60, 75, 90];
const DEADLINE_OPTIONS: (string | null)[] = [null, '11:00', '12:00'];

export default function DriverScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const identity: DriverId = id === 'demo-02' ? 'demo-02' : 'demo-01';
  return <DriverSession key={identity} identity={identity} />;
}

function DriverSession({ identity }: { identity: DriverId }) {
  const router = useRouter();
  const mode = useApiMode();

  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<VehicleInfo | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  // 01 condition
  const [sleepMode, setSleepMode] = useState<'auto' | 'manual'>('auto');
  const [manualHours, setManualHours] = useState('');
  const [manualMinutes, setManualMinutes] = useState('');
  const [condition, setCondition] = useState<'ok' | 'concern' | null>(null);

  // 02 trip inputs
  const [departure, setDeparture] = useState('08:00');
  const [restTarget, setRestTarget] = useState(60);
  const [advance, setAdvance] = useState(0);
  const [parkingB, setParkingB] = useState<ParkingStatus>('available');
  const [scenarioDelay, setScenarioDelay] = useState(0);
  const [delayMode, setDelayMode] = useState<'scenario' | 'live'>('scenario');
  const [eta, setEta] = useState<EtaInfo | null>(null);
  const [etaLoading, setEtaLoading] = useState(false);
  const [etaError, setEtaError] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<string | null>(null);

  // 03 recommendation + saved plan
  const [reco, setReco] = useState<Recommendation | null>(null);
  const [recoError, setRecoError] = useState<string | null>(null);
  const [recoLoading, setRecoLoading] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [savedPlan, setSavedPlan] = useState<SavedPlan | null>(null);

  // 04 rest record
  const [parkedConfirmed, setParkedConfirmed] = useState(false);
  const [actualStart, setActualStart] = useState('');
  const [actualEnd, setActualEnd] = useState('');
  const [feedback, setFeedback] = useState<ParkingFeedback>('available');
  const [restRecordedVia, setRestRecordedVia] = useState<RecordedVia>('manual');
  const [restError, setRestError] = useState<string | null>(null);
  const [restSaving, setRestSaving] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const data = await getHistory(identity);
      setHistory(data);
      setHistoryError(null);
    } catch (err) {
      setHistoryError(errorMessage(err));
    }
  }, [identity]);

  const loadVehicle = useCallback(async () => {
    try {
      const data = await getMyVehicle(identity);
      setVehicle(data);
      setVehicleError(null);
    } catch (err) {
      setVehicleError(errorMessage(err));
    }
  }, [identity]);

  useEffect(() => {
    // 初回・アカウント切替時の取得。状態更新は非同期リクエスト完了後に行う。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadHistory();
    void loadVehicle();
  }, [loadHistory, loadVehicle]);

  const effectiveDelay = delayMode === 'live' && eta ? eta.delay_minutes : scenarioDelay;

  function resetPlan() {
    setReco(null);
    setRecoError(null);
    setSavedPlan(null);
    setRestError(null);
    setParkedConfirmed(false);
    setActualStart('');
    setActualEnd('');
    setRestRecordedVia('manual');
  }

  function buildRequest(): PlanRequest {
    return {
      departure_time: departure,
      rest_target_minutes: restTarget,
      advance_minutes: advance,
      traffic_delay_minutes: effectiveDelay,
      parking: { A: 'available', B: parkingB, C: 'available' },
      arrival_deadline: deadline,
    };
  }

  async function handleFetchEta() {
    setEtaError(null);
    setEtaLoading(true);
    try {
      const result = await fetchEta(scenarioDelay);
      setEta(result);
      setDelayMode('live');
      resetPlan();
    } catch (err) {
      setEtaError(errorMessage(err));
    } finally {
      setEtaLoading(false);
    }
  }

  async function handleRecommend() {
    resetPlan();
    setRecoLoading(true);
    try {
      const rec = await recommend(identity, buildRequest());
      setReco(rec);
    } catch (err) {
      setRecoError(errorMessage(err));
    } finally {
      setRecoLoading(false);
    }
  }

  async function handleSavePlan() {
    if (!reco || reco.outcome !== 'ok') return;
    setSavingPlan(true);
    setRecoError(null);
    try {
      const plan = await savePlan(identity, buildRequest());
      setSavedPlan(plan);
      setActualStart(plan.rest_start_time);
      setActualEnd(plan.rest_end_time);
      setParkedConfirmed(false);
      setFeedback('available');
      setRestRecordedVia('manual');
      setRestError(null);
      void loadHistory();
    } catch (err) {
      setRecoError(errorMessage(err));
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleRecordRest() {
    if (!savedPlan) return;
    setRestSaving(true);
    setRestError(null);
    try {
      const updated = await recordRest(identity, {
        plan_id: savedPlan.id,
        parked_confirmed: parkedConfirmed,
        actual_start_time: actualStart.trim(),
        actual_end_time: actualEnd.trim(),
        parking_feedback: feedback,
        recorded_via: restRecordedVia,
      });
      setSavedPlan(updated);
      void loadHistory();
    } catch (err) {
      setRestError(errorMessage(err));
    } finally {
      setRestSaving(false);
    }
  }

  function startRecordingFromHistory(plan: SavedPlan) {
    setSavedPlan(plan);
    setActualStart(plan.rest_start_time);
    setActualEnd(plan.rest_end_time);
    setParkedConfirmed(false);
    setFeedback('available');
    setRestRecordedVia('manual');
    setRestError(null);
  }

  function applyVehicleEvidence() {
    if (!savedPlan || !vehicle) return;
    const detected = vehicle.telemetry.rest_detected;
    if (!detected || detected.stop_id !== savedPlan.selected_stop) return;
    setParkedConfirmed(true);
    setActualStart(detected.start_time);
    setActualEnd(detected.end_time);
    setFeedback(detected.parking_feedback);
    setRestRecordedVia('vehicle_sensor');
    setRestError(null);
  }

  const manualTotal = (() => {
    if (manualHours.trim() === '' && manualMinutes.trim() === '') return null;
    const hours = Number(manualHours) || 0;
    const minutes = Number(manualMinutes) || 0;
    return Math.max(0, Math.min(23, hours)) * 60 + Math.max(0, Math.min(59, minutes));
  })();

  const sleepBig =
    sleepMode === 'auto'
      ? formatDuration(MOCK_SLEEP.totalMinutes)
      : manualTotal === null
        ? '未入力'
        : formatDuration(manualTotal);
  const historySectionIndex = savedPlan ? '05' : '04';

  const detectedRest = savedPlan ? vehicle?.telemetry.rest_detected : null;
  const vehicleMatchesPlan =
    savedPlan !== null &&
    detectedRest !== null &&
    detectedRest !== undefined &&
    detectedRest.stop_id === savedPlan.selected_stop;

  const steps: StepItem[] = [
    {
      id: 'condition',
      label: '体調確認',
      status: condition === 'ok' ? 'done' : condition === 'concern' ? 'blocked' : 'active',
    },
    {
      id: 'trip',
      label: '運行条件',
      status:
        condition !== 'ok' ? 'upcoming' : reco !== null || savedPlan !== null ? 'done' : 'active',
    },
    {
      id: 'reco',
      label: '休憩提案',
      status:
        condition !== 'ok'
          ? 'upcoming'
          : savedPlan !== null
            ? 'done'
            : reco !== null
              ? 'active'
              : 'upcoming',
    },
    {
      id: 'record',
      label: '実績記録',
      status: savedPlan?.rest_record ? 'done' : savedPlan ? 'active' : 'upcoming',
    },
  ];

  return (
    <Screen width={maxWidth.driver}>
      <TopNavBar
        backLabel="ホーム"
        onBack={() => router.replace('/')}
        right={
          <>
            <DemoBanner />
            <ModeBadge mode={mode} />
          </>
        }
      />

      <View style={styles.pageHead}>
        <Eyebrow>DRIVER</Eyebrow>
        <Text style={styles.pageTitle}>{DRIVER_NAMES[identity]}</Text>
        <Text style={styles.pageSubtitle}>きょうの休憩を、無理なく計画する。</Text>
      </View>

      <StepProgress steps={steps} />

      <VehicleCard vehicle={vehicle} error={vehicleError} />

      {/* 01 condition */}
      <SectionTitle index="01" title="コンディション" subtitle="出発前の睡眠と体調を確認" />
      <Card>
        <View style={styles.sleepHeader}>
          <View style={styles.sleepIconBox}>
            <Icon name="moon" size={20} color={colors.accent} strokeWidth={2.1} />
          </View>
          <View style={{ flex: 1 }}>
            <Eyebrow>きょうの睡眠</Eyebrow>
            <Text style={styles.sleepBig}>{sleepBig}</Text>
            <Text style={styles.sleepSub}>
              {sleepMode === 'auto'
                ? `就寝 ${MOCK_SLEEP.bedtime} ・ 起床 ${MOCK_SLEEP.wakeTime}`
                : '手入力（任意）'}
            </Text>
          </View>
          <Badge label={sleepMode === 'auto' ? MOCK_SLEEP.source : '手入力'} tone="neutral" />
        </View>

        <View style={{ marginTop: 16 }}>
          <SegmentedControl
            value={sleepMode}
            onChange={setSleepMode}
            options={[
              { label: '自動取得（モック）', value: 'auto' },
              { label: '手入力', value: 'manual' },
            ]}
          />
        </View>

        {sleepMode === 'manual' ? (
          <View style={styles.manualRow}>
            <View style={{ flex: 1 }}>
              <FieldLabel>時間</FieldLabel>
              <TextInput
                value={manualHours}
                onChangeText={setManualHours}
                keyboardType="number-pad"
                placeholder="6"
                placeholderTextColor={colors.faint}
                maxLength={2}
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel>分</FieldLabel>
              <TextInput
                value={manualMinutes}
                onChangeText={setManualMinutes}
                keyboardType="number-pad"
                placeholder="40"
                placeholderTextColor={colors.faint}
                maxLength={2}
                style={styles.input}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.privacyRow}>
          <Icon name="shield-check" size={14} color={colors.faint} strokeWidth={2} />
          <Text style={styles.privacyNote}>
            睡眠の情報はこの端末の中だけで使い、サーバーには送信しません。
          </Text>
        </View>

        <Divider />

        <FieldLabel required>出発前の体調チェック</FieldLabel>
        <Text style={styles.conditionQuestion}>眠気や体調に不安はありますか？</Text>

        <View style={styles.conditionGrid}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: condition === 'ok' }}
            onPress={() => {
              setCondition('ok');
              resetPlan();
            }}
            style={({ pressed }) => [
              styles.conditionOption,
              condition === 'ok' && styles.conditionOptionOk,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={[
                styles.conditionOptionIcon,
                condition === 'ok' && { backgroundColor: colors.accent },
              ]}
            >
              <Icon
                name="check"
                size={16}
                color={condition === 'ok' ? colors.accentInk : colors.sub}
                strokeWidth={2.6}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.conditionOptionTitle,
                  condition === 'ok' && { color: colors.accentOnSoft },
                ]}
              >
                問題ない
              </Text>
              <Text style={styles.conditionOptionSub}>運行条件へ進む</Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: condition === 'concern' }}
            onPress={() => {
              setCondition('concern');
              resetPlan();
            }}
            style={({ pressed }) => [
              styles.conditionOption,
              condition === 'concern' && styles.conditionOptionConcern,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={[
                styles.conditionOptionIcon,
                condition === 'concern' && { backgroundColor: colors.danger },
              ]}
            >
              <Icon
                name="alert-triangle"
                size={15}
                color={condition === 'concern' ? colors.surface : colors.sub}
                strokeWidth={2.4}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.conditionOptionTitle,
                  condition === 'concern' && { color: colors.dangerOnSoft },
                ]}
              >
                不安がある
              </Text>
              <Text style={styles.conditionOptionSub}>安全確保を優先</Text>
            </View>
          </Pressable>
        </View>

        {condition === null ? (
          <View style={{ marginTop: 12 }}>
            <Hint>選択してください。確認できるまで計画は作成できません。</Hint>
          </View>
        ) : null}
        {condition === 'concern' ? (
          <Callout
            tone="danger"
            title="運転よりも安全確保を優先してください"
            style={{ marginTop: 14 }}
          >
            眠気や体調に不安があるときは出発計画を作成できません。無理に運転を続けず、安全な場所で休憩してください。
          </Callout>
        ) : null}
      </Card>

      {condition === null ? (
        <>
          <SectionTitle index="02" title="運行条件" />
          <Card tone="muted" style={styles.lockedCard}>
            <View style={styles.lockedRow}>
              <Icon name="info" size={18} color={colors.faint} strokeWidth={2.2} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.lockedTitle}>体調チェック後に進めます</Text>
                <Text style={styles.lockedText}>
                  「問題ない」を選ぶと、運行条件の入力と休憩の提案ができます。
                </Text>
              </View>
            </View>
          </Card>
        </>
      ) : null}

      {condition === 'ok' ? (
        <>
          {/* 02 trip inputs */}
          <SectionTitle index="02" title="運行条件" subtitle="出発時刻・休憩目標・納品期限を設定" />
          <Card>
            <FieldLabel>出発時刻</FieldLabel>
            <ChipRow>
              {DEPARTURE_OPTIONS.map((time) => (
                <Chip
                  key={time}
                  label={time}
                  selected={departure === time}
                  onPress={() => {
                    setDeparture(time);
                    resetPlan();
                  }}
                />
              ))}
            </ChipRow>

            <View style={{ height: space.xl }} />
            <FieldLabel>目標の休憩時間</FieldLabel>
            <ChipRow>
              {REST_TARGET_OPTIONS.map((minutes) => (
                <Chip
                  key={minutes}
                  label={`${minutes}分`}
                  selected={restTarget === minutes}
                  onPress={() => {
                    setRestTarget(minutes);
                    resetPlan();
                  }}
                />
              ))}
            </ChipRow>

            <View style={{ height: space.xl }} />
            <FieldLabel>早めの休憩（予約）</FieldLabel>
            <ChipRow>
              <Chip
                label="なし"
                selected={advance === 0}
                onPress={() => {
                  setAdvance(0);
                  resetPlan();
                }}
              />
              <Chip
                label="30分早め"
                selected={advance === 30}
                onPress={() => {
                  setAdvance(30);
                  resetPlan();
                }}
              />
            </ChipRow>

            <View style={{ height: space.xl }} />
            <FieldLabel>納品期限（到着予定の確認用）</FieldLabel>
            <ChipRow>
              {DEADLINE_OPTIONS.map((time) => (
                <Chip
                  key={time ?? 'none'}
                  label={time ?? 'なし'}
                  selected={deadline === time}
                  onPress={() => {
                    setDeadline(time);
                    resetPlan();
                  }}
                />
              ))}
            </ChipRow>

            <View style={styles.routeNoteBox}>
              <Icon name="route" size={15} color={colors.sub} strokeWidth={2} />
              <Text style={styles.routeNote}>
                デモ区間：東京 → 静岡（休憩なし {FREE_FLOW_MINUTES}分） ・ 停車候補 A / B / C
              </Text>
            </View>
          </Card>

          <View style={{ height: space.md }} />

          <Card tone="muted">
            <View style={styles.scenarioHead}>
              <View style={styles.scenarioTitleRow}>
                <Icon name="sliders" size={15} color={colors.sub} strokeWidth={2.2} />
                <Eyebrow>実験用シナリオ</Eyebrow>
              </View>
              <Badge label="デモ条件" tone="neutral" />
            </View>

            <View style={{ height: space.md }} />
            <FieldLabel>B地点の駐車場</FieldLabel>
            <ChipRow>
              <Chip
                label="空きあり"
                selected={parkingB === 'available'}
                onPress={() => {
                  setParkingB('available');
                  resetPlan();
                }}
              />
              <Chip
                label="空き不明"
                selected={parkingB === 'uncertain'}
                onPress={() => {
                  setParkingB('uncertain');
                  resetPlan();
                }}
              />
              <Chip
                label="満車"
                selected={parkingB === 'full'}
                onPress={() => {
                  setParkingB('full');
                  resetPlan();
                }}
              />
            </ChipRow>

            <View style={{ height: space.xl }} />
            <FieldLabel>渋滞による遅れ（シナリオ）</FieldLabel>
            <ChipRow>
              {[0, 11, 20].map((minutes) => (
                <Chip
                  key={minutes}
                  label={minutes === 0 ? '遅れなし' : `+${minutes}分`}
                  selected={delayMode === 'scenario' && scenarioDelay === minutes}
                  onPress={() => {
                    setScenarioDelay(minutes);
                    setDelayMode('scenario');
                    resetPlan();
                  }}
                />
              ))}
            </ChipRow>

            <View style={styles.etaRow}>
              <Btn
                label={etaLoading ? '取得中…' : '渋滞情報を取得'}
                variant="secondary"
                icon="refresh-cw"
                compact
                onPress={() => void handleFetchEta()}
                disabled={etaLoading}
              />
              {eta ? (
                <View style={styles.etaResult}>
                  <Badge
                    label={eta.is_mock ? 'モック（合成データ）' : `実データ ・ ${eta.provider}`}
                    tone={eta.is_mock ? 'neutral' : 'accent'}
                  />
                  <Text style={styles.etaText}>
                    遅れ {eta.delay_minutes}分 ・ 所要 {eta.traffic_minutes}分
                    {delayMode === 'live' ? '（適用中）' : ''}
                  </Text>
                </View>
              ) : null}
            </View>
            {etaError ? (
              <View style={{ marginTop: 10 }}>
                <Hint tone="danger">{etaError}</Hint>
              </View>
            ) : null}
            {eta ? <Text style={styles.etaNote}>{eta.note}</Text> : null}

            <Pressable
              onPress={() => void Linking.openURL('https://ihighway.jp/')}
              hitSlop={8}
              accessibilityRole="link"
              style={({ pressed }) => [styles.externalLinkRow, pressed && { opacity: 0.72 }]}
            >
              <Text style={styles.externalLinkText}>NEXCO中日本の渋滞情報（外部サイト）</Text>
              <Icon name="external-link" size={14} color={colors.accent} strokeWidth={2.2} />
            </Pressable>
          </Card>

          {/* 03 recommendation */}
          <SectionTitle index="03" title="休憩の提案" subtitle="条件に基づく最適な停車候補" />
          <Card>
            {!reco ? (
              <>
                <Text style={styles.emptyText}>
                  条件を確認して「休憩を提案する」を押してください。候補は A・B・C の3地点（デモ）です。
                </Text>
                {recoError ? (
                  <View style={{ marginTop: 10 }}>
                    <Hint tone="danger">{recoError}</Hint>
                  </View>
                ) : null}
                <Btn
                  testID="recommend-button"
                  label={recoLoading ? '計算中…' : '休憩を提案する'}
                  icon="route"
                  onPress={() => void handleRecommend()}
                  disabled={recoLoading}
                  style={{ marginTop: 18 }}
                />
              </>
            ) : reco.outcome === 'ok' ? (
              <>
                <View style={styles.recoHead}>
                  <View style={styles.recoIconBox}>
                    <Icon name="map-pin" size={20} color={colors.accent} strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Eyebrow>おすすめの休憩</Eyebrow>
                    <Text style={styles.recoTitle}>{reco.stop_name}</Text>
                  </View>
                  <Badge label="駐車場 空き確認済み" tone="accent" icon="check" />
                </View>

                <RouteStrip selectedStop={reco.selected_stop} />

                <InsetGroup style={{ marginTop: 16 }}>
                  <InsetRow
                    label="休憩"
                    value={`${reco.rest_start_time} 〜 ${reco.rest_end_time}`}
                    sub={`${reco.rest_minutes}分`}
                    tone="accent"
                  />
                  <InsetRow label="到着予定" value={reco.estimated_arrival_time} />
                  <InsetRow
                    label="出発"
                    value={`${reco.departure_time}${reco.delay_minutes > 0 ? ` ・ 渋滞遅れ +${reco.delay_minutes}分` : ''}`}
                    last
                  />
                </InsetGroup>

                {reco.delivery_conflict ? (
                  <Callout
                    tone="warn"
                    title="納品期限を過ぎる見込みです"
                    style={{ marginTop: 14 }}
                  >
                    休憩時間は削らず、出発時刻の見直しを検討してください。
                  </Callout>
                ) : null}

                <View style={{ marginTop: 18, gap: 10 }}>
                  {reco.reasons.slice(0, 2).map((reason, index) => (
                    <Bullet key={index}>{reason}</Bullet>
                  ))}
                </View>

                <Divider />
                <Eyebrow>ほかの候補</Eyebrow>
                <View style={{ marginTop: 12, gap: 10 }}>
                  {reco.alternatives
                    .filter((alt) => alt.status !== 'selected')
                    .map((alt) => (
                      <View key={alt.stop_id} style={styles.altRow}>
                        <Badge
                          label={`${alt.stop_id}地点`}
                          tone={alt.status === 'feasible' ? 'accent' : 'neutral'}
                        />
                        <Text style={styles.altReason}>{alt.reason}</Text>
                      </View>
                    ))}
                </View>

                {recoError ? (
                  <View style={{ marginTop: 12 }}>
                    <Hint tone="danger">{recoError}</Hint>
                  </View>
                ) : null}

                {savedPlan ? (
                  <Callout tone="accent" title="計画を保存しました" style={{ marginTop: 18 }}>
                    {savedPlan.stop_name} ・ {savedPlan.rest_minutes}分（
                    {savedPlan.rest_start_time}〜{savedPlan.rest_end_time}）{'\n'}
                    車両 {savedPlan.vehicle?.plate_number ?? '未紐付け'} ・ 下の「実績の記録」に進んでください。
                  </Callout>
                ) : (
                  <Btn
                    testID="save-plan-button"
                    label={savingPlan ? '保存中…' : 'この休憩で計画する'}
                    icon="check"
                    onPress={() => void handleSavePlan()}
                    disabled={savingPlan}
                    style={{ marginTop: 20 }}
                  />
                )}
              </>
            ) : (
              <>
                <Callout tone="warn" title="この条件では休憩地を選べません">
                  {reco.message}
                </Callout>
                <View style={{ gap: 10, marginTop: 16 }}>
                  {reco.reasons.map((reason, index) => (
                    <Bullet key={index}>{reason}</Bullet>
                  ))}
                </View>
                <Divider />
                <Eyebrow>候補ごとの判定</Eyebrow>
                <View style={{ marginTop: 12, gap: 10 }}>
                  {reco.alternatives.map((alt) => (
                    <View key={alt.stop_id} style={styles.altRow}>
                      <Badge label={`${alt.stop_id}地点`} tone="neutral" />
                      <Text style={styles.altReason}>{alt.reason}</Text>
                    </View>
                  ))}
                </View>
                <Btn
                  label="条件を変えてもう一度"
                  variant="secondary"
                  icon="rotate-ccw"
                  onPress={resetPlan}
                  style={{ marginTop: 18 }}
                />
              </>
            )}
          </Card>
        </>
      ) : null}

      {/* 04 rest record */}
      {savedPlan ? (
        <>
          <SectionTitle index="04" title="実績の記録" subtitle="駐車確認と休憩実績を登録" />
          <Card>
            {savedPlan.rest_record ? (
              <>
                <View style={styles.successHead}>
                  <View style={styles.successMark}>
                    <Icon name="check" size={20} color={colors.accentInk} strokeWidth={2.8} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Badge label="記録済み" tone="accent" />
                    <Text style={styles.successTitle}>休憩を記録しました</Text>
                  </View>
                </View>
                <InsetGroup style={{ marginTop: 16 }}>
                  <InsetRow
                    label="休憩実績"
                    value={`${savedPlan.rest_record.actual_start_time} 〜 ${savedPlan.rest_record.actual_end_time}`}
                    sub={`${savedPlan.rest_record.rest_minutes}分`}
                    tone="accent"
                  />
                  <InsetRow
                    label="駐車場"
                    value={feedbackLabel(savedPlan.rest_record.parking_feedback)}
                  />
                  <InsetRow
                    label="記録方法"
                    value={
                      savedPlan.rest_record.recorded_via === 'vehicle_sensor'
                        ? '車両センサー'
                        : '手入力'
                    }
                    last
                  />
                </InsetGroup>
              </>
            ) : (
              <>
                <Text style={styles.emptyText}>
                  駐車できたら、実際の休憩を記録します。予定：{savedPlan.rest_start_time}〜
                  {savedPlan.rest_end_time}（{savedPlan.rest_minutes}分）
                </Text>

                {detectedRest ? (
                  <View style={[styles.vehicleSync, vehicleMatchesPlan && styles.vehicleSyncReady]}>
                    <View style={styles.vehicleSyncHead}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={styles.vehicleSyncLabelRow}>
                          <Icon name="radio" size={14} color={colors.accent} strokeWidth={2.2} />
                          <Eyebrow>車両センサーからの候補</Eyebrow>
                        </View>
                        <Text style={styles.vehicleSyncText}>
                          {vehicleMatchesPlan
                            ? `${detectedRest.stop_name}で ${detectedRest.start_time}〜${detectedRest.end_time} の停車を検知しました。`
                            : `車両は${detectedRest.stop_name}で停車中です。この計画の休憩地点とは異なります。`}
                        </Text>
                      </View>
                      <Badge label="PブレーキON" tone="accent" />
                    </View>
                    {vehicleMatchesPlan ? (
                      <Btn
                        testID="vehicle-autofill-button"
                        label="この記録を反映する"
                        variant="tonal"
                        icon="check"
                        compact
                        onPress={applyVehicleEvidence}
                        style={{ marginTop: 12 }}
                      />
                    ) : null}
                  </View>
                ) : null}

                <Pressable
                  testID="parked-checkbox"
                  onPress={() =>
                    setParkedConfirmed((value) => {
                      const next = !value;
                      if (!next) setRestRecordedVia('manual');
                      return next;
                    })
                  }
                  style={({ pressed }) => [
                    styles.checkRow,
                    parkedConfirmed && styles.checkRowActive,
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: parkedConfirmed }}
                >
                  <View style={[styles.checkbox, parkedConfirmed && styles.checkboxOn]}>
                    {parkedConfirmed ? (
                      <Icon name="check" size={14} color={colors.accentInk} strokeWidth={3} />
                    ) : null}
                  </View>
                  <Text style={styles.checkLabel}>駐車できたことを確認しました</Text>
                </Pressable>

                <View style={styles.manualRow}>
                  <View style={{ flex: 1 }}>
                    <FieldLabel>休憩開始</FieldLabel>
                    <TextInput
                      value={actualStart}
                      onChangeText={(value) => {
                        setActualStart(value);
                        setRestRecordedVia('manual');
                      }}
                      placeholder="08:50"
                      placeholderTextColor={colors.faint}
                      maxLength={5}
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FieldLabel>休憩終了</FieldLabel>
                    <TextInput
                      value={actualEnd}
                      onChangeText={(value) => {
                        setActualEnd(value);
                        setRestRecordedVia('manual');
                      }}
                      placeholder="09:50"
                      placeholderTextColor={colors.faint}
                      maxLength={5}
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={{ height: space.lg }} />
                <FieldLabel>駐車場はどうでしたか？</FieldLabel>
                <ChipRow>
                  <Chip
                    label="空いていた"
                    selected={feedback === 'available'}
                    onPress={() => {
                      setFeedback('available');
                      setRestRecordedVia('manual');
                    }}
                  />
                  <Chip
                    label="満車だった"
                    selected={feedback === 'full'}
                    onPress={() => {
                      setFeedback('full');
                      setRestRecordedVia('manual');
                    }}
                  />
                  <Chip
                    label="わからない"
                    selected={feedback === 'unknown'}
                    onPress={() => {
                      setFeedback('unknown');
                      setRestRecordedVia('manual');
                    }}
                  />
                </ChipRow>

                {restRecordedVia === 'vehicle_sensor' ? (
                  <View style={{ marginTop: 12 }}>
                    <Badge label="車両センサーの記録を反映中" tone="accent" icon="radio" />
                  </View>
                ) : null}

                {restError ? (
                  <View style={{ marginTop: 12 }}>
                    <Hint tone="danger">{restError}</Hint>
                  </View>
                ) : null}

                <Btn
                  testID="save-rest-button"
                  label={restSaving ? '記録中…' : '実績を記録する'}
                  icon="check"
                  onPress={() => void handleRecordRest()}
                  disabled={restSaving}
                  style={{ marginTop: 18 }}
                />
              </>
            )}
          </Card>
        </>
      ) : null}

      {/* history */}
      <SectionTitle
        index={historySectionIndex}
        title="これまでの記録"
        right={
          <Btn
            label="更新"
            variant="ghost"
            icon="refresh-cw"
            compact
            onPress={() => void loadHistory()}
          />
        }
      />
      <Card>
        {historyError ? (
          <Hint tone="danger">{historyError}</Hint>
        ) : history === null ? (
          <Text style={styles.emptyText}>読み込み中…</Text>
        ) : history.plans.length === 0 ? (
          <Text style={styles.emptyText}>まだ計画はありません。</Text>
        ) : (
          <View style={{ gap: 16 }}>
            {history.plans.map((plan, index) => (
              <View
                key={plan.id}
                style={[
                  index > 0 && {
                    borderTopWidth: 1,
                    borderTopColor: colors.line,
                    paddingTop: 16,
                  },
                ]}
              >
                <View style={styles.historyHead}>
                  <Text style={styles.historyTitle}>
                    {plan.stop_name} ・ {plan.rest_minutes}分
                  </Text>
                  <Badge
                    label={plan.rest_record ? '記録済み' : '予定'}
                    tone={plan.rest_record ? 'accent' : 'info'}
                    dot
                  />
                </View>
                <Text style={styles.historySub}>
                  出発 {plan.departure_time} ・ 休憩 {plan.rest_start_time}〜{plan.rest_end_time} ・
                  到着予定 {plan.estimated_arrival_time}
                </Text>
                {plan.rest_record ? (
                  <Text style={styles.historySub}>
                    実績 {plan.rest_record.actual_start_time}〜{plan.rest_record.actual_end_time}（
                    {plan.rest_record.rest_minutes}分） ・ 駐車場{' '}
                    {feedbackLabel(plan.rest_record.parking_feedback)} ・
                    {plan.rest_record.recorded_via === 'vehicle_sensor' ? '車両センサー' : '手入力'}
                  </Text>
                ) : (
                  <Btn
                    label="この計画の実績を記録する"
                    variant="tonal"
                    compact
                    onPress={() => startRecordingFromHistory(plan)}
                    style={{ alignSelf: 'flex-start', marginTop: 10 }}
                  />
                )}
                <Text style={styles.historyMeta}>
                  {formatTimestamp(plan.created_at)}
                  {plan.vehicle ? ` ・ ${plan.vehicle.plate_number}` : ''}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Text style={styles.footnote}>
        眠気があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageHead: { marginBottom: space.lg },
  pageTitle: {
    fontSize: fontSize.hero,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.7,
    marginTop: 6,
  },
  pageSubtitle: { fontSize: fontSize.body, color: colors.sub, marginTop: 5, lineHeight: 24 },

  sleepHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  sleepIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sleepBig: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 4,
    letterSpacing: -0.7,
    ...tabularNums,
  },
  sleepSub: { fontSize: fontSize.small, color: colors.sub, marginTop: 3 },

  manualRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: fontSize.body,
    fontWeight: '600',
    color: colors.ink,
    ...tabularNums,
  },

  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: 14,
  },
  privacyNote: { flex: 1, fontSize: fontSize.caption, color: colors.faint, lineHeight: 19 },

  conditionQuestion: {
    fontSize: fontSize.bodyLg,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: 14,
    letterSpacing: -0.2,
  },
  conditionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  conditionOption: {
    flexGrow: 1,
    flexBasis: 200,
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.lineInteractive,
    backgroundColor: colors.surface,
  },
  conditionOptionOk: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  conditionOptionConcern: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
  },
  conditionOptionIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conditionOptionTitle: {
    fontSize: fontSize.body,
    fontWeight: '800',
    color: colors.ink,
  },
  conditionOptionSub: {
    fontSize: fontSize.caption,
    color: colors.sub,
    marginTop: 2,
  },

  lockedCard: { paddingVertical: 18 },
  lockedRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  lockedTitle: { fontSize: fontSize.body, fontWeight: '700', color: colors.ink },
  lockedText: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },

  routeNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  routeNote: { flex: 1, fontSize: fontSize.caption, color: colors.sub, lineHeight: 19 },

  scenarioHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scenarioTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, flexWrap: 'wrap' },
  etaResult: { flex: 1, minWidth: 160, gap: 6 },
  etaText: { fontSize: fontSize.small, color: colors.ink, fontWeight: '700', ...tabularNums },
  etaNote: { fontSize: fontSize.caption, color: colors.sub, marginTop: 10, lineHeight: 19 },

  externalLinkRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  externalLinkText: {
    fontSize: fontSize.small,
    fontWeight: '700',
    color: colors.accent,
    textDecorationLine: 'underline',
  },

  emptyText: { fontSize: fontSize.body, color: colors.sub, lineHeight: 25 },

  recoHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 4 },
  recoIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recoTitle: {
    fontSize: fontSize.h2,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 3,
    letterSpacing: -0.4,
  },
  altRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  altReason: { flex: 1, fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },

  successHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  successMark: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: fontSize.h2, fontWeight: '800', color: colors.ink },

  vehicleSync: {
    marginTop: 16,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 15,
  },
  vehicleSyncReady: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  vehicleSyncHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  vehicleSyncLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vehicleSyncText: { fontSize: fontSize.small, color: colors.ink, lineHeight: 21, fontWeight: '600' },

  checkRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surfaceLow,
  },
  checkRowActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkLabel: { flex: 1, fontSize: fontSize.body, fontWeight: '700', color: colors.ink },

  historyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  historyTitle: { flex: 1, fontSize: fontSize.body, fontWeight: '800', color: colors.ink },
  historySub: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21, marginTop: 2, ...tabularNums },
  historyMeta: { fontSize: fontSize.caption, color: colors.faint, marginTop: 8 },

  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 20,
    marginTop: space.xxl,
  },
});
