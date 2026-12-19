import { StyleSheet, Text, View } from 'react-native';
import { Badge, Btn, Card, Hint, SectionTitle } from '@/components/ui';
import { feedbackLabel, formatTimestamp } from '@/lib/format';
import { formatAbsoluteShort, formatClockRange, formatRestWindow } from '@/lib/planner';
import { colors, fontSize, tabularNums } from '@/lib/theme';
import type { HistoryResponse, SavedPlan } from '@/lib/types';

interface HistorySectionProps {
  sectionIndex: string;
  history: HistoryResponse | null;
  historyError: string | null;
  onRefresh: () => void;
  onStartRecording: (plan: SavedPlan) => void;
}

export function HistorySection({
  sectionIndex,
  history,
  historyError,
  onRefresh,
  onStartRecording,
}: HistorySectionProps) {
  return (
    <>
      <SectionTitle
        index={sectionIndex}
        title="これまでの記録"
        right={
          <Btn
            label="更新"
            variant="ghost"
            icon="refresh-cw"
            compact
            onPress={onRefresh}
          />
        }
      />
      <Card>
        {historyError ? (
          <Hint tone="danger">{historyError}</Hint>
        ) : history === null ? (
          <Text style={styles.emptyText}>読み込み中…</Text>
        ) : history.plans.length === 0 ? (
          <Text style={styles.emptyText}>まだ計画はありません。</Text>
        ) : (
          <View style={{ gap: 16 }}>
            {history.plans.map((plan, index) => (
              <View key={plan.id} style={index > 0 ? styles.itemDivider : undefined}>
                <View style={styles.historyHead}>
                  <Text style={styles.historyTitle}>
                    {plan.stop_name} ・ {plan.rest_minutes}分
                  </Text>
                  <Badge
                    label={plan.rest_record ? '記録済み' : '予定'}
                    tone={plan.rest_record ? 'accent' : 'info'}
                    dot
                  />
                </View>
                <Text style={styles.historySub}>
                  出発 {formatAbsoluteShort(plan.service_date, plan.departure_at)} ・ 休憩{' '}
                  {formatRestWindow(
                    plan.service_date,
                    plan.rest_start_at,
                    plan.rest_end_at,
                    plan.rest_start_time,
                    plan.rest_end_time,
                  )}{' '}
                  ・ 到着予定 {formatAbsoluteShort(plan.service_date, plan.estimated_arrival_at)}
                </Text>
                {plan.rest_record ? (
                  <Text style={styles.historySub}>
                    実績{' '}
                    {formatClockRange(
                      plan.rest_record.service_date,
                      plan.rest_record.actual_start_at,
                      plan.rest_record.actual_end_at,
                    )}
                    （{plan.rest_record.rest_minutes}分） ・ 駐車場{' '}
                    {feedbackLabel(plan.rest_record.parking_feedback)} ・
                    {plan.rest_record.recorded_via === 'vehicle_sensor' ? '車両センサー' : '手入力'}
                  </Text>
                ) : (
                  <Btn
                    label="この計画の実績を記録する"
                    variant="tonal"
                    compact
                    onPress={() => onStartRecording(plan)}
                    style={{ alignSelf: 'flex-start', marginTop: 10 }}
                  />
                )}
                <Text style={styles.historyMeta}>
                  {formatTimestamp(plan.created_at)}
                  {plan.vehicle ? ` ・ ${plan.vehicle.plate_number}` : ''}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  emptyText: { fontSize: fontSize.body, color: colors.sub, lineHeight: 25 },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 16,
  },
  historyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  historyTitle: { flex: 1, fontSize: fontSize.body, fontWeight: '800', color: colors.ink },
  historySub: {
    fontSize: fontSize.small,
    color: colors.sub,
    lineHeight: 21,
    marginTop: 2,
    ...tabularNums,
  },
  historyMeta: { fontSize: fontSize.caption, color: colors.faint, marginTop: 8 },
});
