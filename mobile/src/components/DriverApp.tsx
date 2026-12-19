import { useEffectEvent, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { JourneyFrame } from './DriverJourneyControls';
import { TripPanel } from './TripPanel';
import { DriverRestMap } from './DriverRestMap';
import { Badge, BrandMark, Btn, Eyebrow, Hint } from '@/components/ui';
import { recordRest, savePlan } from '@/lib/client';
import { DEMO_ASSIGNMENT, DEMO_DRIVER_ID, DEMO_HEALTH_DEVICE } from '@/lib/driverDemo';
import { formatDuration } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { colors, fontSize, radius } from '@/lib/theme';
import type { Scenario, TripRecommendation } from '@/lib/tripScenario';
import { beginScenario, localRecordRest } from '@/lib/offline';
import type { PlanRequest, SavedPlan } from '@/lib/types';

const stages = ['boarding', 'health', 'dispatch', 'optimizing', 'ready'] as const;
type BootState = 'pending' | 'active' | 'done';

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


export function DriverApp({ autoplay, takeOver, replay, scenario, frame, request, rec, plan, onPlan, onAdvance, onFinish, saving, setSaving }: {
  autoplay: boolean;
  takeOver: () => void;
  replay: () => void;
  frame: JourneyFrame;
  request: PlanRequest;
  rec: TripRecommendation;
  scenario: Scenario | null;
  plan: SavedPlan | null;
  onPlan: (saved: SavedPlan) => void;
  onAdvance: () => void;
  onFinish: () => void;
  saving: boolean;
  setSaving: (saving: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const stage = stages[step];
  const healthConnected = step > 1;
  const [error, setError] = useState<string | null>(null);
  const stop = rec.stop_name?.split('（')[0] ?? '休憩地点';
  const warning = rec.compliance?.status !== 'compliant' ? rec.compliance : null;
  const { phase } = frame;
  const minutesLeft = Math.ceil(frame.total - frame.minute);
  const remaining = minutesLeft >= 60 ? formatDuration(minutesLeft) : minutesLeft + '分';
  const afterRest = phase === 'resumed' || phase === 'arrived';

  useEffect(() => {
    if (stage === 'boarding' || stage === 'ready') return;
    const timer = setTimeout(() => setStep(step + 1), 700);
    return () => clearTimeout(timer);
  }, [step, stage]);

  async function depart() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      onPlan(scenario ? beginScenario(DEMO_DRIVER_ID, rec) : await savePlan(DEMO_DRIVER_ID, request));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function advanceTrip() {
    if (!plan || saving) return;
    if (phase === 'parked' || plan.rest_record) {
      onAdvance();
      return;
    }
    if (phase !== 'rested') return;
    setSaving(true);
    setError(null);
    try {
      const saveRest = scenario ? localRecordRest : recordRest;
      onPlan(await saveRest(DEMO_DRIVER_ID, {
        plan_id: plan.id,
        parked_confirmed: true,
        actual_start_time: plan.rest_start_time,
        actual_end_time: frame.clock,
        parking_feedback: 'available',
        recorded_via: 'manual',
      }));
      onAdvance();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const next = useEffectEvent(() => {
    if (stage === 'boarding') setStep(1);
    else if (!plan) void depart();
    else if (phase === 'arrived') replay();
    else void advanceTrip();
  });

  useEffect(() => {
    if (!autoplay || !scenario || saving || error || rec.outcome !== 'ok') return;
    if (stage !== 'boarding' && stage !== 'ready') return;
    if (plan && !['parked', 'rested', 'arrived'].includes(phase)) return;
    const pauseMs = phase === 'arrived' || phase === 'parked' || phase === 'rested' ? 3000 : 2000;
    const timer = setTimeout(() => next(), pauseMs);
    return () => clearTimeout(timer);
  }, [autoplay, scenario, saving, error, rec.outcome, stage, plan, phase]);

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
              <Eyebrow>きょうの運行</Eyebrow>
              <Text style={styles.bootTitle}>東京営業所 → 岐阜羽島IC</Text>
              <Text style={styles.bootLead}>
                今日はどこで休む？　出発前に、運行に合わせた休憩プランを確認しましょう。
              </Text>
              <View style={styles.bootList}>
                {scenario ? <>
                  <BootStep state="done" label={'昨夜の睡眠　' + formatDuration(scenario.sleep)} detail="ウェアラブルから取得したサンプル" />
                  <BootStep state="done" label={'朝食　' + scenario.breakfast} detail="今朝の食事時刻" />
                  <View style={styles.stop}>
                    <Text style={styles.label}>眠気の予測例　{scenario.window}</Text>
                    <Text style={styles.preview}>{scenario.chosen ? scenario.chosen.clock + '　' + stop : '配車を見直してください'}</Text>
                    <Text style={styles.label}>デモ用の予測です。運転判断には使えません。</Text>
                  </View>
                </> : <>
                <BootStep state="pending" label="ヘルスデバイスと接続" detail="睡眠・体調はこの端末内だけで扱います" />
                <BootStep state="pending" label="配車システムから運行を取得" detail="出発時刻・納品期限・車両を確認します" />
                <BootStep state="pending" label="休憩場所を自動で選ぶ" detail="渋滞と駐車場の空き状況から提案" />
                </>}
              </View>
            </View>
            <Btn testID="start-shift-button" label="乗務を開始する" onPress={() => { takeOver(); setStep(1); }} style={{ marginTop: 12 }} />
            <Text style={styles.bootPrivacy}>{DEMO_HEALTH_DEVICE.privacyNote}</Text>
          </>
        ) : (
          <View style={styles.bootCenter}>
            <Eyebrow>乗務開始</Eyebrow>
            <Text style={styles.bootTitle}>きょうの運行を準備しています</Text>
            <View style={styles.bootList}>
              <BootStep
                state={healthState}
                label="ヘルスデバイスに接続"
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
                    ? '配車システムから本日の運行を取得中…'
                    : stage === 'optimizing'
                      ? `運行番号 ${DEMO_ASSIGNMENT.dispatchNumber} を取得しました`
                      : '取得待ち'
                }
              />
              <BootStep
                state={optimizeState}
                label="休憩場所を自動で選ぶ"
                detail={stage === 'optimizing' ? '渋滞と駐車場の空き状況を確認中…' : '計算待ち'}
              />
            </View>
          </View>
        )}
      </View>
    );
  }


  if (!plan && rec.outcome === 'replan') {
    return <View style={styles.screen}>
      <Text style={styles.title}>休憩場所が見つかりません</Text>
      <Text style={styles.warning}>{rec.message}</Text>
      <Text style={styles.place}>眠気の予測例　{scenario?.window}</Text>
      <Text style={styles.label}>デモの睡眠時間や朝食時刻を切り替えると、別の運行例を確認できます。</Text>
      <Btn label="ホームに戻る" onPress={onFinish} />
    </View>;
  }

  if (!plan) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>きょうの運行</Text>
          <Badge label={DEMO_ASSIGNMENT.dispatchNumber} tone="neutral" />
        </View>
        <View style={styles.itinerary}>
          <View style={styles.row}>
            <Text style={styles.time}>{rec.departure_time}</Text>
            <Text style={styles.place}>東京営業所を出発</Text>
          </View>
          <View style={styles.stop}>
            <Text style={styles.label}>出発から {rec.stop_minutes_from_start} 分後</Text>
            <Text style={styles.stopName}>{stop}で {rec.rest_minutes} 分休憩</Text>
            <Text style={styles.place}>{rec.rest_start_time} 〜 {rec.rest_end_time}</Text>
            {scenario && <Text style={styles.label}>眠気の予測例　{scenario.window}</Text>}
          </View>
          <View style={styles.row}>
            <Text style={styles.time}>{rec.estimated_arrival_time}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.place}>岐阜羽島ICに到着予定</Text>
              <Text style={styles.label}>納品期限　{request.arrival_deadline}</Text>
            </View>
          </View>
        </View>
        {warning && <Text style={styles.warning}>休憩後の運転は{formatDuration(warning.continuous_driving_minutes)}です。途中でもう一度休憩することを検討してください。</Text>}
        {rec.delivery_conflict && <Text style={styles.warning}>到着予定が納品期限を過ぎています。</Text>}
        <View style={{ flex: 1 }} />
        {error && <Hint tone="danger">{error}</Hint>}
        <Text style={styles.caption}>休憩地点に着くとデモが自動で止まります。</Text>
        <Btn testID="save-plan-button" label={saving ? '準備中…' : '出発する（デモ）'}
          disabled={saving || rec.outcome !== 'ok'} onPress={() => { takeOver(); void depart(); }} />
      </View>
    );
  }

  const title = {
    ready: '東京営業所から出発', driving: stop + 'まで あと' + Math.ceil(frame.stopAt - frame.minute) + '分',
    parked: stop + 'に到着', resting: stop + 'で休憩中', rested: rec.rest_minutes + '分の休憩が終了',
    resumed: '岐阜羽島ICまで ' + frame.remainingKm + ' km', arrived: '岐阜羽島ICに到着',
  }[phase];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={[styles.title, { flex: 1 }]} adjustsFontSizeToFit numberOfLines={1}>{title}</Text>
        <Badge label={frame.clock} tone="accent" />
      </View>
      <DriverRestMap compact selectedStop={rec.selected_stop} startTime={rec.rest_start_time}
        endTime={rec.rest_end_time} restMinutes={rec.rest_minutes} journey={frame} />
      <View style={styles.summary}>
        <Text style={styles.place}>{phase === 'arrived' ? '運行完了' :
          '到着予定 ' + rec.estimated_arrival_time + (afterRest ? '　あと' + remaining : '　岐阜羽島IC')}</Text>
        <Text style={styles.label}>{afterRest ? plan.rest_record ? '休憩実績' : '休憩（未保存）' : '休憩予定'}　{stop}　{plan.rest_record && afterRest
          ? plan.rest_record.actual_start_time + '〜' + plan.rest_record.actual_end_time
          : rec.rest_start_time + '〜' + rec.rest_end_time}</Text>
        {warning && phase !== 'arrived' && <Text style={styles.caution}>休憩後の運転が4時間を超える計画です</Text>}
      </View>
      {phase === 'arrived' ? <Btn label="ホームに戻る" onPress={onFinish} /> :
        <TripPanel frame={frame} rec={rec} advance={() => { takeOver(); return advanceTrip(); }} skipSave={onAdvance} saving={saving} error={error} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 12, gap: 9 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  title: { color: colors.ink, fontWeight: '800', fontSize: 19 },
  itinerary: { backgroundColor: colors.surface, padding: 12, borderRadius: radius.lg, gap: 15, marginTop: 6 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'baseline' },
  time: { color: colors.accent, fontWeight: '800', fontSize: 17, fontVariant: ['tabular-nums'] },
  place: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  label: { color: colors.sub, fontSize: 13, lineHeight: 20 },
  stop: { backgroundColor: colors.accentSoft, padding: 14, borderRadius: radius.md, gap: 4 },
  preview: { fontSize: 16, color: colors.accentOnSoft, fontWeight: '800' },
  stopName: { color: colors.accentOnSoft, fontWeight: '800', fontSize: 21 },
  warning: { backgroundColor: colors.warnSoft, color: colors.warn, padding: 12, borderRadius: radius.md, fontSize: 14, lineHeight: 21 },
  caption: { fontSize: 12, color: colors.sub, textAlign: 'center' },
  summary: { padding: 10, backgroundColor: colors.surface, borderRadius: radius.md, gap: 3 },
  caution: { color: colors.warn, fontSize: 12, fontWeight: '600' },
  bootRoot: { flex: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  bootHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6 },
  bootBrand: { fontSize: 16, fontWeight: '800', color: colors.ink, letterSpacing: -0.2 },
  bootBrandSub: { fontSize: 10, fontWeight: '600', color: colors.faint },
  bootCenter: { flex: 1, justifyContent: 'center' },
  bootTitle: {
    fontSize: 21,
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
