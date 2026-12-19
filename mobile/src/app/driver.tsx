import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DeviceFrame } from '@/components/DeviceFrame';
import { DriverApp } from '@/components/DriverApp';
import {
  JourneyControls,
  PLAYBACK_SPEEDS,
  type JourneyFrame,
} from '@/components/DriverJourneyControls';
import { DemoBanner } from '@/components/ui';
import type { SavedPlan } from '@/lib/types';
import { checkHealth } from '@/lib/client';
import { requestFromAssignment } from '@/lib/driverDemo';
import { publishTrip } from '@/lib/liveTrip';
import { journeyFrame, journeyLimit, type Leg } from '@/lib/driverJourney';
import { recommendPlan } from '@/lib/planner';
import { colors, fontSize, radius, space } from '@/lib/theme';

type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export default function DriverScreen() {
  const router = useRouter();
  const request = useMemo(() => requestFromAssignment(), []);
  const activeRec = useMemo(() => recommendPlan(request), [request]);
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [leg, setLeg] = useState<Leg>('outbound');
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const reduceMotionRef = useRef(false);

  const canPlay = plan !== null;
  const frame: JourneyFrame = journeyFrame(activeRec, elapsed, leg);
  const limit = journeyLimit(activeRec, leg);
  const blocked = leg !== 'inbound' && elapsed >= limit;
  const minute = Math.floor(elapsed);
  const record = plan?.rest_record && leg === 'inbound'
    ? plan.rest_record.actual_start_time + '〜' + plan.rest_record.actual_end_time
    : '未記録';
  useEffect(() => {
    if (canPlay) publishTrip(journeyFrame(activeRec, minute, leg),
      activeRec.estimated_arrival_time, activeRec.stop_name?.split('（')[0] ?? '', record);
  }, [activeRec, canPlay, minute, leg, record]);
  const running = playing && canPlay && elapsed < limit;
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
    setPlaybackSpeed(1);
    setPlaying(false);
  }, []);

  function handlePlan(saved: SavedPlan) {
    if (!plan) setPlaying(!reduceMotionRef.current);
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

  function goHome() {
    router.replace('/');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={goHome}
            hitSlop={10}
            accessibilityRole="button"
            style={styles.backButton}
          >
            <Text style={styles.backText}>← ホーム</Text>
          </Pressable>
          <View style={styles.topRight}>
            <DemoBanner />

          </View>
        </View>

        {showControls ? (
          <View style={styles.controlsWrap}>
            <JourneyControls
              frame={frame}
              running={running}
              disabled={saving}
              speed={playbackSpeed}
              onCycleSpeed={cyclePlaybackSpeed}
              onPlay={playJourney}
              blocked={blocked}
              onReset={resetJourney}
            />
          </View>
        ) : null}

        <DeviceFrame playback={showControls} testID="driver-device-frame">
          <DriverApp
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

        <Text style={styles.footnote}>
          地図・時間・温度・CO₂はデモ用の数値です。実際の運行判断には使えません。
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
  topBar: {
    width: '100%',
    maxWidth: 460,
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
    maxWidth: 430,
    fontSize: 10.5,
    color: colors.faint,
    lineHeight: 16,
    marginTop: 8,
  },
});
