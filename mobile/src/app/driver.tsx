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
import { DriverApp, type JourneyPlaybackSource } from '@/components/DriverApp';
import {
  JourneyControls,
  PLAYBACK_SPEEDS,
  type JourneyFrame,
} from '@/components/DriverJourneyControls';
import { DemoBanner, Eyebrow, ModeBadge } from '@/components/ui';
import { checkHealth, useApiMode } from '@/lib/client';
import { requestFromAssignment } from '@/lib/driverDemo';
import { publishTrip } from '@/lib/liveTrip';
import { journeyFrame, journeyLimit, type Leg } from '@/lib/driverJourney';
import { recommendPlan } from '@/lib/planner';
import { colors, fontSize, radius, space } from '@/lib/theme';

type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export default function DriverScreen() {
  const router = useRouter();
  const mode = useApiMode();

  const initialRec = useMemo(() => recommendPlan(requestFromAssignment()), []);
  const [journeySource, setJourneySource] = useState<JourneyPlaybackSource | null>(null);
  const [leg, setLeg] = useState<Leg>('outbound');
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const reduceMotionRef = useRef(false);

  const activeRec = journeySource?.rec ?? initialRec;
  const ready = journeySource?.ready ?? false;
  const saved = journeySource?.saved ?? false;
  const tripActive = journeySource?.tripActive ?? false;
  const canPlay = ready && saved && tripActive;
  const frame: JourneyFrame = journeyFrame(activeRec, elapsed, leg);
  const limit = journeyLimit(activeRec, leg);
  const blocked = leg !== 'inbound' && elapsed >= limit;
  const minute = Math.floor(elapsed);
  const record = journeySource?.record ?? '未記録';
  useEffect(() => {
    if (canPlay) publishTrip(journeyFrame(activeRec, minute, leg),
      activeRec.estimated_arrival_time, activeRec.stop_name?.split('（')[0] ?? '', record);
  }, [activeRec, canPlay, minute, leg, record]);
  const running = playing && canPlay && elapsed < limit;
  const showControls = journeySource !== null && ready && saved && tripActive;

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

  const handleJourneySourceChange = useCallback((source: JourneyPlaybackSource | null) => {
    setJourneySource(source);
  }, []);

  const resetJourney = useCallback(() => {
    setLeg('outbound');
    setElapsed(0);
    setPlaybackSpeed(1);
    setPlaying(false);
  }, []);

  const pauseJourney = useCallback(() => {
    setPlaying(false);
  }, []);

  const startJourneyAfterSave = useCallback(() => {
    setLeg('outbound');
    setElapsed(0);
    setPlaybackSpeed(1);
    setPlaying(!reduceMotionRef.current);
  }, []);

  function playJourney() {
    if (!ready || !saved) return;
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
    if (router.canGoBack()) router.back();
    else router.replace('/');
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
            <ModeBadge mode={mode} />
          </View>
        </View>

        {!showControls && <View style={styles.captionRow}>
          <Eyebrow>DRIVER DEVICE</Eyebrow>
          <Text style={styles.captionText}>
            休憩地点で自動停止します。端末内のボタンで休憩を開始・終了してください。
          </Text>
        </View>}

        {showControls ? (
          <View style={styles.controlsWrap}>
            <JourneyControls
              frame={frame}
              running={running}
              disabled={!ready || !saved}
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
            onAdvance={() => {
              if (!blocked) return;
              setLeg(leg === 'outbound' ? 'break' : 'inbound');
              setPlaying(!reduceMotionRef.current);
            }}
            onJourneySourceChange={handleJourneySourceChange}
            onJourneyPause={pauseJourney}
            onJourneyReset={resetJourney}
            onJourneySaved={startJourneyAfterSave}
          />
        </DeviceFrame>

        <Pressable accessibilityRole="button" style={styles.backButton} onPress={() => router.push('/sensors')}>
          <Text style={styles.backText}>車載センサーの詳細デモを見る</Text>
        </Pressable>
        <Text style={styles.footnote}>
          表示しているデータはすべて合成データです。実際の交通情報・駐車場の満空・法令の判断には使えません。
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
  captionRow: { width: '100%', maxWidth: 430, marginBottom: 4 },
  captionText: { fontSize: 11, color: colors.sub, lineHeight: 16, marginTop: 3 },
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
