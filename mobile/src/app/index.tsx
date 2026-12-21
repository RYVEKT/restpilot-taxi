import { useReducer, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { ArchitectureDiagram } from '@/components/ArchitectureDiagram';
import { RyvektFooter } from '@/components/RyvektFooter';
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
import { colors, elevation, monoFont, sansFont, tabularNums } from '@/lib/theme';

type Send = (a: Action) => void;

function openExternal(url: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  void Linking.openURL(url);
}

/* ---------- shared Swiss UI pieces ---------- */

function RyvektMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Rect x={1} y={1} width={22} height={22} stroke={colors.ink} strokeWidth={1.75} />
      <Path
        d="M7.5 16.5V7.5H13.2C15.1 7.5 16.3 8.5 16.3 10.2C16.3 11.6 15.4 12.6 13.9 12.8L16.8 16.5H14.5L11.9 13.1H9.4V16.5H7.5ZM9.4 11.4H12.9C13.9 11.4 14.4 10.9 14.4 10.2C14.4 9.4 13.9 9 12.9 9H9.4V11.4Z"
        fill={colors.ink}
      />
    </Svg>
  );
}

function Btn({
  label,
  onPress,
  kind = 'main',
  small = false,
}: {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'soft' | 'warn' | 'accent';
  small?: boolean;
}) {
  const palette = {
    main: { bg: colors.ink, fg: '#FFFFFF', border: colors.ink },
    accent: { bg: colors.accent, fg: '#FFFFFF', border: colors.accent },
    soft: { bg: '#FFFFFF', fg: colors.ink, border: colors.lineInteractive },
    warn: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerLine },
  }[kind];

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        c.button,
        small && c.buttonSmall,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: sansFont,
          textAlign: 'center',
          fontSize: small ? 13 : 14,
          fontWeight: '600',
          color: palette.fg,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Tabs({
  values,
  current,
  choose,
}: {
  values: readonly string[];
  current: string;
  choose: (i: number) => void;
}) {
  return (
    <View style={c.tabStrip} accessibilityRole="tablist">
      {values.map((v, i) => {
        const on = v === current;
        return (
          <Pressable
            key={v}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => choose(i)}
            style={[
              c.tabItem,
              i > 0 && c.tabDivider,
              on && c.tabItemActive,
            ]}
          >
            <Text style={[c.tabText, on && c.tabTextActive]} numberOfLines={1}>
              {v}
            </Text>
            {on && <View style={c.tabIndicator} />}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * ryvekt-web の SpecimenArt に合わせたソフトシーン模式図（夜間営業中のタクシーと都市グリッド）
 */
function CitySpecimen({ urgent, live }: { urgent: boolean; live: boolean }) {
  const signalColor = urgent ? '#F87171' : live ? '#4D8BFF' : '#34D399';
  return (
    <Svg width="100%" height={78} viewBox="0 0 420 96" preserveAspectRatio="xMidYMax slice" accessible={false}>
      {/* Deep RYVEKT Navy Night Backdrop */}
      <Rect x={0} y={0} width={420} height={96} fill={colors.navy} />

      {/* Subtle architectural skyline */}
      {[34, 52, 28, 44, 22, 58, 36, 48, 26, 40, 54, 32, 46, 30].map((h, i) => (
        <Rect
          key={i}
          x={i * 31}
          y={76 - h}
          width={27}
          height={h}
          fill={i % 2 === 0 ? '#141F48' : '#1A2756'}
        />
      ))}

      {/* Minimal window dots */}
      {[12, 42, 74, 108, 166, 200, 232, 294, 326, 358, 388].map((x, i) => (
        <Rect
          key={i}
          x={x}
          y={44 + (i % 3) * 8}
          width={4}
          height={2}
          fill={i % 3 === 0 ? '#60A5FA' : '#334880'}
        />
      ))}

      {/* Telemetry route arc */}
      <Path
        d="M24 76 Q 120 34, 210 56 T 396 76"
        stroke={signalColor}
        strokeWidth={1.5}
        strokeDasharray="4 4"
        fill="none"
        opacity={0.75}
      />

      {/* Road hairline */}
      <Line x1={0} y1={76} x2={420} y2={76} stroke="#334880" strokeWidth={1} />
      <Line x1={0} y1={88} x2={420} y2={88} stroke="#233362" strokeWidth={1} strokeDasharray="16 14" />

      {/* Minimalist Swiss Taxi silhouette */}
      <Rect x={198} y={38} width={22} height={7} rx={2} fill={signalColor} />
      <Path
        d="M150 74 V56 L168 53 L184 44 H234 L256 53 L276 57 Q282 58 282 65 V74 Z"
        fill="#F8FAFC"
      />
      <Path d="M178 55 L188 47 H207 V55 Z M212 47 H232 L248 55 H212 Z" fill={colors.navy} />
      <Line x1={152} y1={63} x2={278} y2={63} stroke="#CBD5E1" strokeWidth={1.5} />
      <Circle cx={176} cy={74} r={7.5} fill="#FFFFFF" stroke={colors.navy} strokeWidth={4} />
      <Circle cx={256} cy={74} r={7.5} fill="#FFFFFF" stroke={colors.navy} strokeWidth={4} />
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
  const w = Math.min(phone ? 388 : 760, maxWidth);
  const h = phone ? Math.min(760, Math.round(w * 1.96)) : Math.round(w * 0.72);
  return (
    <View
      style={[
        {
          width: w,
          height: h,
          backgroundColor: '#09090B',
          borderRadius: phone ? 42 : 24,
          padding: phone ? 10 : 14,
          borderWidth: 1,
          borderColor: '#27272A',
        },
        elevation.md,
      ]}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          borderRadius: phone ? 32 : 14,
          overflow: 'hidden',
        }}
      >
        <View style={c.status}>
          <Text style={[c.statusText, tabularNums]}>{time}</Text>
          {phone && <View style={c.island} />}
          <Text style={[c.statusText, { textAlign: 'right' }]}>{phone ? '5G · 98%' : 'Wi-Fi · 100%'}</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: phone ? 14 : 18, gap: 12, paddingBottom: 30 }}>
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

  const statusPillStyle = urgent
    ? { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerLine }
    : live
      ? { bg: colors.accentSoft, fg: colors.accent, border: colors.accentLine }
      : { bg: colors.surfaceMuted, fg: colors.ink, border: colors.line };

  const breaks = (
    <View style={c.row}>
      <Btn label="駐車して仮眠" kind="accent" onPress={() => send('nap')} />
      <Btn label="通常の休憩" kind="soft" onPress={() => send('rest')} />
    </View>
  );

  return (
    <>
      {/* App top bar */}
      <View style={c.row}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 6, height: 6, backgroundColor: urgent ? colors.danger : colors.accent }} />
          <Text style={c.appBrand}>
            RESTPILOT <Text style={{ color: colors.faint }}>TAXI</Text>
          </Text>
        </View>
        <View
          style={[
            c.pill,
            {
              backgroundColor: statusPillStyle.bg,
              borderColor: statusPillStyle.border,
            },
          ]}
        >
          <Text style={{ fontFamily: sansFont, fontSize: 11, fontWeight: '600', color: statusPillStyle.fg }}>
            {live ? s.mode : s.phase}
          </Text>
        </View>
      </View>

      {/* Specimen-style Next Action Card */}
      <View style={c.actionCard}>
        <View style={c.actionCardHeader}>
          <Text style={[c.microLabel, { color: urgent ? colors.danger : colors.accent }]}>
            {urgent ? 'SAFETY ACTION' : 'NEXT ACTION'}
          </Text>
          <Text style={[c.monoMeta, tabularNums]}>
            {areas[s.area]} · 前回 {clock(s.last)}
          </Text>
        </View>
        <CitySpecimen urgent={urgent} live={live} />
        <View style={{ padding: 14, gap: 6 }}>
          <Text
            accessibilityLiveRegion="polite"
            style={{
              fontFamily: sansFont,
              color: urgent ? colors.danger : colors.ink,
              fontSize: 19,
              fontWeight: '600',
              letterSpacing: -0.3,
              lineHeight: 26,
            }}
          >
            {title}
          </Text>
          <Text style={{ fontFamily: sansFont, color: colors.sub, lineHeight: 21, fontSize: 13 }}>
            {detail}
          </Text>
        </View>
      </View>

      {/* Contextual driver actions */}
      {live && s.mode === '空車' && breaks}
      {live && s.mode === '客待ち' && (
        <View style={c.infoBanner}>
          <Text style={c.note}>待機列を離れて空車にすると、休憩を開始できます。</Text>
        </View>
      )}
      {live && s.mode === '実車' && (
        <View style={c.infoBanner}>
          <Text style={c.note}>走行中は操作不要です。降車後に提案を更新します。</Text>
        </View>
      )}
      {live && <Btn label="眠気を感じた" kind="warn" onPress={() => send('sleepy')} />}

      {s.phase === '要連絡' && <Btn label="停車・安全確保・連絡済み" kind="main" onPress={() => send('park')} />}
      {s.phase === '相談中' && (
        <>
          <Text style={c.note}>管理者と相談のうえ、休憩する場合</Text>
          {breaks}
        </>
      )}
      {(s.phase === '仮眠中' || s.phase === '休憩中') && (
        <Btn label={s.nap ? '起床した（20分）' : '休憩を終了（15分）'} kind="accent" onPress={() => send('wake')} />
      )}
      {s.phase === '再開前確認' && (
        <>
          <Btn label="眠い・不安がある　管理者に相談" kind="warn" onPress={() => send('more')} />
          <Btn label="眠気なし　再開手順へ" kind="soft" onPress={() => send('clear')} />
        </>
      )}
      {s.phase === '手順確認' && (
        <>
          <Btn label="会社の再開手順を完了" kind="main" onPress={() => send('resume')} />
          <Btn label="不安がある　相談へ" kind="warn" onPress={() => send('more')} />
        </>
      )}

      {/* Log Card */}
      <View style={c.card}>
        <View style={[c.row, { paddingBottom: 6, borderBottomWidth: 1, borderColor: colors.line }]}>
          <Text style={c.cardTitle}>乗務記録</Text>
          <Text style={[c.monoMeta, tabularNums]}>LOG</Text>
        </View>
        {s.log.slice(0, 5).map((v, i) => (
          <Text
            key={i}
            style={[
              c.copy,
              tabularNums,
              i === 0 && { color: colors.accent, fontWeight: '600' },
            ]}
          >
            {v}
          </Text>
        ))}
        <View style={{ paddingTop: 6, borderTopWidth: 1, borderColor: colors.line }}>
          <Text style={[c.note, tabularNums]}>
            降車 {s.trips} 組　·　客待ち {s.waiting} 分　·　休憩 {s.minutes} 分
          </Text>
        </View>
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
      <View style={[c.row, { paddingBottom: 8, borderBottomWidth: 1, borderColor: colors.line }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 6, height: 6, backgroundColor: urgent ? colors.danger : colors.accent }} />
          <Text style={[c.appBrand, { fontSize: 14 }]}>
            RESTPILOT <Text style={{ color: colors.faint }}>FLEET CONSOLE</Text>
          </Text>
        </View>
        <Text style={[c.monoMeta, tabularNums]}>
          {s.now >= 1440 ? '翌 ' : ''}
          {clock(s.now)} · 稼働 4 台
        </Text>
      </View>

      {urgent && (
        <View style={[c.card, { backgroundColor: colors.dangerSoft, borderColor: colors.dangerLine }]}>
          <Text style={{ fontFamily: sansFont, color: colors.danger, fontWeight: '600', fontSize: 15 }}>
            車両 01　{s.phase}
          </Text>
          <Text style={c.copy}>
            乗務員の安全を確認し、追加休憩・交代・帰庫を調整してください。
          </Text>
        </View>
      )}

      <View style={c.card}>
        <View style={[c.row, { paddingBottom: 8, borderBottomWidth: 1, borderColor: colors.line }]}>
          {['車両', 'エリア', '状態', '直近の休憩終了'].map((h) => (
            <Text key={h} style={[c.microLabel, c.cell, { color: colors.faint }]}>
              {h}
            </Text>
          ))}
        </View>
        <View
          style={[
            c.row,
            {
              backgroundColor: urgent ? colors.dangerSoft : colors.accentSoft,
              borderRadius: 6,
              paddingVertical: 8,
            },
          ]}
        >
          {['01', areas[s.area], live ? s.mode : s.phase, clock(s.last)].map((t, i) => (
            <Text
              key={i}
              style={[
                c.copy,
                c.cell,
                tabularNums,
                { fontWeight: '600' },
                i === 2 && { color: urgent ? colors.danger : colors.accent },
              ]}
            >
              {t}
            </Text>
          ))}
        </View>
        {others.map((o) => (
          <View key={o.id} style={[c.row, { paddingVertical: 6, borderTopWidth: 1, borderColor: colors.surfaceMuted }]}>
            {[o.id, o.area, o.status + (o.note ? ' ' + o.note : ''), o.last].map((t, i) => (
              <Text key={i} style={[c.copy, c.cell, tabularNums, { color: colors.sub }]}>
                {t}
              </Text>
            ))}
          </View>
        ))}
      </View>

      <View style={c.card}>
        <Text style={c.cardTitle}>車両 01　営業・休憩の集計</Text>
        <Text style={[c.copy, tabularNums]}>降車 {s.trips} 組　／　客待ち {s.waiting} 分</Text>
        <Text style={[c.copy, tabularNums]}>20時以降の休憩　{s.breaks} 回　計 {s.minutes} 分</Text>
        <View style={{ paddingTop: 6, borderTopWidth: 1, borderColor: colors.line }}>
          <Text style={c.note}>
            プライバシー境界：睡眠時間・予測値・自己申告の内容は運行管理者に表示しません。
          </Text>
        </View>
      </View>
    </>
  );
}

/* ---------- outside the device: RYVEKT Specimen-style Simulator ---------- */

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
    <View style={[c.simCard, elevation.sm]}>
      {/* Specimen Header */}
      <View style={c.simHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: colors.accent }} />
          <Text style={c.microLabel}>SHIFT SIMULATOR</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={reset} hitSlop={8}>
          <Text style={{ fontFamily: monoFont, color: colors.accent, fontWeight: '600', fontSize: 12 }}>
            ↺ RESET
          </Text>
        </Pressable>
      </View>

      <View style={{ padding: 18, gap: 14 }}>
        <View style={c.row}>
          <Text style={c.simNote}>隔日勤務デモ（07:30 – 翌02:00）</Text>
          <Text style={[c.monoMeta, tabularNums]}>SYNTHETIC</Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={c.simLabel}>表示する端末</Text>
          <Tabs
            values={['乗務員（スマホ）', '運行管理者（タブレット）']}
            current={view ? '運行管理者（タブレット）' : '乗務員（スマホ）'}
            choose={setView}
          />
        </View>

        <View style={{ gap: 8 }}>
          <View style={c.row}>
            <Text style={c.simLabel}>現在時刻</Text>
            <Text style={[c.clockValue, tabularNums]}>
              {s.now >= 1440 ? '翌 ' : ''}
              {clock(s.now)}
            </Text>
          </View>
          {live ? (
            <Btn label="＋15分 進める" kind="main" small onPress={() => send('advance')} />
          ) : (
            <View style={c.infoBanner}>
              <Text style={c.note}>
                {s.phase === '確認完了' || s.phase === '帰庫時刻'
                  ? 'シナリオ終了。RESET でやり直せます。'
                  : '営業中断中は、端末側の操作で進みます。'}
              </Text>
            </View>
          )}
        </View>

        {live && (
          <>
            <View style={{ gap: 6 }}>
              <Text style={c.simLabel}>メーター（配車システム連動の想定）</Text>
              {s.mode === '実車' ? (
                <Btn label="降車完了（＋20分）→ 空車" kind="soft" small onPress={() => send('空車')} />
              ) : (
                <Tabs values={modes} current={s.mode} choose={(i) => send(modes[i])} />
              )}
            </View>

            <View style={{ gap: 6 }}>
              <Text style={c.simLabel}>現在地エリア（GPS の想定）</Text>
              <Tabs values={areas} current={areas[s.area]} choose={(value) => send({ field: 'area', value })} />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={c.simLabel}>昨夜の睡眠（乗務前の自己申告・端末内限定）</Text>
              <Tabs values={sleep} current={sleep[s.night]} choose={(value) => send({ field: 'night', value })} />
            </View>

            {/* Telemetry / Overlap Specimen Box */}
            <View style={c.simBox}>
              <View style={c.row}>
                <Text style={[c.microLabel, { color: colors.faint }]}>OVERLAP ESTIMATE</Text>
                <Text style={[c.monoMeta, tabularNums]}>
                  注意時間帯 {clock(p.target)}
                  {p.minutes > 0 ? `（あと${p.minutes}分）` : '（到達済み）'}
                </Text>
              </View>

              {s.mode !== '実車' && (
                <>
                  <Text style={{ fontFamily: sansFont, color: colors.ink, fontSize: 13, fontWeight: '500', lineHeight: 19 }}>
                    今すぐ乗車した場合、休憩開始が注意時間帯以降になる割合
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Text
                      style={[
                        tabularNums,
                        {
                          fontFamily: monoFont,
                          color: p.early ? colors.warn : colors.accent,
                          fontSize: 30,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {p.overlap}%
                    </Text>
                    <Text style={c.note}>
                      {p.early ? '閾値 30% 以上 → 事前休憩を提案' : '閾値 30% 未満'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.line }}>
                    {p.rows.map((r) => (
                      <View
                        key={r.ride}
                        style={{
                          flex: r.share,
                          backgroundColor: r.late ? '#D97706' : colors.accent,
                          borderRightWidth: 2,
                          borderColor: '#F8FAFC',
                        }}
                      />
                    ))}
                  </View>

                  <View style={{ gap: 3, marginTop: 2 }}>
                    {p.rows.map((r) => (
                      <Text key={r.ride} style={[c.note, tabularNums]}>
                        乗車 {r.ride}分（{r.share}%）→ 休憩開始 {clock(s.now + r.ride + 10)}{' '}
                        <Text style={{ color: r.late ? colors.warn : colors.accent, fontWeight: '600' }}>
                          {r.late ? '以降' : '前'}
                        </Text>
                      </Text>
                    ))}
                  </View>
                  <Text style={[c.note, { fontSize: 11, color: colors.faint }]}>
                    降車後の移動 10 分と仮定。合計 30% 以上で事前休憩を提案（居眠りの確率ではありません）。
                  </Text>
                </>
              )}
            </View>
          </>
        )}

        <Text style={[c.note, { fontSize: 11, color: colors.faint }]}>
          シミュレーション専用。数値・分布は架空の設定で、配車とは連動しません。実際の運転判断には使えません。
        </Text>
      </View>
    </View>
  );
}

