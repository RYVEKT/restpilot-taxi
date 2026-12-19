import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { STOPS } from '@/lib/planner';
import type { journeyFrame } from '@/lib/driverJourney';

const POINTS = { A: { x: 285, y: 113 }, B: { x: 245, y: 170 }, C: { x: 192, y: 213 } };

/** Illustrative geography only; no tiles, location tracking or live parking data. */
export function DriverRestMap({
  selectedStop,
  startTime,
  endTime,
  restMinutes,
  current = true,
  journey,
  compact = false,
  style,
}: {
  selectedStop: string | null;
  startTime: string | null;
  endTime: string | null;
  restMinutes: number;
  current?: boolean;
  journey?: ReturnType<typeof journeyFrame>;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const stop = STOPS.find((item) => item.id === selectedStop);
  const headingTitle = !current
    ? '前回の休憩提案'
    : journey && journey.phase !== 'ready'
      ? journey.label
      : 'ここで休憩しましょう';

  return (
    <View testID="driver-rest-map" style={[styles.card, compact && styles.cardCompact, style]}>
      {compact ? journey ? null : (
        <View style={styles.compactHeading}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.eyebrow}>休憩地点（確定）</Text>
            <Text style={styles.compactStop} numberOfLines={1}>
              {stop?.name ?? '休憩地点'}
            </Text>
          </View>
          {stop ? (
            <Text style={styles.compactTime}>
              {startTime}〜{endTime}
              {'\n'}
              {restMinutes}分
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>REST STOP MAP</Text>
          <Text style={styles.title}>{headingTitle}</Text>
          <Text style={styles.stop}>{stop?.name ?? '条件を見直してください'}</Text>
          {stop ? (
            <Text style={styles.time}>
              {startTime}〜{endTime} ・ {restMinutes}分の休憩
            </Text>
          ) : null}
        </View>
      )}

      <View style={styles.mapBox}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 340 350"
          preserveAspectRatio="xMidYMid meet"
          accessibilityLabel={`東京から岐阜羽島ICへの模式図。${selectedStop === 'D' ? '駿河湾沼津SA' : stop?.name ?? '未選定'}で休憩。道路形状・所要時間・空き状況はデモです。`}
        >
          <Rect width={340} height={350} fill="#edf3ec" />
          <Path d="M340 170 Q310 210 275 240 Q235 230 225 282 Q180 280 170 320 L90 350 H340Z" fill="#dcecf4" />
          <Path d="M0 80 Q90 50 150 100 T340 80 M0 170 Q80 125 160 170 M0 260 Q90 220 150 280" stroke="#d9e5d4" strokeWidth={24} fill="none" />
          <SvgText x={30} y={116} fill="#87998c" fontSize={15}>中部地方</SvgText>
          <SvgText x={270} y={306} fill="#849eaf" fontSize={12}>太平洋</SvgText>
          <Path d="M310 65 L285 113 L245 170 L192 213 L157 260 L108 275 L62 238 L40 188" stroke="white" strokeWidth={13} fill="none" strokeLinejoin="round" />
          <Path d="M310 65 L285 113 L245 170 L192 213 L157 260 L108 275 L62 238 L40 188" stroke="#819c90" strokeWidth={6} fill="none" strokeLinejoin="round" />
          {journey ? <Path d={journey.path} stroke="#087e60" strokeWidth={6} fill="none" strokeLinejoin="round" /> : null}
          <SvgText x={204} y={68} fontSize={15} fontWeight="700" fill="#213e35">東京</SvgText>
          <Circle cx={310} cy={65} r={7} fill="#213e35" />
          {selectedStop === 'D' && <ViewMarker x={179} y={231} selected label="駿河湾沼津SA" />}
          {STOPS.map((item) => {
            if (selectedStop === 'D' && item.id === 'C') return null;
            const point = POINTS[item.id];
            const selected = item.id === selectedStop;
            return <ViewMarker key={item.id} x={point.x} y={point.y} selected={selected} label={item.name.split('（')[0]} />;
          })}
          <Circle cx={157} cy={260} r={4} fill="#819c90" />
          <SvgText x={155} y={287} fontSize={10} fill="#60786b">静岡</SvgText>
          <Circle cx={108} cy={275} r={4} fill="#819c90" />
          <SvgText x={86} y={300} fontSize={10} fill="#60786b">浜松</SvgText>
          <SvgText x={12} y={261} fontSize={10} fill="#60786b">名古屋方面</SvgText>
          <Circle cx={40} cy={188} r={8} fill="#213e35" stroke="white" strokeWidth={3} />
          <SvgText x={16} y={162} fontSize={13} fontWeight="700" fill="#213e35">岐阜羽島IC</SvgText>
          <Rect x={14} y={316} width={213} height={24} rx={12} fill="white" />
          <SvgText x={25} y={332} fontSize={10} fill="#60786b">東名 → 新東名 → 名神方面（模式図）</SvgText>
          {journey ? (
            <G testID="journey-truck" transform={`translate(${journey.x}, ${journey.y})`} accessibilityLabel={`デモ車両：${journey.label}`}>
              <Circle r={19} fill="#fff" opacity={0.9} />
              <Rect x={-15} y={-10} width={19} height={16} rx={3} fill="#145b48" />
              <Path d="M4 -6 H11 L16 0 V6 H4Z" fill="#e5ab45" />
              <Rect x={7} y={-4} width={4} height={5} rx={1} fill="#fff" />
              <Circle cx={-9} cy={8} r={4} fill="#253c35" />
              <Circle cx={10} cy={8} r={4} fill="#253c35" />
            </G>
          ) : null}
        </Svg>
      </View>
      {compact ? null : (
        <Text style={styles.note}>
          実在施設名を使ったデモ。道路形状・時刻・駐車場の空きは仮設定です。全行程の休憩を網羅するものではありません。
        </Text>
      )}
    </View>
  );
}

function ViewMarker({ x, y, selected, label }: { x: number; y: number; selected: boolean; label: string }) {
  return (
    <>
      {selected ? <Circle cx={x} cy={y} r={20} fill="#c0e9d7" /> : null}
      <Circle cx={x} cy={y} r={selected ? 10 : 6} fill={selected ? '#087e60' : '#ffffff'} stroke="#087e60" strokeWidth={2} />
      <Rect x={x - 139} y={y - 15} width={120} height={30} rx={8} fill={selected ? '#087e60' : '#ffffff'} />
      <SvgText x={x - 79} y={y + 5} textAnchor="middle" fontSize={12} fontWeight="700" fill={selected ? '#ffffff' : '#213e35'}>
        {label}
        {selected ? ' ★' : ''}
      </SvgText>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, borderColor: '#d4e3da', overflow: 'hidden', backgroundColor: '#fff' },
  cardCompact: { flex: 1, minHeight: 0 },
  heading: { padding: 16, backgroundColor: '#edf8f2', gap: 5 },
  eyebrow: { fontSize: 10, letterSpacing: 1.4, color: '#087e60', fontWeight: '800' },
  title: { fontSize: 21, fontWeight: '800', color: '#213e35' },
  stop: { fontSize: 16, fontWeight: '700', color: '#087e60' },
  time: { fontSize: 13, color: '#38584b' },
  compactHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#edf8f2',
    borderBottomWidth: 1,
    borderBottomColor: '#d4e3da',
  },
  compactStop: { fontSize: 15, fontWeight: '800', color: '#213e35', marginTop: 1 },
  compactTime: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    color: '#38584b',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  mapBox: { flex: 1, minHeight: 0, backgroundColor: '#edf3ec' },
  note: { padding: 12, fontSize: 10, lineHeight: 16, color: '#667d71' },
});
