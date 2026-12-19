import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icons';
import {
  Badge,
  Btn,
  Card,
  Chip,
  ChipRow,
  Eyebrow,
  FieldLabel,
  Hint,
  SectionTitle,
} from '@/components/ui';
import { FREE_FLOW_MINUTES } from '@/lib/planner';
import { colors, fontSize, radius, space, tabularNums, touchTarget } from '@/lib/theme';
import type { EtaInfo, ParkingStatus } from '@/lib/types';

const DEPARTURE_OPTIONS = ['07:00', '08:00', '09:00', '10:00', '11:00'] as const;
const REST_TARGET_OPTIONS = [45, 60, 75, 90] as const;
const DEADLINE_OPTIONS: readonly (string | null)[] = [null, '11:00', '12:00'];
const DELAY_OPTIONS = [0, 11, 20] as const;

interface TripInputsSectionProps {
  departure: string;
  onSelectDeparture: (value: string) => void;
  restTarget: number;
  onSelectRestTarget: (value: number) => void;
  advance: number;
  onSelectAdvance: (value: number) => void;
  deadline: string | null;
  onSelectDeadline: (value: string | null) => void;
  parkingB: ParkingStatus;
  onSelectParkingB: (value: ParkingStatus) => void;
  scenarioDelay: number;
  delayMode: 'scenario' | 'live';
  onSelectScenarioDelay: (value: number) => void;
  eta: EtaInfo | null;
  etaLoading: boolean;
  etaError: string | null;
  onFetchEta: () => void;
}

export function TripInputsSection({
  departure,
  onSelectDeparture,
  restTarget,
  onSelectRestTarget,
  advance,
  onSelectAdvance,
  deadline,
  onSelectDeadline,
  parkingB,
  onSelectParkingB,
  scenarioDelay,
  delayMode,
  onSelectScenarioDelay,
  eta,
  etaLoading,
  etaError,
  onFetchEta,
}: TripInputsSectionProps) {
  return (
    <>
      <SectionTitle index="02" title="運行条件" subtitle="出発時刻・休憩目標・納品期限を設定" />
      <Card>
        <FieldLabel>出発時刻</FieldLabel>
        <ChipRow>
          {DEPARTURE_OPTIONS.map((time) => (
            <Chip
              key={time}
              label={time}
              selected={departure === time}
              onPress={() => onSelectDeparture(time)}
            />
          ))}
        </ChipRow>

        <View style={{ height: space.xl }} />
        <FieldLabel>目標の休憩時間</FieldLabel>
        <ChipRow>
          {REST_TARGET_OPTIONS.map((minutes) => (
            <Chip
              key={minutes}
              label={`${minutes}分`}
              selected={restTarget === minutes}
              onPress={() => onSelectRestTarget(minutes)}
            />
          ))}
        </ChipRow>

        <View style={{ height: space.xl }} />
        <FieldLabel>早めの休憩（予約）</FieldLabel>
        <ChipRow>
          <Chip label="なし" selected={advance === 0} onPress={() => onSelectAdvance(0)} />
          <Chip label="30分早め" selected={advance === 30} onPress={() => onSelectAdvance(30)} />
        </ChipRow>

        <View style={{ height: space.xl }} />
        <FieldLabel>納品期限（到着予定の確認用）</FieldLabel>
        <ChipRow>
          {DEADLINE_OPTIONS.map((time) => (
            <Chip
              key={time ?? 'none'}
              label={time ?? 'なし'}
              selected={deadline === time}
              onPress={() => onSelectDeadline(time)}
            />
          ))}
        </ChipRow>

        <View style={styles.routeNoteBox}>
          <Icon name="route" size={15} color={colors.sub} strokeWidth={2} />
          <Text style={styles.routeNote}>
            デモ区間：東京 → 岐阜羽島IC（休憩なし {FREE_FLOW_MINUTES}分） ・ 停車候補 A / B / C
          </Text>
        </View>
      </Card>

      <View style={{ height: space.md }} />

      <Card tone="muted">
        <View style={styles.scenarioHead}>
          <View style={styles.scenarioTitleRow}>
            <Icon name="sliders" size={15} color={colors.sub} strokeWidth={2.2} />
            <Eyebrow>実験用シナリオ</Eyebrow>
          </View>
          <Badge label="デモ条件" tone="neutral" />
        </View>

        <View style={{ height: space.md }} />
        <FieldLabel>B地点の駐車場</FieldLabel>
        <ChipRow>
          <Chip
            label="空きあり"
            selected={parkingB === 'available'}
            onPress={() => onSelectParkingB('available')}
          />
          <Chip
            label="空き不明"
            selected={parkingB === 'uncertain'}
            onPress={() => onSelectParkingB('uncertain')}
          />
          <Chip
            label="満車"
            selected={parkingB === 'full'}
            onPress={() => onSelectParkingB('full')}
          />
        </ChipRow>

        <View style={{ height: space.xl }} />
        <FieldLabel>渋滞による遅れ（シナリオ）</FieldLabel>
        <ChipRow>
          {DELAY_OPTIONS.map((minutes) => (
            <Chip
              key={minutes}
              label={minutes === 0 ? '遅れなし' : `+${minutes}分`}
              selected={delayMode === 'scenario' && scenarioDelay === minutes}
              onPress={() => onSelectScenarioDelay(minutes)}
            />
          ))}
        </ChipRow>

        <View style={styles.etaRow}>
          <Btn
            label={etaLoading ? '取得中…' : '渋滞情報を取得'}
            variant="secondary"
            icon="refresh-cw"
            compact
            onPress={onFetchEta}
            disabled={etaLoading}
          />
          {eta ? (
            <View style={styles.etaResult}>
              <Badge
                label={eta.is_mock ? 'モック（合成データ）' : `実データ ・ ${eta.provider}`}
                tone={eta.is_mock ? 'neutral' : 'accent'}
              />
              <Text style={styles.etaText}>
                遅れ {eta.delay_minutes}分 ・ 所要 {eta.traffic_minutes}分
                {delayMode === 'live' ? '（適用中）' : ''}
              </Text>
            </View>
          ) : null}
        </View>
        {etaError ? (
          <View style={{ marginTop: 10 }}>
            <Hint tone="danger">{etaError}</Hint>
          </View>
        ) : null}
        {eta ? <Text style={styles.etaNote}>{eta.note}</Text> : null}

        <Pressable
          onPress={() => void Linking.openURL('https://ihighway.jp/')}
          hitSlop={8}
          accessibilityRole="link"
          style={({ pressed }) => [styles.externalLinkRow, pressed && { opacity: 0.72 }]}
        >
          <Text style={styles.externalLinkText}>NEXCO中日本の渋滞情報（外部サイト）</Text>
          <Icon name="external-link" size={14} color={colors.accent} strokeWidth={2.2} />
        </Pressable>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  routeNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  routeNote: { flex: 1, fontSize: fontSize.caption, color: colors.sub, lineHeight: 19 },
  scenarioHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scenarioTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, flexWrap: 'wrap' },
  etaResult: { flex: 1, minWidth: 160, gap: 6 },
  etaText: { fontSize: fontSize.small, color: colors.ink, fontWeight: '700', ...tabularNums },
  etaNote: { fontSize: fontSize.caption, color: colors.sub, marginTop: 10, lineHeight: 19 },
  externalLinkRow: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  externalLinkText: {
    fontSize: fontSize.small,
    fontWeight: '700',
    color: colors.accent,
    textDecorationLine: 'underline',
  },
});
