import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { colors, monoFont, sansFont, tabularNums } from '@/lib/theme';

const INPUTS = [
  { label: 'メーター・配車', value: '空車 / 実車 / 客待ち' },
  { label: 'GPS（エリア）', value: '調布 / 新宿 / 八王子' },
  { label: '睡眠（端末内）', value: '6時間40分' },
  { label: '時刻・直近の休憩', value: '22:30 · 前回 20:00' },
] as const;

const CORE_POINTS = [
  'エリア別の乗車時間分布（10〜60分）と降車後移動10分を1本に統合',
  '睡眠と時刻から注意時間帯を算出し、次の乗車で重なる割合を推定',
  '走行中は操作を求めず、空車時のみ閾値30%以上で事前休憩を提案',
] as const;

/**
 * 4つの入力 → RestPilot Taxi Core（端末内計算）→ 状況に応じた提案 を示すアーキテクチャ図。
 * ワイド画面では左→中央→右の横フロー、モバイルでは上→中→下の縦フローに切り替わる。
 */
export function ArchitectureDiagram() {
  const { width } = useWindowDimensions();
  const wide = width >= 920;

  return (
    <View style={styles.frame}>
      <View style={[styles.flow, { flexDirection: wide ? 'row' : 'column' }]}>
        {/* Left: 4 Inputs */}
        <View style={[styles.inputsCol, wide && { width: 292 }]}>
          {INPUTS.map((item) => (
            <View key={item.label} style={styles.inputCard}>
              <Text style={styles.inputLabel}>{item.label}</Text>
              <Text style={[styles.inputValue, tabularNums]}>{item.value}</Text>
            </View>
          ))}
        </View>

        {/* Connector: Inputs -> Core */}
        {wide ? (
          <View style={styles.bracketWrap} accessible={false}>
            <Svg width={44} height={224} viewBox="0 0 44 224">
              {/* 4 horizontal stems from each input card */}
              <Line x1={0} y1={24} x2={20} y2={24} stroke={colors.lineStrong} strokeWidth={1.25} />
              <Line x1={0} y1={82} x2={20} y2={82} stroke={colors.lineStrong} strokeWidth={1.25} />
              <Line x1={0} y1={142} x2={20} y2={142} stroke={colors.lineStrong} strokeWidth={1.25} />
              <Line x1={0} y1={200} x2={20} y2={200} stroke={colors.lineStrong} strokeWidth={1.25} />
              {/* Vertical bus */}
              <Line x1={20} y1={24} x2={20} y2={200} stroke={colors.lineStrong} strokeWidth={1.25} />
              {/* Single line into Core */}
              <Line x1={20} y1={112} x2={44} y2={112} stroke={colors.ink} strokeWidth={1.25} />
            </Svg>
          </View>
        ) : (
          <View style={styles.downArrowWrap} accessible={false}>
            <Svg width={24} height={28} viewBox="0 0 24 28">
              <Line x1={12} y1={0} x2={12} y2={24} stroke={colors.lineStrong} strokeWidth={1.5} />
              <Path d="M7 19 L12 25 L17 19" stroke={colors.lineStrong} strokeWidth={1.5} fill="none" />
            </Svg>
          </View>
        )}

        {/* Center: Core Engine */}
        <View style={[styles.coreCard, wide && { flex: 1 }]}>
          <View style={styles.coreHeader}>
            <Text style={styles.coreTitle}>RestPilot Taxi Core（端末内計算）</Text>
            <Text style={styles.coreBadge}>ON-DEVICE</Text>
          </View>
          <View style={styles.bulletList}>
            {CORE_POINTS.map((point) => (
              <View key={point} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{point}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Connector: Core -> Single Output */}
        {wide ? (
          <View style={styles.arrowWrap} accessible={false}>
            <Svg width={44} height={24} viewBox="0 0 44 24">
              <Line x1={0} y1={12} x2={39} y2={12} stroke={colors.accent} strokeWidth={1.75} />
              <Path d="M33 6 L40 12 L33 18" stroke={colors.accent} strokeWidth={1.75} fill="none" />
            </Svg>
          </View>
        ) : (
          <View style={styles.downArrowWrap} accessible={false}>
            <Svg width={24} height={28} viewBox="0 0 24 28">
              <Line x1={12} y1={0} x2={12} y2={24} stroke={colors.accent} strokeWidth={1.75} />
              <Path d="M7 19 L12 25 L17 19" stroke={colors.accent} strokeWidth={1.75} fill="none" />
            </Svg>
          </View>
        )}

        {/* Right: Single Action Output */}
        <View style={[styles.outputCard, wide && { width: 256 }]}>
          <Text style={styles.outputEyebrow}>状況に応じた提案</Text>
          <Text style={styles.outputTitle}>次の配車前に休憩を</Text>
          <Text style={[styles.outputDetail, tabularNums]}>
            注意時間帯 23:10 と重なる割合 35%・受付を止めて安全に駐車
          </Text>
        </View>
      </View>

      <Text style={styles.footnote}>
        睡眠・予測値・自己申告は乗務員端末内のみで処理し、運行管理者画面には稼働・休憩の集計のみを共有します。
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 24,
    gap: 18,
  },
  flow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputsCol: {
    width: '100%',
    gap: 10,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  inputLabel: {
    fontFamily: sansFont,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.ink,
  },
  inputValue: {
    fontFamily: monoFont,
    fontSize: 12,
    color: colors.faint,
    textAlign: 'right',
  },
  bracketWrap: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowWrap: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downArrowWrap: {
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coreCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1.25,
    borderColor: colors.ink,
    borderRadius: 10,
    padding: 20,
    gap: 14,
  },
  coreHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  coreTitle: {
    fontFamily: sansFont,
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  coreBadge: {
    fontFamily: monoFont,
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: colors.accent,
  },
  bulletList: {
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    fontFamily: sansFont,
    fontSize: 14,
    lineHeight: 22,
    color: colors.accent,
    fontWeight: '700',
  },
  bulletText: {
    flex: 1,
    fontFamily: sansFont,
    fontSize: 13.5,
    lineHeight: 22,
    color: colors.sub,
  },
  outputCard: {
    width: '100%',
    backgroundColor: colors.accentSoft,
    borderWidth: 1.25,
    borderColor: colors.accent,
    borderRadius: 10,
    padding: 20,
    gap: 8,
  },
  outputEyebrow: {
    fontFamily: sansFont,
    fontSize: 12,
    fontWeight: '700',
    color: colors.accent,
  },
  outputTitle: {
    fontFamily: sansFont,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.ink,
    lineHeight: 25,
  },
  outputDetail: {
    fontFamily: sansFont,
    fontSize: 13,
    lineHeight: 20,
    color: colors.sub,
  },
  footnote: {
    fontFamily: sansFont,
    fontSize: 12,
    lineHeight: 19,
    color: colors.faint,
  },
});
