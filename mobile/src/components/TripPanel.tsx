import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buildSimulationTimeline, cargoTempAt, co2At, SIM_CO2_WARN_PPM, SIM_TEMP_TARGET } from '@/lib/simulation';
import { colors } from '@/lib/theme';
import type { Recommendation } from '@/lib/types';
import type { JourneyFrame } from './DriverJourneyControls';
import { Btn } from './ui';

export function TripPanel({ frame, rec, advance, skipSave, saving, error }: {
  frame: JourneyFrame;
  rec: Recommendation;
  advance: () => void;
  skipSave: () => void;
  saving: boolean;
  error: string | null;
}) {
  const timeline = useMemo(() => buildSimulationTimeline({
    restStop: rec.selected_stop ?? 'B', restMinutes: rec.rest_minutes,
    trafficDelayMinutes: rec.delay_minutes,
    parking: { A: 'available', B: 'available', C: 'uncertain' },
  }), [rec]);
  const co2 = Math.round(co2At(frame.minute, timeline));
  const cargo = cargoTempAt(frame.minute, timeline);
  const cabin = (22 + (co2 - 620) / 160).toFixed(1);
  const { phase } = frame;
  const resting = phase === 'resting';
  const message = co2 >= SIM_CO2_WARN_PPM
    ? '安全を確認して窓を開け、換気しましょう'
    : resting && frame.minute < frame.stopAt + 12 ? '換気中 ・ CO₂濃度が下がっています'
    : cargo > SIM_TEMP_TARGET.max ? '荷室温度が上昇中です。冷却設定を確認してください'
    : '車内環境は安定しています';
  return (
    <View style={s.wrap}>
      <View style={s.row}>
        {[['車内温度', cabin + ' °C'], ['荷室温度', cargo.toFixed(1) + ' °C'], ['車内 CO₂', co2 + ' ppm']].map(([label, value]) =>
          <View key={label}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.value}>{value}</Text>
          </View>)}
      </View>
      <Text style={[s.notice, (co2 >= SIM_CO2_WARN_PPM || cargo > SIM_TEMP_TARGET.max) && s.alert]}>{message}</Text>
      {phase === 'parked' && <Btn label="駐車を確認して休憩開始" onPress={advance} />}
      {resting && <Text style={s.timer}>残り {Math.ceil(frame.restEnd - frame.minute)} 分 ／ {rec.rest_minutes} 分</Text>}
      {phase === 'rested' && <Btn label={saving ? '保存中…' : error ? 'もう一度保存して再出発' : '休憩終了・再出発'} disabled={saving} onPress={advance} />}
      {error && phase === 'rested' && <>
        <Text style={s.alert}>休憩を保存できませんでした。{error}</Text>
        <Btn compact variant="secondary" label="保存せずにデモを続ける" onPress={skipSave} />
      </>}
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { gap: 6, marginTop: 0 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  label: { color: colors.sub, fontSize: 12 },
  value: { color: colors.ink, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  notice: { backgroundColor: colors.accentSoft, color: colors.accentOnSoft, padding: 7, borderRadius: 8, fontSize: 12 },
  alert: { backgroundColor: '#fff0d6', color: colors.warn, fontWeight: '700' },
  timer: { fontSize: 16, fontWeight: '700', textAlign: 'center', color: colors.accent },
});
