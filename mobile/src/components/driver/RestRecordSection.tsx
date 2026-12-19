import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
  InsetGroup,
  InsetRow,
  SectionTitle,
} from '@/components/ui';
import { feedbackLabel } from '@/lib/format';
import { formatClockRange, formatRestWindow } from '@/lib/planner';
import { colors, fontSize, radius, space, tabularNums } from '@/lib/theme';
import type { ParkingFeedback, RecordedVia, SavedPlan, VehicleInfo } from '@/lib/types';

type DetectedRest = NonNullable<VehicleInfo['telemetry']['rest_detected']>;

interface RestRecordSectionProps {
  savedPlan: SavedPlan;
  detectedRest: DetectedRest | null;
  vehicleMatchesPlan: boolean;
  parkedConfirmed: boolean;
  onToggleParkedConfirmed: () => void;
  actualStart: string;
  onUpdateActualStart: (value: string) => void;
  actualEnd: string;
  onUpdateActualEnd: (value: string) => void;
  feedback: ParkingFeedback;
  onSelectFeedback: (next: ParkingFeedback) => void;
  restRecordedVia: RecordedVia;
  restError: string | null;
  restSaving: boolean;
  onApplyVehicleEvidence: () => void;
  onRecordRest: () => void;
}

export function RestRecordSection({
  savedPlan,
  detectedRest,
  vehicleMatchesPlan,
  parkedConfirmed,
  onToggleParkedConfirmed,
  actualStart,
  onUpdateActualStart,
  actualEnd,
  onUpdateActualEnd,
  feedback,
  onSelectFeedback,
  restRecordedVia,
  restError,
  restSaving,
  onApplyVehicleEvidence,
  onRecordRest,
}: RestRecordSectionProps) {
  return (
    <>
      <SectionTitle index="04" title="実績の記録" subtitle="駐車確認と休憩実績を登録" />
      <Card>
        {savedPlan.rest_record ? (
          <>
            <View style={styles.successHead}>
              <View style={styles.successMark}>
                <Icon name="check" size={20} color={colors.accentInk} strokeWidth={2.8} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Badge label="記録済み" tone="accent" />
                <Text style={styles.successTitle}>休憩を記録しました</Text>
              </View>
            </View>
            <InsetGroup style={{ marginTop: 16 }}>
              <InsetRow
                label="休憩実績"
                value={formatClockRange(
                  savedPlan.rest_record.service_date,
                  savedPlan.rest_record.actual_start_at,
                  savedPlan.rest_record.actual_end_at,
                )}
                sub={`${savedPlan.rest_record.rest_minutes}分`}
                tone="accent"
              />
              <InsetRow
                label="駐車場"
                value={feedbackLabel(savedPlan.rest_record.parking_feedback)}
              />
              <InsetRow
                label="記録方法"
                value={
                  savedPlan.rest_record.recorded_via === 'vehicle_sensor'
                    ? '車両センサー'
                    : '手入力'
                }
                last
              />
            </InsetGroup>
          </>
        ) : (
          <>
            <Text style={styles.emptyText}>
              駐車できたら、実際の休憩を記録します。予定：
              {formatRestWindow(
                savedPlan.service_date,
                savedPlan.rest_start_at,
                savedPlan.rest_end_at,
                savedPlan.rest_start_time,
                savedPlan.rest_end_time,
              )}
              （{savedPlan.rest_minutes}分）
            </Text>

            {detectedRest ? (
              <View style={[styles.vehicleSync, vehicleMatchesPlan && styles.vehicleSyncReady]}>
                <View style={styles.vehicleSyncHead}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.vehicleSyncLabelRow}>
                      <Icon name="radio" size={14} color={colors.accent} strokeWidth={2.2} />
                      <Eyebrow>車両センサーからの候補</Eyebrow>
                    </View>
                    <Text style={styles.vehicleSyncText}>
                      {vehicleMatchesPlan
                        ? `${detectedRest.stop_name}で ${detectedRest.start_time}〜${detectedRest.end_time} の停車を検知しました。`
                        : `車両は${detectedRest.stop_name}で停車中です。この計画の休憩地点とは異なります。`}
                    </Text>
                  </View>
                  <Badge label="PブレーキON" tone="accent" />
                </View>
                {vehicleMatchesPlan ? (
                  <Btn
                    testID="vehicle-autofill-button"
                    label="この記録を反映する"
                    variant="tonal"
                    icon="check"
                    compact
                    onPress={onApplyVehicleEvidence}
                    style={{ marginTop: 12 }}
                  />
                ) : null}
              </View>
            ) : null}

            <Pressable
              testID="parked-checkbox"
              onPress={onToggleParkedConfirmed}
              style={({ pressed }) => [
                styles.checkRow,
                parkedConfirmed && styles.checkRowActive,
                pressed && { opacity: 0.85 },
              ]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: parkedConfirmed }}
            >
              <View style={[styles.checkbox, parkedConfirmed && styles.checkboxOn]}>
                {parkedConfirmed ? (
                  <Icon name="check" size={14} color={colors.accentInk} strokeWidth={3} />
                ) : null}
              </View>
              <Text style={styles.checkLabel}>駐車できたことを確認しました</Text>
            </Pressable>

            <View style={styles.manualRow}>
              <View style={{ flex: 1 }}>
                <FieldLabel>休憩開始</FieldLabel>
                <TextInput
                  value={actualStart}
                  onChangeText={onUpdateActualStart}
                  placeholder="08:50"
                  placeholderTextColor={colors.faint}
                  maxLength={5}
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FieldLabel>休憩終了</FieldLabel>
                <TextInput
                  value={actualEnd}
                  onChangeText={onUpdateActualEnd}
                  placeholder="09:50"
                  placeholderTextColor={colors.faint}
                  maxLength={5}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={{ height: space.lg }} />
            <FieldLabel>駐車場はどうでしたか？</FieldLabel>
            <ChipRow>
              <Chip
                label="空いていた"
                selected={feedback === 'available'}
                onPress={() => onSelectFeedback('available')}
              />
              <Chip
                label="満車だった"
                selected={feedback === 'full'}
                onPress={() => onSelectFeedback('full')}
              />
              <Chip
                label="わからない"
                selected={feedback === 'unknown'}
                onPress={() => onSelectFeedback('unknown')}
              />
            </ChipRow>

            {restRecordedVia === 'vehicle_sensor' ? (
              <View style={{ marginTop: 12 }}>
                <Badge label="車両センサーの記録を反映中" tone="accent" icon="radio" />
              </View>
            ) : null}

            {restError ? (
              <View style={{ marginTop: 12 }}>
                <Hint tone="danger">{restError}</Hint>
              </View>
            ) : null}

            <Btn
              testID="save-rest-button"
              label={restSaving ? '記録中…' : '実績を記録する'}
              icon="check"
              onPress={onRecordRest}
              disabled={restSaving}
              style={{ marginTop: 18 }}
            />
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  emptyText: { fontSize: fontSize.body, color: colors.sub, lineHeight: 25 },
  manualRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: fontSize.body,
    fontWeight: '600',
    color: colors.ink,
    ...tabularNums,
  },
  successHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  successMark: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: fontSize.h2, fontWeight: '800', color: colors.ink },
  vehicleSync: {
    marginTop: 16,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 15,
  },
  vehicleSyncReady: { backgroundColor: colors.accentSoft, borderColor: colors.accentLine },
  vehicleSyncHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  vehicleSyncLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vehicleSyncText: {
    fontSize: fontSize.small,
    color: colors.ink,
    lineHeight: 21,
    fontWeight: '600',
  },
  checkRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surfaceLow,
  },
  checkRowActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkLabel: { flex: 1, fontSize: fontSize.body, fontWeight: '700', color: colors.ink },
});
