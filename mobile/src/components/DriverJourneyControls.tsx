import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { journeyFrame } from '@/lib/driverJourney';

type Frame = ReturnType<typeof journeyFrame>;
export function JourneyStatus({ frame, running, recording }: { frame: Frame; running: boolean; recording: boolean }) {
  const phase = ['ready', 'driving', 'resting', 'resumed', 'arrived'].indexOf(frame.phase);
  return <View style={s.status} testID="journey-status">
    <View style={s.row}>
      <Text style={s.clock}>デモ {frame.clock}</Text>
      <Text style={s.phase}>{recording ? '休憩の記録を確認中' : frame.label}{!running && frame.minute > 0 && frame.phase !== 'arrived' ? ' · 一時停止' : ''}</Text>
    </View>
    <View style={s.row}>{['出発前', '走行', '休憩', '再出発', '到着'].map((label, index) => <Text key={label} style={[s.step, index === phase && s.selected]}>{label}</Text>)}</View>
  </View>;
}

export function JourneyControls({ frame, running, disabled, onPlay, onReset, onSeek, onRecord, canRecord }: {
  frame: Frame; running: boolean; disabled: boolean; onPlay: () => void; onReset: () => void;
  onSeek: (minute: number) => void; onRecord: () => void; canRecord: boolean;
}) {
  return <View style={s.controls}>
    <Text style={s.caption}>運行プレビュー · 約60秒で1運行（合成データ）</Text>
    <View style={s.track}><View style={[s.fill, { width: `${frame.progress * 100}%` }]} /></View>
    <View style={s.row}>
      <Pressable testID="journey-play" accessibilityRole="button" disabled={disabled} onPress={onPlay} style={[s.primary, disabled && { opacity: 0.4 }]}><Text style={s.white}>{running ? 'Ⅱ 一時停止' : frame.phase === 'arrived' ? '↻ もう一度再生' : '▶ 走行デモを再生'}</Text></Pressable>
      <Pressable testID="journey-reset" accessibilityRole="button" onPress={onReset} style={s.button}><Text style={s.text}>最初から</Text></Pressable>
    </View>
    <View style={s.row}>
      {[[frame.stopAt, '休憩'], [frame.restEnd, '再出発'], [frame.total, '到着']].map(([minute, label]) => <Pressable key={label} testID={`journey-seek-${minute === frame.stopAt ? 'rest' : minute === frame.restEnd ? 'resume' : 'arrival'}`} accessibilityRole="button" disabled={disabled} onPress={() => onSeek(Number(minute))} style={s.button}><Text style={s.text}>{label}の場面へ</Text></Pressable>)}
    </View>
    {frame.phase === 'resting' && <Text style={s.context}>選んだ休憩地点に停車中です。トラックは休憩終了まで動きません。</Text>}
    {frame.phase === 'arrived' && <Text style={s.context}>岐阜羽島ICに到着しました。運行の再生が完了しました。</Text>}
    {canRecord && <Pressable testID="journey-record" accessibilityRole="button" onPress={onRecord} style={s.button}><Text style={s.text}>休憩の記録を確認する →</Text></Pressable>}
    {disabled && <Text style={s.context}>条件を再計算してから再生できます。</Text>}
  </View>;
}
const s = StyleSheet.create({
  status: { paddingHorizontal: 12, paddingVertical: 9, gap: 8, backgroundColor: '#edf5ef', borderBottomWidth: 1, borderBottomColor: '#d4e3da' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, flexWrap: 'wrap' },
  clock: { fontSize: 15, fontWeight: '800', color: '#213e35', fontVariant: ['tabular-nums'] },
  phase: { fontSize: 11, fontWeight: '700', color: '#38584b' },
  step: { fontSize: 10, color: '#60786b', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  selected: { backgroundColor: '#145b48', color: '#fff', fontWeight: '800' },
  controls: { padding: 10, gap: 8 }, caption: { fontSize: 10, color: '#60786b' },
  track: { height: 4, backgroundColor: '#d4e3da', borderRadius: 4 }, fill: { height: 4, borderRadius: 4, backgroundColor: '#087e60' },
  primary: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 10, backgroundColor: '#145b48' },
  white: { fontSize: 12, fontWeight: '700', color: '#fff' },
  button: { minHeight: 44, paddingHorizontal: 5, justifyContent: 'center' },
  text: { fontSize: 11, fontWeight: '700', color: '#145b48' },
  context: { fontSize: 12, lineHeight: 19, color: '#38584b' },
});
