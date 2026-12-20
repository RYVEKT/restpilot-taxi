import { useReducer, useState } from 'react';
import {
  Pressable,
  Text,
  View,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import {
  areas,
  sleep,
  modes,
  initial,
  update,
  plan,
  clock,
  advice,
  type Action,
} from '@/lib/taxi';
const ink = '#102942',
  teal = '#007363',
  gray = '#52687b',
  light = '#edf3f5',
  mint = '#86f3d1',
  gold = '#ffd057',
  red = '#ac372c';
function City() {
  return (
    <Svg
      width="100%"
      height={100}
      viewBox="0 0 450 110"
      preserveAspectRatio="xMidYMax slice"
      accessible={false}
    >
      <Circle cx={348} cy={28} r={20} fill="#ffe8a8" />
      <Circle cx={340} cy={21} r={18} fill={ink} />
      {[12, 48, 100, 135, 185, 255, 300, 412].map((x, i) => (
        <Circle key={x} cx={x} cy={8 + ((i * 19) % 47)} r={1.2} fill={mint} />
      ))}
      {[45, 65, 37, 20, 40, 25, 60, 33, 52, 20, 39, 62, 46, 29, 63].map(
        (h, i) => (
          <Rect
            key={i}
            x={i * 31}
            y={90 - h}
            width={29}
            height={h}
            fill={i % 2 ? '#234761' : '#1b3d59'}
          />
        ),
      )}
      {Array.from({ length: 72 }, (_, i) => (
        <Rect
          key={i}
          x={(i * 47) % 450}
          y={((i * 13) % 24) + 57}
          width={4}
          height={3}
          fill={i % 5 ? '#498199' : '#ffdf96'}
        />
      ))}
      <Path d="M0 89H450" stroke="#6891a1" strokeWidth={2} />
      <Path
        d="M0 102H450"
        stroke="#487288"
        strokeWidth={2}
        strokeDasharray="32 21"
      />
      <Path d="M109 65h52m-82 9h70m-24 8h31" stroke={mint} strokeWidth={2} />
      <Rect x={210} y={32} width={20} height={10} rx={3} fill={mint} />
      <Path
        d="M160 86V62L179 58L195 40H248L273 59L300 63Q308 64 308 74V86Z"
        fill={gold}
      />
      <Path d="M188 59L200 44H216V59ZM221 44H245L265 59H221Z" fill={ink} />
      <Path d="M161 69H302M219 59V85" stroke={ink} strokeWidth={2} />
      <Path d="M308 70L365 85H308Z" fill="#ffe9a7" opacity={0.48} />
      {[187, 279].map((x) => (
        <Circle
          key={x}
          cx={x}
          cy={85}
          r={9}
          fill="white"
          stroke="#091b2c"
          strokeWidth={6}
        />
      ))}
    </Svg>
  );
}
export default function Taxi() {
  const [s, send] = useReducer(update, initial);
  const [fleet, setFleet] = useState(false);
  const wide = useWindowDimensions().width >= 880;
  const p = plan(s),
    [title, detail] = advice(s),
    live = s.phase === '営業中',
    free = s.mode === '空車',
    urgent = ['要連絡', '相談中'].includes(s.phase);
  const button = (label: string, a: Action, kind = 'main') => (
    <Pressable
      accessibilityRole="button"
      onPress={() => send(a)}
      style={({ pressed }) => [
        c.button,
        {
          opacity: pressed ? 0.7 : 1,
          backgroundColor:
            kind === 'main' ? teal : kind === 'warn' ? '#fff0ec' : light,
        },
      ]}
    >
      <Text
        style={{
          textAlign: 'center',
          fontSize: 15,
          fontWeight: '700',
          color: kind === 'main' ? 'white' : kind === 'warn' ? red : ink,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
  function tabs(
    values: readonly string[],
    current: string,
    choose: (i: number) => void,
  ) {
    return (
      <View style={c.strip}>
        {values.map((v, i) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: v === current }}
            onPress={() => choose(i)}
            key={v}
            style={[
              c.tab,
              v === current && {
                backgroundColor: 'white',
                borderColor: '#b9d3d1',
              },
            ]}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: '700',
                color: v === current ? teal : gray,
              }}
            >
              {v}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }
  const history = (
    <View style={c.card}>
      <Text style={c.title}>乗務記録</Text>
      {s.log.slice(0, 6).map((v, i) => (
        <Text
          key={i}
          style={[c.copy, i === 0 && { color: teal, fontWeight: '700' }]}
        >
          {v}
        </Text>
      ))}
      <Text style={c.note}>
        累計 {s.trips} 組　・　客待ち {s.waiting} 分　・　20時以降の休憩{' '}
        {s.minutes} 分
      </Text>
    </View>
  );
  const breaks = (
    <View style={c.row}>
      {button('駐車して仮眠', 'nap')}
      {button('通常の休憩', 'rest', 'soft')}
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f1f5f7' }}>
      <ScrollView contentContainerStyle={{ alignItems: 'center' }}>
        <View
          style={{
            width: '100%',
            maxWidth: 1090,
            padding: wide ? 28 : 14,
            gap: 16,
            paddingBottom: 55,
          }}
        >
          <View style={c.row}>
            <Text
              style={{
                fontWeight: '900',
                fontSize: 23,
                color: ink,
                letterSpacing: -0.8,
              }}
            >
              RestPilot <Text style={{ color: teal }}>Taxi</Text>
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                send('reset');
                setFleet(false);
              }}
              hitSlop={8}
            >
              <Text style={c.link}>↺　リセット</Text>
            </Pressable>
          </View>
          <View
            style={[
              c.row,
              !wide && { flexDirection: 'column', alignItems: 'stretch' },
            ]}
          >
            <Text style={c.note}>
              隔日勤務デモ　 /　 07:30 − 翌02:00　 /　 架空データ
            </Text>
            <View style={wide ? { width: 300 } : null}>
              {tabs(
                ['乗務員', '運行管理者'],
                fleet ? '運行管理者' : '乗務員',
                (i) => setFleet(i === 1),
              )}
            </View>
          </View>
          {fleet ? (
            <>
              <View style={c.card}>
                <Text style={c.title}>運行管理　／　車両 01</Text>
                <Text
                  style={{
                    color: urgent ? red : teal,
                    fontSize: 24,
                    fontWeight: '800',
                  }}
                >
                  {clock(s.now)}　{live ? s.mode : s.phase}
                </Text>
                <Text style={c.copy}>
                  {areas[s.area]}エリア　・　直近の休憩終了 {clock(s.last)}
                </Text>
                <Text style={c.copy}>
                  {urgent
                    ? '連絡対応が必要です。乗務員の安全を確認し、交代や追加休憩を調整してください。'
                    : live
                      ? '営業中です。客待ちは勤務として集計します。'
                      : '営業を中断しています。再開状況を確認してください。'}
                </Text>
                <Text style={c.note}>
                  同じ端末での表示例です。睡眠時間・予測値・自己申告の内容は表示しません。外部送信はありません。
                </Text>
              </View>
              <View style={c.card}>
                <Text style={c.title}>営業・休憩の集計</Text>
                <Text style={c.copy}>
                  降車 {s.trips} 組　／　客待ち {s.waiting} 分
                </Text>
                <Text style={c.copy}>
                  20時以降の休憩　{s.breaks} 回　計 {s.minutes} 分
                </Text>
              </View>
            </>
          ) : (
            <View
              style={{
                flexDirection: wide ? 'row' : 'column',
                gap: 16,
                alignItems: 'stretch',
              }}
            >
              <View style={[{ gap: 14 }, wide && { flex: 1 }]}>
                <View
                  style={{
                    borderRadius: 22,
                    overflow: 'hidden',
                    backgroundColor: 'white',
                  }}
                >
                  <View style={{ backgroundColor: ink }}>
                    <View style={{ padding: 20, paddingBottom: 0, gap: 9 }}>
                      <View style={c.row}>
                        <Text style={{ color: mint, fontWeight: '700' }}>
                          {areas[s.area]}エリア　 /　 {live ? s.mode : s.phase}
                        </Text>
                        <Text
                          style={{
                            color: 'white',
                            fontSize: 23,
                            fontWeight: '800',
                          }}
                        >
                          {s.now >= 1440 ? '翌 ' : ''}
                          {clock(s.now)}
                        </Text>
                      </View>
                      <Text
                        accessibilityLiveRegion="polite"
                        style={{
                          color: urgent ? '#ffb8a5' : 'white',
                          fontSize: wide ? 27 : 23,
                          fontWeight: '800',
                        }}
                      >
                        {title}
                      </Text>
                      <Text
                        style={{
                          color: '#d5e6ee',
                          lineHeight: 22,
                          fontSize: 14,
                        }}
                      >
                        {detail}
                        {live && free
                          ? ' ' +
                            clock(p.target) +
                            '以降に休憩開始となる例は' +
                            p.overlap +
                            '%。'
                          : ''}
                      </Text>
                    </View>
                    <City />
                  </View>
                  <View style={{ padding: 17, gap: 12 }}>
                    {live && (
                      <>
                        {s.mode !== '実車' &&
                          tabs(modes, s.mode, (i) => send(modes[i]))}
                        {free
                          ? breaks
                          : s.mode === '実車'
                            ? button('20分後に降車完了 →', '空車')
                            : button('待機列を離れて空車へ', '空車')}
                        <View style={c.row}>
                          {button('＋15分 進める', 'advance', 'soft')}
                          {button('眠気を感じた', 'sleepy', 'warn')}
                        </View>
                      </>
                    )}
                    {s.phase === '要連絡' &&
                      button('停車・安全確保・連絡済み（想定）', 'park')}
                    {s.phase === '相談中' && (
                      <>
                        <Text style={c.note}>
                          管理者との相談後、休憩する場合
                        </Text>
                        {breaks}
                      </>
                    )}
                    {(s.phase === '仮眠中' || s.phase === '休憩中') &&
                      button(
                        s.nap ? '20分後に起床 →' : '15分後に休憩終了 →',
                        'wake',
                      )}
                    {s.phase === '再開前確認' && (
                      <>
                        {button(
                          '眠い・不安がある　管理者に相談',
                          'more',
                          'warn',
                        )}
                        {button('眠気なし　再開手順を確認', 'clear', 'soft')}
                      </>
                    )}
                    {s.phase === '手順確認' && (
                      <>
                        {button('会社の手順を完了（想定）', 'resume')}
                        {button('不安がある　相談へ', 'more', 'warn')}
                      </>
                    )}
                    {(s.phase === '帰庫時刻' || s.phase === '確認完了') &&
                      button('もう一度試す', 'reset')}
                    <Text style={c.note}>
                      前回の休憩終了 {clock(s.last)}　・　経過 {s.now - s.last}{' '}
                      分
                    </Text>
                  </View>
                </View>
                {wide && history}
              </View>
              <View style={[{ gap: 14 }, wide && { flex: 1.12 }]}>
                {live && (
                  <View style={c.card}>
                    <Text style={c.title}>
                      {s.mode === '実車'
                        ? '降車後に再計算します'
                        : '次の乗車で休憩が遅れる？'}
                    </Text>
                    <Text style={c.note}>
                      条件を切り替えて、提案の変化を比較できます。
                    </Text>
                    {tabs(areas, areas[s.area], (value) =>
                      send({ field: 'area', value }),
                    )}
                    <Text style={c.link}>昨夜の睡眠　・　端末内のみ</Text>
                    {tabs(sleep, sleep[s.night], (value) =>
                      send({ field: 'night', value }),
                    )}
                    <View
                      style={{
                        backgroundColor: '#e5f6f0',
                        borderRadius: 14,
                        padding: 14,
                        gap: 5,
                      }}
                    >
                      <Text style={c.link}>
                        注意時間帯の開始例　{clock(p.target)}　
                        {p.minutes > 0
                          ? 'まで ' + p.minutes + ' 分'
                          : '到達済み'}
                      </Text>
                      {s.mode !== '実車' && (
                        <>
                          <Text
                            style={{
                              fontWeight: '800',
                              fontSize: 16,
                              color: ink,
                            }}
                          >
                            休憩開始がこの時刻以降になる割合
                          </Text>
                          <Text
                            style={{
                              fontWeight: '900',
                              fontSize: 34,
                              color: teal,
                            }}
                          >
                            {p.overlap}%
                          </Text>
                          <View
                            style={{
                              flexDirection: 'row',
                              height: 10,
                              borderRadius: 6,
                              overflow: 'hidden',
                            }}
                          >
                            {p.rows.map((r) => (
                              <View
                                key={r.ride}
                                style={{
                                  flex: r.share,
                                  backgroundColor: r.late ? '#ea9635' : teal,
                                  borderRightWidth: 2,
                                  borderColor: '#e5f6f0',
                                }}
                              />
                            ))}
                          </View>
                        </>
                      )}
                    </View>
                    {s.mode !== '実車' && (
                      <>
                        <Text style={c.note}>
                          今すぐ乗車した場合　／　降車後の移動を10分と仮定
                        </Text>
                        <View style={c.row}>
                          {['乗車時間', '構成比', '休憩開始', '判定'].map(
                            (t) => (
                              <Text key={t} style={[c.note, c.cell]}>
                                {t}
                              </Text>
                            ),
                          )}
                        </View>
                        {p.rows.map((r) => (
                          <View key={r.ride} style={c.row}>
                            {[
                              r.ride + '分',
                              r.share + '%',
                              clock(s.now + r.ride + 10),
                              r.late ? '以降' : '前',
                            ].map((t, i) => (
                              <Text
                                key={i}
                                style={[
                                  c.copy,
                                  c.cell,
                                  i === 3 && {
                                    color: r.late ? '#a35300' : teal,
                                    fontWeight: '800',
                                  },
                                ]}
                              >
                                {t}
                              </Text>
                            ))}
                          </View>
                        ))}
                        <Text style={c.note}>
                          橙は注意時間帯の開始以降。合計30%以上で事前休憩を提案するデモです。居眠りの確率ではありません。
                        </Text>
                      </>
                    )}
                  </View>
                )}
                {!wide && history}
                <View style={c.card}>
                  <Text style={c.title}>デモの使い方</Text>
                  <Text style={c.copy}>
                    「実車」で降車後の変化を確認。「客待ち」で15分進めると、休憩に含まれず時間が経過します。空車で仮眠を選ぶと起床後の確認を試せます。
                  </Text>
                </View>
              </View>
            </View>
          )}
          <Text style={c.note}>
            シミュレーション専用。睡眠別の時刻・乗車分布・休憩時間は架空の設定で、配車とは連動しません。実際の運転判断には使えません。運転中は操作せず、眠気を感じたら安全な場所に停車し、休憩してください。
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const c = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  card: { padding: 18, gap: 12, borderRadius: 20, backgroundColor: 'white' },
  title: { color: ink, fontWeight: '800', fontSize: 19 },
  note: { color: gray, fontSize: 12, lineHeight: 19 },
  copy: { color: ink, fontSize: 14, lineHeight: 22 },
  link: { color: teal, fontSize: 13, fontWeight: '700' },
  strip: {
    backgroundColor: light,
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  button: {
    flexGrow: 1,
    padding: 12,
    minHeight: 46,
    borderRadius: 12,
    justifyContent: 'center',
  },
  cell: { flex: 1, textAlign: 'center' },
});
