import type { ComponentRef, ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export const DRIVER_TOUR = [
  { title: '休憩場所が、地図で分かる', text: '運行を受け取ると、渋滞と駐車場の条件から休憩候補を提案。トラックの動きとデモ時刻で、運行の流れも確認できます。' },
  { title: '健康情報は、本人の端末だけに', text: '睡眠情報はドライバーの端末内で扱い、運行管理者へは送りません。運行の共有と、健康情報のプライバシーを両立します。' },
  { title: '計画から、休憩の実績まで', text: '計画を確定すると走行デモが始まります。「記録」では車両センサーの停車情報を使って休憩を記録でき、同じデモ内の運行管理画面にも反映します。' },
];

export function TourControls({ step, onChange, onClose, onRestart }: {
  step: number | null; onChange: (step: number) => void; onClose: () => void; onRestart: () => void;
}) {
  return <View style={s.controls}>
    {step === null ? <Pressable testID="tour-restart" accessibilityRole="button" onPress={onRestart} style={s.button}><Text style={s.label}>主要機能のツアー</Text></Pressable> : <>
      <Text style={s.label}>見どころ {step + 1} / 3</Text>
      <View style={{ flex: 1 }} />
      {step > 0 && <Pressable accessibilityRole="button" accessibilityLabel="ツアーの前の説明へ" onPress={() => onChange(step - 1)} style={s.button}><Text style={s.label}>戻る</Text></Pressable>}
      <Pressable testID="tour-next" accessibilityRole="button" onPress={() => step === 2 ? onClose() : onChange(step + 1)} style={s.button}><Text style={s.label}>{step === 2 ? '完了' : '次へ →'}</Text></Pressable>
      <Pressable testID="tour-close" accessibilityRole="button" accessibilityLabel="ツアーを閉じる" onPress={onClose} style={s.close}><Text style={s.cross}>×</Text></Pressable>
    </>}
  </View>;
}

export function TourTarget({ active, index, targetRef, children }: { active: boolean; index: number; targetRef?: Ref<ComponentRef<typeof View>>; children: ReactNode }) {
  return <View ref={targetRef} collapsable={false} testID={`tour-target-${index}`} style={[s.target, active && s.active]}>
    {active && <View testID="tour-explanation" style={s.explanation} accessibilityLiveRegion="polite">
      <Text style={s.title}>{DRIVER_TOUR[index].title}</Text>
      <Text style={s.text}>{DRIVER_TOUR[index].text}</Text>
      <Text style={s.note}>デモでは配車・デバイス・センサーはモックです。</Text>
    </View>}
    {children}
  </View>;
}

const s = StyleSheet.create({
  controls: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 4, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#ecdcd9' },
  button: { minHeight: 44, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '700', color: '#a52c32' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cross: { fontSize: 27, color: '#a52c32' },
  target: { borderWidth: 2, borderColor: 'transparent', borderRadius: 18 },
  active: { borderColor: '#d63b43', backgroundColor: '#fffafa' },
  explanation: { padding: 12, backgroundColor: '#fff0f0', borderTopLeftRadius: 15, borderTopRightRadius: 15, gap: 5 },
  title: { fontSize: 15, fontWeight: '800', color: '#a52c32' },
  text: { fontSize: 12, lineHeight: 19, color: '#672d32' },
  note: { fontSize: 10, lineHeight: 15, color: '#8a5659' },
});
