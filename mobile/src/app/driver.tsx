import { useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DeviceFrame } from '@/components/DeviceFrame';
import { DriverApp } from '@/components/DriverApp';
import {
  JourneyControls,
  PLAYBACK_SPEEDS,
  DEFAULT_PLAYBACK_SPEED,
  type JourneyFrame,
} from '@/components/DriverJourneyControls';
import { TripIntro } from '@/components/TripIntro';
import { BrandMark } from '@/components/ui';
import type { SavedPlan } from '@/lib/types';
import { TripStory } from '@/components/TripStory';
import { cabinAt } from '@/lib/cabin';
import { tripScenario } from '@/lib/tripScenario';
import { OFFLINE_ONLY, checkHealth, useApiMode } from '@/lib/client';
import { DEMO_HEALTH_DEVICE } from '@/lib/driverDemo';
import { publishTrip } from '@/lib/liveTrip';
import { journeyFrame, journeyLimit, type Leg } from '@/lib/driverJourney';
import { recommendPlan } from '@/lib/planner';
import { colors, fontSize, radius, space } from '@/lib/theme';

type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export default function DriverScreen() {
  const router = useRouter();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const storyY = useRef(0);
  const stageY = useRef(0);
  const demoY = useRef(0);
  const [introVisible, setIntroVisible] = useState(true);
  const wide = useWindowDimensions().width >= 940;
  const api = useApiMode();
  const [sleep, setSleep] = useState<number>(DEMO_HEALTH_DEVICE.sleepMinutes);
  const [breakfast, setBreakfast] = useState('07:00');
  const [session, setSession] = useState(0);
  const scenario = useMemo(() => tripScenario(sleep, breakfast), [sleep, breakfast]);
  const { request } = scenario;
  // Configured API clients keep the server planner. The public demo stays on-device.
  const [localSession, setLocalSession] = useState<boolean | null>(null);
  const demo = localSession ?? api !== 'api';
  const activeRec = useMemo(() => demo ? scenario.rec : recommendPlan(request), [demo, scenario, request]);
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [leg, setLeg] = useState<Leg>('outbound');
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(DEFAULT_PLAYBACK_SPEED);
  const reduceMotionRef = useRef(false);

  const device = useRef<ComponentRef<typeof View>>(null);
  const [visible, setVisible] = useState(false);
  const [manual, setManual] = useState(false);
  const [foreground, setForeground] = useState(true);
  const automatic = OFFLINE_ONLY && !manual && !reduceMotion;
  const autoplay = automatic && visible && foreground;
  const takeOver = () => setManual(true);

  useEffect(() => {
    const node = device.current;
    if (!OFFLINE_ONLY || typeof IntersectionObserver === 'undefined' || !(node instanceof Element)) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.intersectionRatio >= 0.4);
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const canPlay = plan !== null;
  const frame: JourneyFrame = journeyFrame(activeRec, elapsed, leg);
  const limit = journeyLimit(activeRec, leg);
  const blocked = leg !== 'inbound' && elapsed >= limit;
  const minute = Math.floor(elapsed);
  const air = useMemo(() => cabinAt(journeyFrame(activeRec, minute, leg)), [activeRec, minute, leg]);
  const record = plan?.rest_record && leg === 'inbound'
    ? plan.rest_record.actual_start_time + '〜' + plan.rest_record.actual_end_time
    : '未記録';
  useEffect(() => {
    if (canPlay) publishTrip(journeyFrame(activeRec, minute, leg),
      activeRec.estimated_arrival_time, activeRec.stop_name?.split('（')[0] ?? '', record);
  }, [activeRec, canPlay, minute, leg, record]);
  const running = (automatic ? autoplay : playing) && canPlay && elapsed < limit;
  const showControls = canPlay;

  useEffect(() => {
    void checkHealth();
  }, []);

  useEffect(() => {
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion]);

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (live) setReduceMotion(value);
    });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const app = AppState.addEventListener('change', (state) => {
      setForeground(state === 'active');
      if (state !== 'active') setPlaying(false);
    });
    return () => {
      live = false;
      motion.remove();
      app.remove();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = Math.min(200, now - last);
      last = now;
      setElapsed((value) => Math.min(limit, value + (delta / 60000) * frame.total * playbackSpeed));
    }, 60);
    return () => clearInterval(timer);
  }, [running, frame.total, playbackSpeed, limit]);

  const resetJourney = useCallback(() => {
    setLeg('outbound');
    setElapsed(0);
    setPlaybackSpeed(DEFAULT_PLAYBACK_SPEED);
    setPlaying(false);
  }, []);

  function handlePlan(saved: SavedPlan) {
    if (!plan) {
      setLocalSession(demo);
      setPlaying(!reduceMotionRef.current);
    }
    setPlan(saved);
  }

  function playJourney() {
    if (!canPlay || saving) return;
    if (blocked) return;
    if (elapsed >= frame.total) {
      setLeg('outbound');
      setElapsed(0);
    }
    setPlaying(!running);
  }

  function cyclePlaybackSpeed() {
    const index = PLAYBACK_SPEEDS.indexOf(playbackSpeed);
    setPlaybackSpeed(PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length]);
  }

  const jump = useCallback(() => {
    scroll.current?.scrollTo({ y: demoY.current, animated: !reduceMotionRef.current });
  }, []);

  function restart() {
    if (saving) return;
    resetJourney();
    setPlan(null);
    setLocalSession(null);
    setSession(i => i + 1);
  }

  function goHome() {
    takeOver();
    restart();
    scroll.current?.scrollTo({ y: 0, animated: !reduceMotion });
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        ref={scroll}
        scrollEventThrottle={100}
        onScroll={e => setIntroVisible(e.nativeEvent.contentOffset.y < demoY.current)}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <View style={styles.topRight}>
            <BrandMark size={31} />
            <Text style={styles.wordmark}>RestPilot</Text>
          </View>
          <Pressable testID="role-dispatcher" accessibilityRole="button" onPress={() => { takeOver(); setPlaying(false); router.push('/fleet'); }} style={styles.backButton}>
            <Text style={styles.backText}>運行管理者画面 →</Text>
          </Pressable>
        </View>
        <TripIntro visible={introVisible} reduced={reduceMotion} jump={jump} />
        <View style={styles.demoHeading} onLayout={e => { demoY.current = e.nativeEvent.layout.y; }}>
          <Text style={styles.demoTitle}>ドライバー体験デモ</Text>
          <Text style={styles.subtitle}>出発前の休憩計画から、走行中の換気の案内までを体験できます。</Text>
        </View>
        {!wide && demo && <Pressable accessibilityRole="button" style={styles.jump}
          onPress={() => scroll.current?.scrollTo({ y: stageY.current + storyY.current, animated: !reduceMotion })}>
          <Text style={styles.jumpLabel}>眠気予測・休憩提案・車内センサーの仕組みを見る ↓</Text>
        </Pressable>}
        <View onLayout={e => { stageY.current = e.nativeEvent.layout.y; }} style={[styles.stage, wide && demo && styles.wide]}>
        <View ref={device} style={styles.device}>
        {OFFLINE_ONLY && !reduceMotion && <Pressable accessibilityRole="button" style={styles.jump} disabled={saving}
          onPress={() => { setManual(automatic); restart(); }}>
          <Text style={styles.jumpLabel}>{automatic ? '自動再生中　｜　最初から自分で操作' : '自動再生で最初から見る'}</Text>
        </Pressable>}
        {showControls ? (
          <View style={styles.controlsWrap}>
            <JourneyControls
              frame={frame}
              running={running}
              disabled={saving}
              speed={playbackSpeed}
              onCycleSpeed={cyclePlaybackSpeed}
              onPlay={() => { takeOver(); playJourney(); }}
              blocked={blocked}
              onReset={() => { takeOver(); resetJourney(); }}
            />
          </View>
        ) : null}

        <DeviceFrame playback={showControls} testID="driver-device-frame">
          <DriverApp
            key={session}
            autoplay={autoplay}
            takeOver={takeOver}
            replay={restart}
            scenario={demo ? scenario : null}
            frame={frame}
            rec={activeRec}
            request={request}
            plan={plan}
            onPlan={handlePlan}
            saving={saving}
            setSaving={setSaving}
            onFinish={goHome}
            onAdvance={() => {
              if (!blocked) return;
              setLeg(leg === 'outbound' ? 'break' : 'inbound');
              setPlaying(!reduceMotionRef.current);
            }}
          />
        </DeviceFrame>
        </View>
        {demo && <View style={styles.storyWrap} onLayout={e => { storyY.current = e.nativeEvent.layout.y; }}>
        <TripStory scenario={scenario} setSleep={v => { takeOver(); setSleep(v); }} setBreakfast={v => { takeOver(); setBreakfast(v); }}
          locked={canPlay || saving} air={air} reset={() => { takeOver(); restart(); jump(); }} />
        {!wide && <Pressable accessibilityRole="button" style={styles.jump} onPress={jump}>
          <Text style={styles.jumpLabel}>ドライバー画面に戻る ↑</Text>
        </Pressable>}
        </View>}
        </View>

        <Pressable accessibilityRole="button" style={styles.jump} onPress={() => { takeOver(); setPlaying(false); router.push('/sensors'); }}>
          <Text style={styles.jumpLabel}>詳細デモ　渋滞や駐車場の空きを変えて試す →</Text>
        </Pressable>
        <Text style={styles.footnote}>
          同じブラウザの別タブで運行管理者画面を開くと、ドライバー 01 の進行状況を確認できます。{'\n'}

          予測・地図・空き台数・センサー値はデモ用です。実際の運行判断には使えません。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, backgroundColor: colors.bg },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    alignItems: 'center',
  },
  wordmark: { fontSize: 20, color: colors.ink, fontWeight: '800' },
  demoHeading: { width: '100%', maxWidth: 1000, alignItems: 'center', borderTopWidth: 1, borderColor: colors.line, paddingTop: 30, paddingBottom: 25, gap: 8 },
  demoTitle: { fontSize: 25, fontWeight: '800', color: colors.ink },
  subtitle: { fontSize: 15, color: colors.sub, textAlign: 'center', lineHeight: 24 },
  jump: { paddingVertical: 10, alignItems: 'center' },
  jumpLabel: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  storyWrap: { flexShrink: 1, width: '100%', maxWidth: 520 },
  stage: { width: '100%', maxWidth: 1000, alignItems: 'center', gap: 18 },
  wide: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 30 },
  device: { width: '100%', maxWidth: 430, alignItems: 'center' },
  topBar: {
    width: '100%',
    maxWidth: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: space.md,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  backButton: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  backText: { fontSize: fontSize.small, fontWeight: '600', color: colors.sub },
  controlsWrap: { width: '100%', maxWidth: 430, marginBottom: 4 },
  footnote: {
    width: '100%',
    maxWidth: 1000,
    textAlign: 'center',
    fontSize: 12,
    color: colors.faint,
    lineHeight: 16,
    marginTop: 8,
  },
});
