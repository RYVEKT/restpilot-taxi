import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/lib/theme';
import { formatDuration } from '@/lib/format';
import { tripScenario, type Scenario } from '@/lib/tripScenario';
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

// Keep route and breakfast fixed so the comparison isolates one change.
function comparePlans({ sleep, breakfast, chosen, options }: Scenario) {
  if (!chosen) return null;
  for (const minutes of sleeps) {
    if (minutes === sleep) continue;
    const other = tripScenario(minutes, breakfast, options);
    if (other.chosen && other.chosen.id !== chosen.id) {
      return { label: '睡眠が' + formatDuration(minutes) + 'なら', stop: other.chosen };
    }
  }
  const full = options.map(o => o.id === chosen.id ? { ...o, spaces: 0 } : o);
  const other = tripScenario(sleep, breakfast, full);
  return other.chosen ? { label: chosen.name + 'が満車なら', stop: other.chosen } : null;
}

export const TripStory = memo(function TripStory({ scenario, setSleep, setBreakfast, locked, air, reset }: {
  scenario: Scenario; setSleep: (n: number) => void; setBreakfast: (time: string) => void;
  locked: boolean; air: ReturnType<typeof cabinAt>; reset: () => void;
}) {
  const { window, sleep, breakfast, chosen, options, rec } = scenario;
  const comparison = useMemo(() => comparePlans(scenario), [scenario]);
  const [expanded, setExpanded] = useState(false);
  return <View style={s.story} testID="trip-story">
    <View style={s.section}>
      <Heading icon="moon" title="その日の眠気を出発前に予測" />
      <Text style={s.body}>ウェアラブルで測った睡眠時間と今朝の朝食時刻から、運転中に眠くなりそうな時間帯を予測します。</Text>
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
      <Text style={s.small}>睡眠と朝食の情報は運行管理者に共有しません。</Text>
    </View>
    <View style={s.section}>
      <Heading icon="route" title="同じルートでも、今日の自分に合う休憩を" />
      <Text style={s.factors}>眠気予測 × 経路・到着時刻 × SA・PAの空き × 運転時間の基準</Text>
      <Text style={s.body}>眠気が出る前に着ける、空きのあるSA・PAを絞り込みます。休憩の前後とも連続運転の上限を超えないように、休む場所と時刻を提案します。</Text>
      {chosen ? <View style={s.examples}>
        <View style={[s.result, s.highlight]}>
          <Text style={s.duration}>今回の睡眠は{formatDuration(sleep)}　朝食は{breakfast}</Text>
          <Text style={s.best}>{chosen.clock}から{chosen.name}で{rec.rest_minutes}分休憩</Text>
        </View>
        {comparison && <View style={[s.result, s.normal]}>
          <Text style={s.duration}>{comparison.label}</Text>
          <Text style={s.name}>{comparison.stop.clock}から{comparison.stop.name}で休憩</Text>
        </View>}
      </View> : <Text style={[s.rule, s.over]}>条件を満たす休憩場所がありません。配車の見直しが必要です。</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} testID="stop-comparison"
        onPress={() => setExpanded(value => !value)} style={s.toggle}>
        <Text style={s.link}>{expanded ? '比較を閉じる' : 'SA・PAごとの到着時刻と運転時間を比較'}</Text>
        <Text style={s.link}>{expanded ? '−' : '＋'}</Text>
      </Pressable>
      {expanded && <>
        <Text style={s.rule}>連続運転は原則4時間以内　／　今回は{rec.rest_minutes}分休憩</Text>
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
      </>}
    </View>
    <View style={s.section}>
      <Heading icon="wind" title="車内の変化を捉え、換気や冷房の調整を促す" />
      <Text style={s.body}>CO₂濃度が上がると「窓を開けて換気しましょう」、車内が暑くなると「冷房を調整しましょう」と案内。ドライバーがセンサーの数値を見続けなくても、何をすればよいか分かります。</Text>
      {locked && <View style={[s.result, air.alert ? s.warn : s.normal]}>
        <Text style={s.duration}>車内温度 {air.cabin.toFixed(1)} °C　　CO₂ {air.co2} ppm</Text>
        <Text style={s.rule}>{air.message}</Text>
      </View>}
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
  factors: { color: colors.accent, fontSize: 14, fontWeight: '700', lineHeight: 22 },
  examples: { gap: 5 },
  result: { paddingHorizontal: 12, paddingVertical: 10, gap: 4, borderRadius: 10 },
  normal: { backgroundColor: colors.bg },
  warn: { backgroundColor: '#fff3dc' },
  toggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40, gap: 4 },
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
  link: { flexShrink: 1, color: colors.accent, fontWeight: '700', fontSize: 13 },
});
