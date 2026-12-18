import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icons';
import {
  Badge,
  Callout,
  Card,
  Divider,
  Eyebrow,
  FieldLabel,
  Hint,
  SectionTitle,
  SegmentedControl,
} from '@/components/ui';
import { MOCK_SLEEP, type ConditionChoice } from '@/hooks/useDriverSession';
import { colors, fontSize, radius, tabularNums } from '@/lib/theme';

interface ConditionSectionProps {
  sleepMode: 'auto' | 'manual';
  onSleepModeChange: (mode: 'auto' | 'manual') => void;
  sleepBig: string;
  manualHours: string;
  manualMinutes: string;
  onManualHoursChange: (value: string) => void;
  onManualMinutesChange: (value: string) => void;
  condition: ConditionChoice;
  onSelectCondition: (next: 'ok' | 'concern') => void;
}

export function ConditionSection({
  sleepMode,
  onSleepModeChange,
  sleepBig,
  manualHours,
  manualMinutes,
  onManualHoursChange,
  onManualMinutesChange,
  condition,
  onSelectCondition,
}: ConditionSectionProps) {
  return (
    <>
      <SectionTitle index="01" title="コンディション" subtitle="出発前の睡眠と体調を確認" />
      <Card>
        <View style={styles.sleepHeader}>
          <View style={styles.sleepIconBox}>
            <Icon name="moon" size={20} color={colors.accent} strokeWidth={2.1} />
          </View>
          <View style={{ flex: 1 }}>
            <Eyebrow>きょうの睡眠</Eyebrow>
            <Text style={styles.sleepBig}>{sleepBig}</Text>
            <Text style={styles.sleepSub}>
              {sleepMode === 'auto'
                ? `就寝 ${MOCK_SLEEP.bedtime} ・ 起床 ${MOCK_SLEEP.wakeTime}`
                : '手入力（任意）'}
            </Text>
          </View>
          <Badge label={sleepMode === 'auto' ? MOCK_SLEEP.source : '手入力'} tone="neutral" />
        </View>

        <View style={{ marginTop: 16 }}>
          <SegmentedControl
            value={sleepMode}
            onChange={onSleepModeChange}
            options={[
              { label: '自動取得（モック）', value: 'auto' },
              { label: '手入力', value: 'manual' },
            ]}
          />
        </View>

        {sleepMode === 'manual' ? (
          <View style={styles.manualRow}>
            <View style={{ flex: 1 }}>
              <FieldLabel>時間</FieldLabel>
              <TextInput
                value={manualHours}
                onChangeText={onManualHoursChange}
                keyboardType="number-pad"
                placeholder="6"
                placeholderTextColor={colors.faint}
                maxLength={2}
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel>分</FieldLabel>
              <TextInput
                value={manualMinutes}
                onChangeText={onManualMinutesChange}
                keyboardType="number-pad"
                placeholder="40"
                placeholderTextColor={colors.faint}
                maxLength={2}
                style={styles.input}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.privacyRow}>
          <Icon name="shield-check" size={14} color={colors.faint} strokeWidth={2} />
          <Text style={styles.privacyNote}>
            睡眠の情報はこの端末の中だけで使い、サーバーには送信しません。
          </Text>
        </View>

        <Divider />

        <FieldLabel required>出発前の体調チェック</FieldLabel>
        <Text style={styles.conditionQuestion}>眠気や体調に不安はありますか？</Text>

        <View style={styles.conditionGrid}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: condition === 'ok' }}
            onPress={() => onSelectCondition('ok')}
            style={({ pressed }) => [
              styles.conditionOption,
              condition === 'ok' && styles.conditionOptionOk,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={[
                styles.conditionOptionIcon,
                condition === 'ok' && { backgroundColor: colors.accent },
              ]}
            >
              <Icon
                name="check"
                size={16}
                color={condition === 'ok' ? colors.accentInk : colors.sub}
                strokeWidth={2.6}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.conditionOptionTitle,
                  condition === 'ok' && { color: colors.accentOnSoft },
                ]}
              >
                問題ない
              </Text>
              <Text style={styles.conditionOptionSub}>運行条件へ進む</Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: condition === 'concern' }}
            onPress={() => onSelectCondition('concern')}
            style={({ pressed }) => [
              styles.conditionOption,
              condition === 'concern' && styles.conditionOptionConcern,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={[
                styles.conditionOptionIcon,
                condition === 'concern' && { backgroundColor: colors.danger },
              ]}
            >
              <Icon
                name="alert-triangle"
                size={15}
                color={condition === 'concern' ? colors.surface : colors.sub}
                strokeWidth={2.4}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.conditionOptionTitle,
                  condition === 'concern' && { color: colors.dangerOnSoft },
                ]}
              >
                不安がある
              </Text>
              <Text style={styles.conditionOptionSub}>安全確保を優先</Text>
            </View>
          </Pressable>
        </View>

        {condition === null ? (
          <View style={{ marginTop: 12 }}>
            <Hint>選択してください。確認できるまで計画は作成できません。</Hint>
          </View>
        ) : null}
        {condition === 'concern' ? (
          <Callout
            tone="danger"
            title="運転よりも安全確保を優先してください"
            style={{ marginTop: 14 }}
          >
            眠気や体調に不安があるときは出発計画を作成できません。無理に運転を続けず、安全な場所で休憩してください。
          </Callout>
        ) : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  sleepHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  sleepIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sleepBig: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 4,
    letterSpacing: -0.7,
    ...tabularNums,
  },
  sleepSub: { fontSize: fontSize.small, color: colors.sub, marginTop: 3 },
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
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 14 },
  privacyNote: { flex: 1, fontSize: fontSize.caption, color: colors.faint, lineHeight: 19 },
  conditionQuestion: {
    fontSize: fontSize.bodyLg,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: 14,
    letterSpacing: -0.2,
  },
  conditionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  conditionOption: {
    flexGrow: 1,
    flexBasis: 200,
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.lineInteractive,
    backgroundColor: colors.surface,
  },
  conditionOptionOk: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  conditionOptionConcern: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
  conditionOptionIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conditionOptionTitle: { fontSize: fontSize.body, fontWeight: '800', color: colors.ink },
  conditionOptionSub: { fontSize: fontSize.caption, color: colors.sub, marginTop: 2 },
});
