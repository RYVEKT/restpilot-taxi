import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/lib/theme';
import { formatDuration } from '@/lib/format';
import type { Scenario } from '@/lib/tripScenario';
import { Icon, type IconName } from './Icons';
import type { cabinAt } from '@/lib/cabin';

function Heading({ icon, title }: { icon: IconName; title: string }) {
  return <View style={s.heading}><Icon name={icon} color={colors.accent} size={20} /><Text style={s.title}>{title}</Text></View>;
}

function Choice({ label, values, selected, onSelect, disabled }: {
  label: string; values: string[]; selected: string; onSelect: (index: number) => void; disabled: boolean;
}) {
  return <View style={s.choices}>
    <Text style={s.field}>{label}</Text>
    {values.map((value, i) => <Pressable key={value} disabled={disabled} onPress={() => onSelect(i)}
      accessibilityRole="button" accessibilityLabel={label + ' ' + value}
      accessibilityState={{ selected: value === selected, disabled }}
      style={[s.choice, value === selected && s.picked]}>
      <Text style={[s.option, value === selected && s.white]}>{value}</Text>
    </Pressable>)}
  </View>;
}

const sleeps = [340, 400, 460];
const meals = ['06:30', '07:00', '07:30'];
export const TripStory = memo(function TripStory({ scenario, setSleep, setBreakfast, locked, air, reset }: {
  scenario: Scenario; setSleep: (n: number) => void; setBreakfast: (time: string) => void;
  locked: boolean; air: ReturnType<typeof cabinAt>; reset: () => void;
}) {
  const { window, sleep, breakfast, chosen, options, lead } = scenario;
  const eligible = options.filter(o => !o.reason).length;
  return <View style={s.story} testID="trip-story">
    <View style={s.section}>
      <Heading icon="moon" title="眠気が出そうな時間帯" />
      {locked ? <View style={s.locked}>
        <Text style={s.body}>睡眠 {formatDuration(sleep)}　朝食 {breakfast}</Text>
        <Pressable onPress={reset} accessibilityRole="button" hitSlop={8}><Text style={s.link}>最初から試す</Text></Pressable>
      </View> : <>
        <Choice label="睡眠" values={sleeps.map(formatDuration)} selected={formatDuration(sleep)}
          onSelect={i => setSleep(sleeps[i])} disabled={locked} />
        <Choice label="朝食" values={meals} selected={breakfast} onSelect={i => setBreakfast(meals[i])} disabled={locked} />
      </>}
      <View style={s.forecast}>
        <Text style={s.range}>{window}</Text>
        <Text style={s.note}>予測例 ／ 未検証</Text>
      </View>
      <Text style={s.small}>{locked ? '睡眠と朝食の情報は運行管理者に共有しません。' : 'ウェアラブルの睡眠データと朝食時刻を変えて試せます。'}</Text>
    </View>
    <View style={s.section}>
      <Heading icon="route" title={chosen ? chosen.name + 'を選んだ理由' : '配車の見直しが必要です'} />
      <Text style={s.body}>{chosen
        ? `${chosen.clock}着。眠気の予測開始まで${lead}分あります。${eligible > 1 ? '空きのある候補で、最長の連続運転がいちばん短くなる場所です。' : '時間と空きの条件を満たすのはここだけです。'}`
        : '眠気の予測開始5分前までに到着でき、運転時間の基準も満たす空き施設がありません。'}</Text>
      <Text style={s.rule}>連続運転は原則4時間以内　／　今回は60分休憩</Text>
      {options.map(o => (
        <View key={o.id} style={[s.row, o === chosen && s.highlight]}>
          <View style={s.line}>
            <Text style={s.name}>{o.clock}　{o.name}</Text>
            <Text style={[s.verdict, o.excess > 0 && s.over]}>{o.limitLabel}</Text>
          </View>
          <View style={s.line}>
            <Text style={s.duration}>休憩前 {duration(o.minute)}　休憩後 {duration(o.after)}</Text>
            <Text style={[s.duration, o === chosen && s.best]}>{o === chosen ? '✓ 推奨　' : ''}
              {o.reason === '到着が遅い' ? o.reason : o.spaces ? '空き' + o.spaces + '台' : '満車'}</Text>
          </View>
        </View>
      ))}
      <Text style={s.small}>改善基準告示の連続運転と休憩時間のみを判定。満車などによる例外は見込まず、予測の5分前までに着く空き施設から選びます。</Text>
    </View>
    <View style={s.section}>
      <Heading icon="wind" title="温度とCO₂から換気・冷房を案内" />
      <Text style={s.body}>{locked ? `${air.cabin.toFixed(1)} °C　・　${air.co2} ppm　　${air.message}`
        : '車内のCO₂が上がったら換気を、暑くなったら冷房の調整を促します。'}</Text>
      <Text style={s.small}>実際に眠気を感じたら、予測や空調に頼らず安全な場所で休憩してください。</Text>
    </View>
  </View>;
});
function duration(m: number) {
  return m < 60 ? m + '分' : formatDuration(m);
}
const s = StyleSheet.create({
  story: { flexGrow: 1, flexShrink: 1, width: '100%', maxWidth: 540, gap: 18 },
  section: { paddingVertical: 17, paddingHorizontal: 18, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: '#fff', gap: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 17, color: colors.ink, fontWeight: '800' },
  choices: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  choice: { flex: 1, paddingVertical: 9, backgroundColor: colors.bg, alignItems: 'center', borderRadius: 9 },
  picked: { backgroundColor: colors.accent },
  option: { color: colors.sub, fontSize: 13, fontWeight: '700' },
  white: { color: 'white' },
  field: { width: 36, color: colors.sub, fontSize: 13, fontWeight: '700' },
  forecast: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', backgroundColor: '#fff3dc', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  range: { color: '#824707', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  note: { color: '#824707', fontSize: 12, fontWeight: '600' },
  body: { fontSize: 14, lineHeight: 21, color: colors.sub },
  small: { fontSize: 12, lineHeight: 18, color: colors.faint },
  row: { gap: 4, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9, backgroundColor: '#f6f8f7' },
  line: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  rule: { fontSize: 13, fontWeight: '700', lineHeight: 21, color: colors.ink },
  name: { fontSize: 14, fontWeight: '700', color: colors.ink },
  duration: { color: colors.sub, fontSize: 12, lineHeight: 18 },
  verdict: { fontSize: 13, fontWeight: '700', color: colors.accent },
  over: { color: '#ad4116' },
  best: { color: colors.accentOnSoft, fontWeight: '800' },
  highlight: { backgroundColor: colors.accentSoft },
  locked: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  link: { color: colors.accent, fontWeight: '700', fontSize: 13 },
});