/* ---------- 02 / Principles (ryvekt-web Strengths style) ---------- */

const PRINCIPLES = [
  {
    num: '01',
    title: '降車後・配車前の先回り提案',
    body: '走行中の操作を一切求めず、空車タイミングでの次の乗車時間分布と注意時間帯の重なりから、受付を止めて休むべき一手を示します。',
  },
  {
    num: '02',
    title: '睡眠・体調データは端末内完結',
    body: '乗務前の睡眠申告や眠気予測の計算は乗務員端末の中だけで処理します。運行管理者画面には稼働・休憩集計のみを共有します。',
  },
  {
    num: '03',
    title: '再開判断は必ず人と会社の手順へ',
    body: 'アプリは運転可否や復帰許可を判定しません。起床後確認や眠気申告時は、安全な停車と運行管理者への相談・社内手順へ接続します。',
  },
];

/* ---------- page ---------- */

export default function Taxi() {
  const [s, send] = useReducer(update, initial);
  const [view, setView] = useState(0);
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const tablet = view === 1;
  const deviceMax = wide ? Math.min(760, width - 440 - 96) : width - 40;
  const time = (s.now >= 1440 ? '翌' : '') + clock(s.now);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [howY, setHowY] = useState(0);
  const [demoY, setDemoY] = useState(0);
  const [principlesY, setPrinciplesY] = useState(0);

  const scrollTo = (y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 64), animated: true });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      {/* Sticky Quiet Swiss Header */}
      <View style={c.header}>
        <View style={[c.container, c.headerInner, { paddingHorizontal: wide ? 40 : 20 }]}>
          <Pressable
            accessibilityRole="link"
            onPress={() => scrollTo(0)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}
          >
            <RyvektMark />
            <Text style={c.headerBrand}>RESTPILOT TAXI</Text>
            <Text style={c.headerSep}>/</Text>
            <Text style={c.headerParent}>RYVEKT</Text>
          </Pressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: wide ? 24 : 14 }}>
            <Pressable accessibilityRole="link" onPress={() => scrollTo(howY)} style={c.navLink}>
              <Text style={c.navLinkText}>仕組み</Text>
            </Pressable>
            <Pressable accessibilityRole="link" onPress={() => scrollTo(demoY)} style={c.navLink}>
              <Text style={c.navLinkText}>デモ</Text>
            </Pressable>
            <Pressable accessibilityRole="link" onPress={() => scrollTo(principlesY)} style={c.navLink}>
              <Text style={c.navLinkText}>原則</Text>
            </Pressable>
            {wide && (
              <Pressable
                accessibilityRole="link"
                onPress={() => openExternal('https://ryvekt-web.pages.dev/')}
                style={c.navLink}
              >
                <Text style={c.navLinkText}>RYVEKT ↗︎</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: colors.surface }}>
        {/* 00 / HERO */}
        <View style={c.heroSection}>
          <View style={[c.container, { paddingHorizontal: wide ? 40 : 20, paddingVertical: wide ? 64 : 40 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20 }}>
              <View style={{ width: 6, height: 6, backgroundColor: colors.accent }} />
              <Text style={c.microLabel}>RYVEKT — TOKYO × SYDNEY · RESTPILOT TAXI</Text>
            </View>

            <Text style={[c.heroTitle, { fontSize: wide ? 52 : 32, lineHeight: wide ? 62 : 42 }]}>
              隔日勤務の次の一手を、{'\n'}データで支える
            </Text>

            <Text style={c.heroLead}>
              タクシー乗務員の「次の配車前に休むか」の判断と、運行管理者の状況把握を支えるプロトタイプ。
              端末モックとシミュレーターで、時刻・エリア・睡眠条件に応じた提案の変化を体験できます。
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginTop: 28 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => scrollTo(demoY)}
                style={({ pressed }) => [c.heroCta, { opacity: pressed ? 0.8 : 1 }]}
              >
                <Text style={c.heroCtaText}>デモを試す　↓</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <Text style={c.monoMeta}>ON-DEVICE PRIVACY</Text>
                <Text style={c.monoMeta}>·</Text>
                <Text style={c.monoMeta}>07:30 – 翌02:00</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 01 / HOW IT WORKS */}
        <View
          style={c.howSection}
          onLayout={(e) => setHowY(e.nativeEvent.layout.y)}
        >
          <View style={[c.container, { paddingHorizontal: wide ? 40 : 20, paddingVertical: wide ? 68 : 44 }]}>
            <View style={{ marginBottom: wide ? 28 : 20 }}>
              <Text style={c.sectionLabel}>01 / HOW IT WORKS</Text>
              <Text style={[c.jpHeading, { fontSize: wide ? 30 : 22, lineHeight: wide ? 42 : 32 }]}>
                4つの入力を1本の判断にまとめ、状況に応じた行動を提案する
              </Text>
            </View>
            <ArchitectureDiagram />
          </View>
        </View>

        {/* 02 / SIMULATOR */}
        <View
          style={c.demoSection}
          onLayout={(e) => setDemoY(e.nativeEvent.layout.y)}
        >
          <View style={[c.container, { paddingHorizontal: wide ? 40 : 20, paddingVertical: wide ? 72 : 44 }]}>
            <View style={{ marginBottom: wide ? 36 : 24 }}>
              <Text style={c.sectionLabel}>02 / SIMULATOR</Text>
              <Text style={[c.jpHeading, { fontSize: wide ? 34 : 26 }]}>インタラクティブ・デモ</Text>
            </View>

            <View
              style={{
                width: '100%',
                flexDirection: wide ? 'row' : 'column',
                alignItems: wide ? 'flex-start' : 'center',
                justifyContent: 'space-between',
                gap: wide ? 40 : 24,
              }}
            >
              <View style={{ flex: wide ? 1 : undefined, alignItems: 'center' }}>
                <Device kind={tablet ? 'tablet' : 'phone'} time={time} maxWidth={deviceMax}>
                  {tablet ? <FleetScreen s={s} /> : <DriverScreen s={s} send={send} />}
                </Device>
              </View>

              <View style={{ width: wide ? 420 : '100%', maxWidth: 540 }}>
                <Simulator
                  s={s}
                  send={send}
                  view={view}
                  setView={setView}
                  reset={() => send('reset')}
                />
              </View>
            </View>
          </View>
        </View>

        {/* 03 / PRINCIPLES */}
        <View
          style={c.principlesSection}
          onLayout={(e) => setPrinciplesY(e.nativeEvent.layout.y)}
        >
          <View
            style={[
              c.container,
              {
                paddingHorizontal: wide ? 40 : 20,
                paddingTop: wide ? 72 : 48,
                paddingBottom: wide ? 24 : 16,
                flexDirection: wide ? 'row' : 'column',
                gap: wide ? 48 : 28,
              },
            ]}
          >
            <View style={{ width: wide ? 340 : '100%' }}>
              <Text style={c.sectionLabel}>03 / PRINCIPLES</Text>
              <Text style={[c.jpHeading, { fontSize: wide ? 34 : 26 }]}>設計の原則</Text>
            </View>

            <View style={{ flex: 1 }}>
              {PRINCIPLES.map((item, idx) => (
                <View
                  key={item.num}
                  style={[
                    c.principleRow,
                    idx === 0 && { borderTopWidth: 1, borderColor: colors.line },
                  ]}
                >
                  <Text style={[c.principleNum, tabularNums]}>{item.num}</Text>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={c.principleTitle}>{item.title}</Text>
                    <Text style={c.principleBody}>{item.body}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Footer: #0A1230 Navy + 「日本の受験戦争」Pixel Art */}
        <RyvektFooter
          onJumpHow={() => scrollTo(howY)}
          onJumpDemo={() => scrollTo(demoY)}
          onJumpPrinciples={() => scrollTo(principlesY)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const c = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 1360,
    alignSelf: 'center',
  },
  header: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderBottomWidth: 1,
    borderColor: colors.line,
    zIndex: 30,
  },
  headerInner: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBrand: {
    fontFamily: monoFont,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.ink,
  },
  headerSep: {
    fontFamily: monoFont,
    fontSize: 13,
    color: colors.lineInteractive,
  },
  headerParent: {
    fontFamily: monoFont,
    fontSize: 12,
    letterSpacing: 1.6,
    color: colors.faint,
  },
  navLink: {
    minHeight: 40,
    justifyContent: 'center',
  },
  navLinkText: {
    fontFamily: sansFont,
    fontSize: 14,
    color: colors.sub,
  },
  heroSection: {
    width: '100%',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  heroTitle: {
    fontFamily: sansFont,
    fontWeight: '600',
    letterSpacing: -1,
    color: colors.ink,
    marginBottom: 18,
  },
  heroLead: {
    fontFamily: sansFont,
    fontSize: 16,
    lineHeight: 29,
    color: colors.sub,
    maxWidth: 660,
  },
  heroCta: {
    backgroundColor: colors.ink,
    paddingHorizontal: 22,
    paddingVertical: 13,
    minHeight: 46,
    borderRadius: 3,
    justifyContent: 'center',
  },
  heroCtaText: {
    fontFamily: sansFont,
    fontSize: 14.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  howSection: {
    width: '100%',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  demoSection: {
    width: '100%',
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  principlesSection: {
    width: '100%',
    backgroundColor: colors.surface,
  },
  sectionLabel: {
    fontFamily: monoFont,
    fontSize: 13,
    letterSpacing: 1.8,
    color: colors.faint,
    marginBottom: 8,
  },
  jpHeading: {
    fontFamily: sansFont,
    fontWeight: '500',
    letterSpacing: -0.3,
    color: colors.ink,
  },
  microLabel: {
    fontFamily: monoFont,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    color: colors.faint,
  },
  monoMeta: {
    fontFamily: monoFont,
    fontSize: 11,
    letterSpacing: 0.6,
    color: colors.faint,
  },
  principleRow: {
    flexDirection: 'row',
    gap: 24,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  principleNum: {
    fontFamily: monoFont,
    fontSize: 13,
    color: colors.accent,
    paddingTop: 2,
    width: 28,
  },
  principleTitle: {
    fontFamily: sansFont,
    fontSize: 17,
    fontWeight: '600',
    color: colors.ink,
  },
  principleBody: {
    fontFamily: sansFont,
    fontSize: 14,
    lineHeight: 25,
    color: colors.sub,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  appBrand: {
    fontFamily: monoFont,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.ink,
  },
  actionCard: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  actionCardHeader: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: {
    padding: 14,
    gap: 8,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardTitle: {
    fontFamily: sansFont,
    color: colors.ink,
    fontWeight: '600',
    fontSize: 14,
  },
  infoBanner: {
    padding: 10,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  note: {
    fontFamily: sansFont,
    color: colors.sub,
    fontSize: 12,
    lineHeight: 18,
  },
  copy: {
    fontFamily: sansFont,
    color: colors.ink,
    fontSize: 13,
    lineHeight: 20,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 3,
    borderWidth: 1,
  },
  cell: {
    flex: 1,
    textAlign: 'center',
  },
  tabStrip: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  tabItem: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabDivider: {
    borderLeftWidth: 1,
    borderColor: colors.line,
  },
  tabItemActive: {
    backgroundColor: colors.surface,
  },
  tabText: {
    fontFamily: sansFont,
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.faint,
  },
  tabTextActive: {
    color: colors.ink,
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: colors.accent,
  },
  button: {
    flexGrow: 1,
    flexBasis: 0,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 44,
    borderRadius: 3,
    borderWidth: 1,
    justifyContent: 'center',
  },
  buttonSmall: {
    minHeight: 38,
    paddingVertical: 8,
  },
  status: {
    height: 30,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  statusText: {
    fontFamily: monoFont,
    fontSize: 11,
    fontWeight: '600',
    color: colors.ink,
    width: 72,
  },
  island: {
    width: 74,
    height: 18,
    borderRadius: 999,
    backgroundColor: '#09090B',
  },
  homeWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 7,
    alignItems: 'center',
  },
  home: {
    width: 108,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
  },
  simCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  simHeader: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  simLabel: {
    fontFamily: sansFont,
    color: colors.ink,
    fontSize: 12,
    fontWeight: '600',
  },
  simNote: {
    fontFamily: sansFont,
    color: colors.sub,
    fontSize: 12,
    lineHeight: 18,
  },
  clockValue: {
    fontFamily: monoFont,
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  simBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 8,
  },
});
