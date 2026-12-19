import { cargoTempAt, co2At, DEFAULT_SIM_TIMELINE, SIM_TEMP_TARGET, SIM_CO2_WARN_PPM } from './simulation';
import type { journeyFrame } from './driverJourney';

// Animated example values. Temperature and CO₂ have separate trajectories.
export function cabinAt(frame: ReturnType<typeof journeyFrame>) {
  const { minute, stopAt, restEnd, total } = frame;
  const co2 = Math.round(co2At(minute, {
    ...DEFAULT_SIM_TIMELINE, restStartMinute: stopAt, restEndMinute: restEnd, totalMinutes: total,
  }));
  const cargo = cargoTempAt(minute + DEFAULT_SIM_TIMELINE.totalMinutes - total);
  const cabin = minute < stopAt ? 22 + 6 * minute / stopAt
    : 28 - 5 * Math.min(1, (minute - stopAt) / 15);
  const hot = cabin >= 26;
  const stale = co2 >= SIM_CO2_WARN_PPM;
  const alert = hot || stale || cargo > SIM_TEMP_TARGET.max;
  const message = stale ? '窓を開けて換気しましょう' + (hot ? '。冷房も確認してください' : '')
    : hot ? '車内が暑くなっています。冷房を調整しましょう'
    : minute >= stopAt && minute < stopAt + 15 ? '換気・冷房中　車内温度が下がっています'
    : cargo > SIM_TEMP_TARGET.max ? '荷室の冷却設定を確認してください'
    : '車内環境は安定しています';
  return { cabin, co2, cargo, alert, message };
}
