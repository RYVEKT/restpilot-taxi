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
  const reason = options.filter(o => !o.reason).length > 1
    ? '空きのある候補のうち、周辺の事故件数が最少です。'
    : 'すべての条件を満たすのはこの施設だけです。';
  return <View style={s.story} testID="trip-story">
    <Text style={s.hero}>眠くなる前に、どこで休む？</Text>
    <Text style={s.intro}>睡眠と朝食から眠気の時間帯を予測し、ルート上でその前に立ち寄れる休憩場所を探します。</Text>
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
        ? `予測の${lead}分前に到着。休憩前後の運転は各4時間以内。${reason}`
        : '眠気の予測前に到着でき、休憩前後の連続運転が各4時間以内になる空き施設がありません。'}</Text>
      <View style={s.table}>
        <View style={s.row}>{['SA・PA', '到着', '空き', '事故', '判定'].map((v,i) =>
          <Text key={v} style={[s.th, {flex: weights[i]}]}>{v}</Text>)}</View>
        {options.map(o => <View key={o.id} style={[s.row, o === chosen && s.highlight]}>
          {[o.name, o.clock, o.spaces + '台', o.incidents + '件', o.reason ?? (o === chosen ? '✓ 推奨' : '候補')].map((v,i) =>
            <Text key={i} style={[s.td, { flex: weights[i] }, o === chosen && s.best]}>{v}</Text>)}
        </View>)}
      </View>
      <Text style={s.small}>空き台数と事故件数は架空の値です。改善基準告示のうち連続運転と休憩時間のみを確認します。</Text>
    </View>
    <View style={s.section}>
      <Heading icon="wind" title="温度とCO₂から換気・冷房を案内" />
      <Text style={s.body}>{locked ? `${air.cabin.toFixed(1)} °C　・　${air.co2} ppm　　${air.message}`
        : '車内のCO₂が上がったら換気を、暑くなったら冷房の調整を促します。'}</Text>
      <Text style={s.small}>実際に眠気を感じたら、予測や空調に頼らず安全な場所で休憩してください。</Text>
    </View>
  </View>;
});
const weights = [1.5, .83, .72, .7, 1.25];
const s = StyleSheet.create({
  story: { flexGrow: 1, flexShrink: 1, width: '100%', maxWidth: 520, gap: 9 },
  hero: { color: '#103e36', fontSize: 29, lineHeight: 39, fontWeight: '800', letterSpacing: -0.9 },
  intro: { fontSize: 15, lineHeight: 23, color: colors.sub },
  section: { paddingVertical: 13, paddingHorizontal: 15, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: '#fff', gap: 7 },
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
  table: { gap: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6 },
  th: { color: colors.faint, fontSize: 11, fontWeight: '600' },
  td: { color: colors.sub, fontSize: 12, fontVariant: ['tabular-nums'] },
  best: { color: colors.accentOnSoft, fontWeight: '800' },
  highlight: { backgroundColor: colors.accentSoft },
  locked: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  link: { color: colors.accent, fontWeight: '700', fontSize: 13 },
});
