import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { journeyFrame } from '@/lib/driverJourney';

export type JourneyFrame = ReturnType<typeof journeyFrame>;

export const PLAYBACK_SPEEDS = [1, 4, 8, 32] as const;
export const DEFAULT_PLAYBACK_SPEED = 4;

export function JourneyControls({
  frame,
  running,
  blocked,
  disabled,
  speed,
  onCycleSpeed,
  onPlay,
  onReset,
}: {
  frame: JourneyFrame;
  running: boolean;
  blocked: boolean;
  disabled: boolean;
  speed: number;
  onCycleSpeed: () => void;
  onPlay: () => void;
  onReset: () => void;
}) {
  const playLabel = running
    ? '一時停止'
    : frame.phase === 'arrived'
      ? '最初から再生'
      : '再生';

  return (
    <View style={s.controls} testID="journey-status">
      <Pressable
        testID="journey-play"
        accessibilityRole="button"
        accessibilityLabel={playLabel}
        disabled={disabled || blocked}
        onPress={onPlay}
        style={[s.play, (disabled || blocked) && s.disabled]}
      >
        <Text style={s.playText}>{running ? 'Ⅱ' : '▶'}</Text>
      </Pressable>

      <View style={s.middle}>
        <View style={s.infoRow}>
          <Text style={s.clock}>{frame.clock}</Text>
          <Text style={s.phase} numberOfLines={1}>
            {frame.label}
            {!blocked && !running && frame.minute > 0 && frame.phase !== 'arrived' ? '・停止中' : ''}
          </Text>
        </View>
        <View style={s.track}>
          <View style={[s.fill, { width: `${frame.progress * 100}%` }]} />
        </View>
      </View>

      <Pressable
        testID="journey-speed"
        accessibilityRole="button"
        accessibilityLabel={`再生速度 ${speed}倍。押すと早送り`}
        disabled={disabled}
        onPress={onCycleSpeed}
        style={[s.speed, disabled && s.disabled]}
      >
        <Text style={s.speedIcon}>⏩</Text>
        <Text style={s.speedText}>{speed}×</Text>
      </Pressable>

      <Pressable
        testID="journey-reset"
        accessibilityRole="button"
        accessibilityLabel="最初から"
        disabled={disabled}
        onPress={onReset}
        style={[s.reset, disabled && s.disabled]}
      >
        <Text style={s.resetText}>↺</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#edf5ef',
    borderWidth: 1,
    borderColor: '#d4e3da',
  },
  play: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#145b48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playText: { fontSize: 16, fontWeight: '800', color: '#fff', marginTop: -1 },
  middle: { flex: 1, minWidth: 0, gap: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  clock: {
    fontSize: 16,
    fontWeight: '800',
    color: '#213e35',
    fontVariant: ['tabular-nums'],
  },
  phase: { flex: 1, fontSize: 10.5, fontWeight: '700', color: '#38584b' },
  track: { height: 4, borderRadius: 2, backgroundColor: '#d4e3da', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#087e60' },
  speed: {
    minWidth: 58,
    height: 42,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#9acbb8',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedIcon: { fontSize: 11, lineHeight: 13, color: '#145b48' },
  speedText: { fontSize: 11, fontWeight: '800', color: '#145b48', fontVariant: ['tabular-nums'] },
  reset: {
    width: 38,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#d4e3da',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: { fontSize: 20, fontWeight: '700', color: '#145b48' },
  disabled: { opacity: 0.4 },
});
