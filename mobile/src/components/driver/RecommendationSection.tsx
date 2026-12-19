import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icons';
import { RouteStrip } from '@/components/RouteStrip';
import {
  Badge,
  Btn,
  Bullet,
  Callout,
  Card,
  Divider,
  Eyebrow,
  Hint,
  InsetGroup,
  InsetRow,
  SectionTitle,
} from '@/components/ui';
import { formatAbsoluteShort, formatRestWindow } from '@/lib/planner';
import { colors, fontSize, radius } from '@/lib/theme';
import type { Recommendation, SavedPlan } from '@/lib/types';

interface RecommendationSectionProps {
  reco: Recommendation | null;
  recoError: string | null;
  recoLoading: boolean;
  savingPlan: boolean;
  savedPlan: SavedPlan | null;
  onRecommend: () => void;
  onSavePlan: () => void;
  onResetPlan: () => void;
}

export function RecommendationSection({
  reco,
  recoError,
  recoLoading,
  savingPlan,
  savedPlan,
  onRecommend,
  onSavePlan,
  onResetPlan,
}: RecommendationSectionProps) {
  return (
    <>
      <SectionTitle index="03" title="休憩の提案" subtitle="条件に基づく最適な停車候補" />
      <Card>
        {!reco ? (
          <>
            <Text style={styles.emptyText}>
              条件を確認して「休憩を提案する」を押してください。候補は A・B・C の3地点（デモ）です。
            </Text>
            {recoError ? (
              <View style={{ marginTop: 10 }}>
                <Hint tone="danger">{recoError}</Hint>
              </View>
            ) : null}
            <Btn
              testID="recommend-button"
              label={recoLoading ? '計算中…' : '休憩を提案する'}
              icon="route"
              onPress={onRecommend}
              disabled={recoLoading}
              style={{ marginTop: 18 }}
            />
          </>
        ) : reco.outcome === 'ok' ? (
          <>
            <View style={styles.recoHead}>
              <View style={styles.recoIconBox}>
                <Icon name="map-pin" size={20} color={colors.accent} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Eyebrow>おすすめの休憩</Eyebrow>
                <Text style={styles.recoTitle}>{reco.stop_name}</Text>
              </View>
              <Badge label="駐車場 空き確認済み" tone="accent" icon="check" />
            </View>

            <RouteStrip selectedStop={reco.selected_stop} />

            <InsetGroup style={{ marginTop: 16 }}>
              <InsetRow
                label="休憩"
                value={formatRestWindow(
                  reco.service_date,
                  reco.rest_start_at,
                  reco.rest_end_at,
                  reco.rest_start_time,
                  reco.rest_end_time,
                )}
                sub={`${reco.rest_minutes}分`}
                tone="accent"
              />
              <InsetRow
                label="到着予定"
                value={formatAbsoluteShort(reco.service_date, reco.estimated_arrival_at)}
              />
              <InsetRow
                label="出発"
                value={`${formatAbsoluteShort(reco.service_date, reco.departure_at)}${reco.delay_minutes > 0 ? ` ・ 渋滞遅れ +${reco.delay_minutes}分` : ''}`}
                last
              />
            </InsetGroup>

            {reco.delivery_conflict ? (
              <Callout
                tone="warn"
                title="納品期限を過ぎる見込みです"
                style={{ marginTop: 14 }}
              >
                休憩時間は削らず、出発時刻の見直しを検討してください。
              </Callout>
            ) : null}

            {reco.compliance && reco.compliance.status !== 'compliant' ? (
              <Callout
                tone="warn"
                title={
                  reco.compliance.status === 'exception_required'
                    ? '連続運転時間が4時間を超えます（例外扱い）'
                    : '連続運転時間が改善基準告示の上限を超えます'
                }
                style={{ marginTop: 14 }}
              >
                {reco.compliance.note}
              </Callout>
            ) : null}

            <View style={{ marginTop: 18, gap: 10 }}>
              {reco.reasons.slice(0, 2).map((reason, index) => (
                <Bullet key={index}>{reason}</Bullet>
              ))}
            </View>

            <Divider />
            <Eyebrow>ほかの候補</Eyebrow>
            <View style={{ marginTop: 12, gap: 10 }}>
              {reco.alternatives
                .filter((alt) => alt.status !== 'selected')
                .map((alt) => (
                  <View key={alt.stop_id} style={styles.altRow}>
                    <Badge
                      label={`${alt.stop_id}地点`}
                      tone={alt.status === 'feasible' ? 'accent' : 'neutral'}
                    />
                    <Text style={styles.altReason}>{alt.reason}</Text>
                  </View>
                ))}
            </View>

            {recoError ? (
              <View style={{ marginTop: 12 }}>
                <Hint tone="danger">{recoError}</Hint>
              </View>
            ) : null}

            {savedPlan ? (
              <Callout tone="accent" title="計画を保存しました" style={{ marginTop: 18 }}>
                {savedPlan.stop_name} ・ {savedPlan.rest_minutes}分（
                {formatRestWindow(
                  savedPlan.service_date,
                  savedPlan.rest_start_at,
                  savedPlan.rest_end_at,
                  savedPlan.rest_start_time,
                  savedPlan.rest_end_time,
                )}
                ）{'\n'}
                車両 {savedPlan.vehicle?.plate_number ?? '未紐付け'} ・ 下の「実績の記録」に進んでください。
              </Callout>
            ) : (
              <Btn
                testID="save-plan-button"
                label={savingPlan ? '保存中…' : 'この休憩で計画する'}
                icon="check"
                onPress={onSavePlan}
                disabled={savingPlan}
                style={{ marginTop: 20 }}
              />
            )}
          </>
        ) : (
          <>
            <Callout tone="warn" title="この条件では休憩地を選べません">
              {reco.message}
            </Callout>
            <View style={{ gap: 10, marginTop: 16 }}>
              {reco.reasons.map((reason, index) => (
                <Bullet key={index}>{reason}</Bullet>
              ))}
            </View>
            <Divider />
            <Eyebrow>候補ごとの判定</Eyebrow>
            <View style={{ marginTop: 12, gap: 10 }}>
              {reco.alternatives.map((alt) => (
                <View key={alt.stop_id} style={styles.altRow}>
                  <Badge label={`${alt.stop_id}地点`} tone="neutral" />
                  <Text style={styles.altReason}>{alt.reason}</Text>
                </View>
              ))}
            </View>
            <Btn
              label="条件を変えてもう一度"
              variant="secondary"
              icon="rotate-ccw"
              onPress={onResetPlan}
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
  recoHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 4 },
  recoIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recoTitle: {
    fontSize: fontSize.h2,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 3,
    letterSpacing: -0.4,
  },
  altRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  altReason: { flex: 1, fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },
});
