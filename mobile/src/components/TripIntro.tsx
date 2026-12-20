import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as Label } from 'react-native-svg';
import { Icon } from './Icons';
import { colors } from '@/lib/theme';

const scenes = [
  ['睡眠と朝食を確認', '睡眠は6時間40分、朝食は7時。眠気が出そうな時間帯は10時〜10時半と予測します。'],
  ['休憩場所を比較', '海老名SAで休むと、その後の運転が4時間10分。原則の4時間を10分超えるため、ほかの候補を探します。'],
  ['駿河湾沼津SAで休憩', '9時50分に到着。駐車を確認して「休憩開始」を押すと、60分のタイマーが始まります。'],
  ['目的地まで走行', '10時50分に「休憩終了・再出発」。休憩後の運転は3時間10分で、岐阜羽島ICに14時到着予定です。'],
];
const seconds = 3.5;
const ink = '#153d36';
const Hills = memo(function Hills() {
  return <G>
    <Rect width={900} height={246} fill="#def1f4" />
    <Circle cx={726} cy={53} r={30} fill="#ffc469" />
    <Path d="M42 57h162q-6-17-32-14q-25-46-65-8q-40-8-65 22M544 63h100q-8-12-24-11q-21-29-46-2q-19-2-30 13" fill="#fff" />
    <Path d="M98 166Q262 120 355 35L400 35Q466 115 661 169Z" fill="#719ca9" />
    <Path d="M297 81L355 35H400L452 82L413 67L420 83L385 64L358 83L353 66L321 88L327 73Z" fill="#fff" />
    <Path d="M0 112Q80 76 220 137Q295 177 470 112Q555 85 657 110T900 77V203H0Z" fill="#8bb6a3" />
    <Path d="M0 139Q81 108 231 152Q338 172 489 140T740 138T900 118V205H0Z" fill="#528f79" />
    <Path d="M0 165Q280 143 450 163T900 143V200H0Z" fill="#afcb80" />
    {[15,46,76,184,216,493,521,673,698,863,889].map((x,i) =>
      <G key={x} transform={`translate(${x} 185) scale(${.68 + (i%3)*.13})`}>
        <Rect x={-3} y={-30} width={6} height={30} fill={ink} />
        <Path d="M0-80L-18-43H-11L-23-21H23L11-43H18Z" fill={i%2 ? '#175d4c' : '#287861'} />
      </G>)}
    {[{x:103,w:75,t:'東京'},{x:303,w:115,t:'海老名SA'},{x:555,w:150,t:'駿河湾沼津SA'},{x:796,w:131,t:'岐阜羽島IC'}].map(({x,w,t})=>
      <G key={x} transform={`translate(${x} 0)`}>
        <Rect x={-3} y={126} width={6} height={58} fill="#537166" />
        <Rect x={-w/2} y={98} width={w} height={38} rx={6} fill="#106448" stroke="#fff" strokeWidth={2}/>
        <Label x={0} y={123} fontWeight="bold" fontSize={18} textAnchor="middle" fill="#fff">{t}</Label>
      </G>)}
    <Rect y={182} width={900} height={48} fill="#43565b" />
    <Path d="M0 185H900 M0 227H900" stroke="#fff" strokeWidth={2}/>
    <Path d="M0 216H900" stroke="#dbe5e3" strokeWidth={3} strokeDasharray="36 24"/>
    <Rect y={230} width={900} height={16} fill="#81b072"/>
  </G>;
});

function Drive({ time }: { time: number }) {
  const phase = Math.floor(time / seconds);
  const fraction = (time % seconds) / seconds;
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const x = phase === 0 ? 103 : phase === 1 ? 103 + 452 * smooth(fraction)
    : phase === 2 ? 555 : 555 + 241 * smooth(Math.min(1, fraction * 1.5));
  return <Svg width="100%" height="100%" viewBox="0 0 900 246" accessibilityLabel={scenes[phase][0]}>
    <Hills />
    {phase === 2 && <G>
      <Circle cx={555} cy={54} r={30} fill="white" stroke={ink} strokeWidth={3}/>
      <Path d="M555 54V32" stroke={ink} strokeWidth={4} strokeLinecap="round" transform={`rotate(${360*fraction} 555 54)`} />
      <Path d="M555 54L542 46" stroke={ink} strokeWidth={4} strokeLinecap="round" />
    </G>}
    <G transform={`translate(${x} 201)`}>
      <Rect x={-61} y={-8} width={119} height={10} rx={3} fill={ink} />
      <Rect x={-65} y={-54} width={84} height={47} rx={4} fill="#fffdf5" stroke={ink} strokeWidth={2} />
      <Path d="M22-45H45L60-23V-3H22Z" fill="#ffbf59" stroke={ink} strokeWidth={2} strokeLinejoin="round"/>
      <Path d="M30-39H42L52-23H30Z" fill={ink}/>
      <Label x={-23} y={-26} fontWeight="bold" fontSize={14} textAnchor="middle" fill={ink}>RestPilot</Label>
      {[-47,-24,40].map(cx => <G key={cx}>
        <Circle cx={cx} cy={0} r={10} fill="#172c33" />
        <Circle cx={cx} cy={0} r={5} fill="#c7d7d3" />
        <Path d={`M${cx} 0v-5`} transform={`rotate(${x * 5.73} ${cx} 0)`} stroke="#637875" strokeWidth={2}/>
      </G>)}
    </G>
  </Svg>;
}

