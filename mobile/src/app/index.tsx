import { useReducer, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import {
  advice,
  areas,
  clock,
  initial,
  modes,
  plan,
  sleep,
  update,
  type Action,
  type Shift,
} from '@/lib/taxi';

const ink = '#102942',
  teal = '#007363',
  gray = '#52687b',
  light = '#edf3f5',
  mint = '#86f3d1',
  gold = '#ffd057',
  red = '#ac372c',
  orange = '#ea9635';

type Send = (a: Action) => void;

/* ---------- shared pieces ---------- */

function Btn({
  label,
  onPress,
  kind = 'main',
  small = false,
}: {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'soft' | 'warn' | 'dark';
  small?: boolean;
}) {
  const bg = { main: teal, soft: light, warn: '#fff0ec', dark: '#24384a' }[kind];
  const fg = { main: 'white', soft: ink, warn: red, dark: 'white' }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        c.button,
        small && { minHeight: 38, padding: 8 },
        { backgroundColor: bg, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={{ textAlign: 'center', fontSize: small ? 13 : 15, fontWeight: '700', color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Tabs({
  values,
  current,
  choose,
  dark = false,
}: {
  values: readonly string[];
  current: string;
  choose: (i: number) => void;
  dark?: boolean;
}) {
  return (
    <View style={[c.strip, dark && { backgroundColor: '#1d3346' }]}>
      {values.map((v, i) => {
        const on = v === current;
        return (
          <Pressable
            key={v}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => choose(i)}
            style={[c.tab, on && { backgroundColor: dark ? teal : 'white', borderColor: dark ? teal : '#b9d3d1' }]}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: on ? (dark ? 'white' : teal) : dark ? '#9fb6c6' : gray }}>
              {v}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function City() {
  return (
    <Svg width="100%" height={84} viewBox="0 0 450 110" preserveAspectRatio="xMidYMax slice" accessible={false}>
      <Circle cx={348} cy={28} r={20} fill="#ffe8a8" />
      <Circle cx={340} cy={21} r={18} fill={ink} />
      {[45, 65, 37, 20, 40, 25, 60, 33, 52, 20, 39, 62, 46, 29, 63].map((h, i) => (
        <Rect key={i} x={i * 31} y={90 - h} width={29} height={h} fill={i % 2 ? '#234761' : '#1b3d59'} />
      ))}
      {Array.from({ length: 60 }, (_, i) => (
        <Rect key={i} x={(i * 47) % 450} y={((i * 13) % 24) + 57} width={4} height={3} fill={i % 5 ? '#498199' : '#ffdf96'} />
      ))}
      <Path d="M0 89H450" stroke="#6891a1" strokeWidth={2} />
      <Path d="M0 102H450" stroke="#487288" strokeWidth={2} strokeDasharray="32 21" />
      <Rect x={210} y={32} width={20} height={10} rx={3} fill={mint} />
      <Path d="M160 86V62L179 58L195 40H248L273 59L300 63Q308 64 308 74V86Z" fill={gold} />
      <Path d="M188 59L200 44H216V59ZM221 44H245L265 59H221Z" fill={ink} />
      <Path d="M161 69H302M219 59V85" stroke={ink} strokeWidth={2} />
      {[187, 279].map((x) => (
        <Circle key={x} cx={x} cy={85} r={9} fill="white" stroke="#091b2c" strokeWidth={6} />
      ))}
    </Svg>
  );
}

/* ---------- device frame ---------- */

function Device({
  kind,
  time,
  maxWidth,
  children,
}: {
  kind: 'phone' | 'tablet';
  time: string;
  maxWidth: number;
  children: ReactNode;
}) {
  const phone = kind === 'phone';
  const w = Math.min(phone ? 392 : 780, maxWidth);
  const h = phone ? Math.min(800, Math.round(w * 2.05)) : Math.round(w * 0.74);
  return (
    <View
      style={{
        width: w,
        height: h,
        backgroundColor: '#1b1d20',
        borderRadius: phone ? 46 : 30,
        padding: phone ? 11 : 16,
        shadowColor: '#0b1620',
        shadowOpacity: 0.22,
        shadowRadius: 30,
        shadowOffset: { width: 0, height: 14 },
      }}
    >
      <View style={{ flex: 1, backgroundColor: '#f1f5f7', borderRadius: phone ? 36 : 16, overflow: 'hidden' }}>
        <View style={c.status}>
          <Text style={c.statusText}>{time}</Text>
          {phone && <View style={c.island} />}
          <Text style={c.statusText}>{phone ? '5G ▮▮▮' : 'Wi-Fi ▮▮▮'}</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: phone ? 12 : 16, gap: 12, paddingBottom: 28 }}>
          {children}
        </ScrollView>
        {phone && (
          <View pointerEvents="none" style={c.homeWrap}>
            <View style={c.home} />
          </View>
        )}
      </View>
    </View>
  );
}

/* ---------- inside the device: driver ---------- */

function DriverScreen({ s, send }: { s: Shift; send: Send }) {
  const [title, detail] = advice(s);
  const live = s.phase === '営業中';
  const urgent = s.phase === '要連絡' || s.phase === '相談中';
  const breaks = (
    <View style={c.row}>
      <Btn label="駐車して仮眠" onPress={() => send('nap')} />
      <Btn label="通常の休憩" kind="soft" onPress={() => send('rest')} />
    </View>
  );
  return (
    <>
      <View style={c.row}>
        <Text style={{ fontWeight: '900', fontSize: 17, color: ink }}>
          RestPilot <Text style={{ color: teal }}>Taxi</Text>
        </Text>
        <View style={[c.pill, { backgroundColor: live ? '#e5f6f0' : urgent ? '#fff0ec' : light }]}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: live ? teal : urgent ? red : ink }}>
            {live ? s.mode : s.phase}
          </Text>
        </View>
      </View>

      <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: ink }}>
        <View style={{ padding: 16, paddingBottom: 0, gap: 7 }}>
          <Text style={{ color: mint, fontWeight: '700', fontSize: 12 }}>
            {areas[s.area]}エリア　・　前回の休憩終了 {clock(s.last)}
          </Text>
          <Text accessibilityLiveRegion="polite" style={{ color: urgent ? '#ffb8a5' : 'white', fontSize: 21, fontWeight: '800' }}>
            {title}
          </Text>
          <Text style={{ color: '#d5e6ee', lineHeight: 20, fontSize: 13 }}>{detail}</Text>
        </View>
        <City />
      </View>

      {live && s.mode === '空車' && breaks}
      {live && s.mode === '客待ち' && (
        <Text style={c.note}>待機列を離れて空車にすると、休憩を開始できます。</Text>
      )}
      {live && s.mode === '実車' && (
        <Text style={c.note}>走行中は操作不要です。降車後に提案を更新します。</Text>
      )}
      {live && <Btn label="眠気を感じた" kind="warn" onPress={() => send('sleepy')} />}

      {s.phase === '要連絡' && <Btn label="停車・安全確保・連絡済み" onPress={() => send('park')} />}
      {s.phase === '相談中' && (
        <>
          <Text style={c.note}>管理者と相談のうえ、休憩する場合</Text>
          {breaks}
        </>
      )}
      {(s.phase === '仮眠中' || s.phase === '休憩中') && (
        <Btn label={s.nap ? '起床した（20分）' : '休憩を終了（15分）'} onPress={() => send('wake')} />
      )}
      {s.phase === '再開前確認' && (
        <>
          <Btn label="眠い・不安がある　管理者に相談" kind="warn" onPress={() => send('more')} />
          <Btn label="眠気なし　再開手順へ" kind="soft" onPress={() => send('clear')} />
        </>
      )}
      {s.phase === '手順確認' && (
        <>
          <Btn label="会社の再開手順を完了" onPress={() => send('resume')} />
          <Btn label="不安がある　相談へ" kind="warn" onPress={() => send('more')} />
        </>
      )}

      <View style={c.card}>
        <Text style={c.cardTitle}>乗務記録</Text>
        {s.log.slice(0, 5).map((v, i) => (
          <Text key={i} style={[c.copy, i === 0 && { color: teal, fontWeight: '700' }]}>
            {v}
          </Text>
        ))}
        <Text style={c.note}>
          降車 {s.trips} 組　・　客待ち {s.waiting} 分　・　休憩 {s.minutes} 分
        </Text>
      </View>
    </>
  );
}

/* ---------- inside the device: fleet manager ---------- */

function FleetScreen({ s }: { s: Shift }) {
  const live = s.phase === '営業中';
  const urgent = s.phase === '要連絡' || s.phase === '相談中';
  const others = [
    { id: '02', area: '新宿', status: '実車', last: '21:10', note: '' },
    { id: '03', area: '八王子', status: '休憩中', last: '—', note: '22:15 から' },
    { id: '04', area: '調布', status: '空車', last: '21:40', note: '' },
  ];
  return (
    <>
      <View style={c.row}>
        <Text style={{ fontWeight: '900', fontSize: 18, color: ink }}>
          RestPilot <Text style={{ color: teal }}>運行管理</Text>
        </Text>
        <Text style={{ color: gray, fontSize: 13, fontWeight: '700' }}>
          {s.now >= 1440 ? '翌 ' : ''}
          {clock(s.now)}　稼働 4 台
        </Text>
      </View>

      {urgent && (
        <View style={[c.card, { backgroundColor: '#fff0ec', borderWidth: 1, borderColor: '#f2c3b8' }]}>
          <Text style={{ color: red, fontWeight: '800', fontSize: 16 }}>車両 01　{s.phase}</Text>
          <Text style={c.copy}>
            乗務員の安全を確認し、追加休憩・交代・帰庫を調整してください。
          </Text>
        </View>
      )}

      <View style={c.card}>
        <View style={[c.row, { paddingBottom: 4, borderBottomWidth: 1, borderColor: light }]}>
          {['車両', 'エリア', '状態', '直近の休憩終了'].map((h) => (
            <Text key={h} style={[c.note, c.cell]}>
              {h}
            </Text>
          ))}
        </View>
        <View style={[c.row, { backgroundColor: urgent ? '#fff7f4' : '#f2fbf8', borderRadius: 8, paddingVertical: 6 }]}>
          {['01', areas[s.area], live ? s.mode : s.phase, clock(s.last)].map((t, i) => (
            <Text
              key={i}
              style={[c.copy, c.cell, { fontWeight: '800' }, i === 2 && { color: urgent ? red : teal }]}
            >
              {t}
            </Text>
          ))}
        </View>
        {others.map((o) => (
          <View key={o.id} style={[c.row, { paddingVertical: 4 }]}>
            {[o.id, o.area, o.status + (o.note ? ' ' + o.note : ''), o.last].map((t, i) => (
              <Text key={i} style={[c.copy, c.cell, { color: gray }]}>
                {t}
              </Text>
            ))}
          </View>
        ))}
      </View>

      <View style={c.card}>
        <Text style={c.cardTitle}>車両 01　営業・休憩の集計</Text>
        <Text style={c.copy}>降車 {s.trips} 組　／　客待ち {s.waiting} 分</Text>
        <Text style={c.copy}>20時以降の休憩　{s.breaks} 回　計 {s.minutes} 分</Text>
        <Text style={c.note}>
          睡眠時間・予測値・自己申告の内容は管理者に表示しません。
        </Text>
      </View>
    </>
  );
}

/* ---------- outside the device: simulator ---------- */

function Simulator({
  s,
  send,
  view,
  setView,
  reset,
}: {
  s: Shift;
  send: Send;
  view: number;
  setView: (i: number) => void;
  reset: () => void;
}) {
  const p = plan(s);
  const live = s.phase === '営業中';
  return (
    <View style={c.sim}>
      <View style={c.row}>
        <Text style={c.simTitle}>シミュレーター</Text>
        <Pressable accessibilityRole="button" onPress={reset} hitSlop={8}>
          <Text style={{ color: mint, fontWeight: '700', fontSize: 13 }}>↺ リセット</Text>
        </Pressable>
      </View>
      <Text style={c.simNote}>隔日勤務デモ　07:30 − 翌02:00　・　架空データ</Text>

      <Text style={c.simLabel}>表示する端末</Text>
      <Tabs dark values={['乗務員（スマホ）', '運行管理者（タブレット）']} current={view ? '運行管理者（タブレット）' : '乗務員（スマホ）'} choose={setView} />

      <Text style={c.simLabel}>
        時刻　{s.now >= 1440 ? '翌 ' : ''}
        {clock(s.now)}
      </Text>
      {live ? (
        <Btn label="＋15分 進める" kind="dark" small onPress={() => send('advance')} />
      ) : (
        <Text style={c.simNote}>
          {s.phase === '確認完了' || s.phase === '帰庫時刻'
            ? 'シナリオ終了。リセットでやり直せます。'
            : '営業中断中は、端末の操作で進みます。'}
        </Text>
      )}

      {live && (
        <>
          <Text style={c.simLabel}>メーター（配車システム連動の想定）</Text>
          {s.mode === '実車' ? (
            <Btn label="降車完了（＋20分）→ 空車" kind="dark" small onPress={() => send('空車')} />
          ) : (
            <Tabs dark values={modes} current={s.mode} choose={(i) => send(modes[i])} />
          )}

          <Text style={c.simLabel}>現在地エリア（GPS の想定）</Text>
          <Tabs dark values={areas} current={areas[s.area]} choose={(value) => send({ field: 'area', value })} />

          <Text style={c.simLabel}>昨夜の睡眠（乗務前の自己申告の想定）</Text>
          <Tabs dark values={sleep} current={sleep[s.night]} choose={(value) => send({ field: 'night', value })} />

          <View style={c.simBox}>
            <Text style={c.simNote}>
              注意時間帯の開始例　{clock(p.target)}
              {p.minutes > 0 ? `（あと ${p.minutes} 分）` : '（到達済み）'}
            </Text>
            {s.mode !== '実車' && (
              <>
                <Text style={{ color: 'white', fontSize: 13, fontWeight: '700' }}>
                  今すぐ乗車した場合、休憩開始が注意時間帯以降になる割合
                </Text>
                <Text style={{ color: mint, fontSize: 30, fontWeight: '900' }}>{p.overlap}%</Text>
                <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                  {p.rows.map((r) => (
                    <View
                      key={r.ride}
                      style={{ flex: r.share, backgroundColor: r.late ? orange : teal, borderRightWidth: 2, borderColor: '#162c3e' }}
                    />
                  ))}
                </View>
                {p.rows.map((r) => (
                  <Text key={r.ride} style={c.simNote}>
                    乗車 {r.ride} 分（{r.share}%）→ 休憩開始 {clock(s.now + r.ride + 10)}
                    <Text style={{ color: r.late ? orange : mint, fontWeight: '800' }}>{r.late ? '以降' : '前'}</Text>
                  </Text>
                ))}
                <Text style={c.simNote}>
                  降車後の移動 10 分と仮定。合計 30% 以上で事前休憩を提案。居眠りの確率ではありません。
                </Text>
              </>
            )}
          </View>
        </>
      )}

      <Text style={[c.simNote, { marginTop: 4 }]}>
        シミュレーション専用。数値・分布は架空の設定で、配車とは連動しません。実際の運転判断には使えません。
      </Text>
    </View>
  );
}

/* ---------- page ---------- */

export default function Taxi() {
  const [s, send] = useReducer(update, initial);
  const [view, setView] = useState(0);
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const tablet = view === 1;
  const deviceMax = wide ? width - 420 - 72 : width - 28;
  const time = (s.now >= 1440 ? '翌' : '') + clock(s.now);
  const reset = () => {
    send('reset');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0f2131' }}>
      <ScrollView contentContainerStyle={{ alignItems: 'center', padding: wide ? 28 : 14, paddingBottom: 48 }}>
        <View
          style={{
            width: '100%',
            maxWidth: 1260,
            flexDirection: wide ? 'row' : 'column',
            alignItems: wide ? 'flex-start' : 'center',
            justifyContent: 'center',
            gap: wide ? 36 : 20,
          }}
        >
          <View style={{ alignItems: 'center' }}>
            <Device kind={tablet ? 'tablet' : 'phone'} time={time} maxWidth={deviceMax}>
              {tablet ? <FleetScreen s={s} /> : <DriverScreen s={s} send={send} />}
            </Device>
          </View>
          <View style={{ width: wide ? 400 : '100%', maxWidth: 520 }}>
            <Simulator s={s} send={send} view={view} setView={setView} reset={reset} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const c = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: { padding: 14, gap: 8, borderRadius: 16, backgroundColor: 'white' },
  cardTitle: { color: ink, fontWeight: '800', fontSize: 15 },
  note: { color: gray, fontSize: 12, lineHeight: 18 },
  copy: { color: ink, fontSize: 13, lineHeight: 20 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  cell: { flex: 1, textAlign: 'center' },
  strip: { backgroundColor: light, flexDirection: 'row', padding: 4, borderRadius: 12 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  button: { flexGrow: 1, flexBasis: 0, padding: 12, minHeight: 46, borderRadius: 12, justifyContent: 'center' },
  status: {
    height: 30,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusText: { fontSize: 11, fontWeight: '800', color: ink, width: 64 },
  island: { width: 78, height: 20, borderRadius: 999, backgroundColor: '#1b1d20' },
  homeWrap: { position: 'absolute', left: 0, right: 0, bottom: 7, alignItems: 'center' },
  home: { width: 110, height: 4, borderRadius: 2, backgroundColor: '#9fb0bd' },
  sim: { backgroundColor: '#162c3e', borderRadius: 20, padding: 18, gap: 10, borderWidth: 1, borderColor: '#24425a' },
  simTitle: { color: 'white', fontSize: 18, fontWeight: '800' },
  simLabel: { color: '#cfe0ea', fontSize: 12, fontWeight: '800', marginTop: 6 },
  simNote: { color: '#9fb6c6', fontSize: 12, lineHeight: 18 },
  simBox: { backgroundColor: '#0f2131', borderRadius: 14, padding: 12, gap: 6, marginTop: 4 },
});