export const TripIntro = memo(function TripIntro({ reduced, visible, jump }: {
  reduced: boolean; visible: boolean; jump: () => void;
}) {
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState<boolean | null>(null);
  const playing = !(paused ?? reduced);
  const step = Math.floor(time / seconds);
  const small = useWindowDimensions().width < 620;
  useEffect(() => {
    if (!playing || !visible) return;
    const id = setInterval(() => setTime(t => (t + .04) % (seconds * scenes.length)), 40);
    return () => clearInterval(id);
  }, [playing, visible]);

  return <View style={[s.wrap, small && { paddingTop: 24, paddingBottom: 30 }]}>
    <Text accessibilityRole="header" style={[s.title, small && { fontSize: 28, lineHeight: 39 }]}>眠くなる前に、どこで休む？</Text>
    <Text style={s.lead}>睡眠と朝食から予測した眠気の時間帯に、ルート上の到着予定、SA・PAの空き、連続運転の基準を重ねて、今日の休憩プランを提案します。</Text>
    <View testID="trip-intro" style={s.film}>
      <View style={s.landscape}><Drive time={time} /></View>
      <View style={s.below}>
        <View style={s.steps}>
          {scenes.map(([title],i) => <Pressable key={title} accessibilityRole="button" accessibilityLabel={title}
            accessibilityState={{ selected: step === i }} onPress={() => { setTime((i + .65)*seconds); setPaused(true); }}
            style={[s.tab, step === i && s.current]}>
            <Text style={[s.number, step === i && { color: 'white' }]}>{i+1}{small ? '' : '  '+['準備','比較','休憩','再出発'][i]}</Text>
          </Pressable>)}
          <Pressable testID="intro-toggle" accessibilityRole="button" accessibilityLabel={playing ? '説明を一時停止' : '説明を再生'}
            onPress={() => setPaused(playing)} style={s.toggle}>
            <Icon name={playing ? 'pause' : 'play'} color={ink} size={17} />
          </Pressable>
        </View>
        <Text style={s.caption}>{scenes[step][0]}</Text>
        <Text style={[s.detail, small && { minHeight: 100 }]}>{scenes[step][1]}</Text>
      </View>
    </View>
    <Pressable testID="role-driver" accessibilityRole="button" onPress={jump} style={s.action}>
      <Text style={s.actionText}>デモを試す　↓</Text>
    </Pressable>
  </View>;
});
const s = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 900, alignItems: 'center', paddingTop: 44, paddingBottom: 60 },
  title: { color: ink, textAlign: 'center', fontSize: 47, lineHeight: 64, fontWeight: '800', letterSpacing: -1.4 },
  lead: { marginTop: 14, marginBottom: 30, fontSize: 16, lineHeight: 27, color: colors.sub, maxWidth: 585, textAlign: 'center' },
  film: { width: '100%', backgroundColor: 'white', borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  landscape: { width: '100%', aspectRatio: 900/246 },
  below: { paddingHorizontal: 18, paddingVertical: 20, alignItems: 'center', gap: 10 },
  steps: { flexDirection: 'row', gap: 6, marginBottom: 4, width: '100%', maxWidth: 490 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, borderRadius: 20, minHeight: 38 },
  current: { backgroundColor: colors.accent },
  number: { fontSize: 13, color: ink, fontWeight: '700' },
  toggle: { width: 38, borderWidth: 1, borderColor: colors.line, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  caption: { color: ink, fontWeight: '800', fontSize: 20, textAlign: 'center' },
  detail: { fontSize: 15, lineHeight: 25, minHeight: 50, maxWidth: 640, color: colors.sub, textAlign: 'center' },
  action: { marginTop: 25, paddingHorizontal: 30, paddingVertical: 15, backgroundColor: colors.accent, borderRadius: 30 },
  actionText: { color: 'white', fontSize: 16, fontWeight: '700' },
});
