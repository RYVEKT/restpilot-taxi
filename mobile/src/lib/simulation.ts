import { formatClock, FREE_FLOW_MINUTES } from './planner';

export type SimulationPhase =
  | 'driving_to_rest'
  | 'resting'
  | 'driving_to_destination'
  | 'arrived';
export type SimulationTone = 'info' | 'ok' | 'warn' | 'danger';
export type CargoTempStatus = 'optimal' | 'high';
export type Co2Status = 'fresh' | 'ventilating' | 'high';

export interface SimulationEvent {
  atMinute: number;
  tone: SimulationTone;
  title: string;
  detail: string;
}

export interface SimulationPhaseInfo {
  id: string;
  label: string;
  caption: string;
  startMinute: number;
  endMinute: number;
}

export interface SimulationSnapshot {
  progress: number;
  simMinute: number;
  clock: string;
  phase: SimulationPhase;
  phaseIndex: number;
  routeFraction: number;
  travelMinute: number;
  locationLabel: string;
  speedKmh: number;
  ignitionOn: boolean;
  parkingBrake: boolean;
  windowOpen: boolean;
  reeferLevel: '標準' | '強';
  cargoTempC: number;
  cargoTempStatus: CargoTempStatus;
  co2Ppm: number;
  co2Status: Co2Status;
  currentEventIndex: number;
  currentEvent: SimulationEvent;
}

/** All values in this module are deterministic synthetic demo data. */
export const SIM_START_MINUTE = 7 * 60;
export const SIM_TOTAL_MINUTES = 200;
export const SIM_DURATION_MS = 60_000;
export const SIM_REST_STOP = 'A';
export const SIM_REST_START_MINUTE = 20;
export const SIM_REST_END_MINUTE = 80;
export const SIM_ARRIVAL_MINUTE = 200;
export const SIM_TEMP_TARGET = { min: 2, max: 6 };
export const SIM_CO2_WARN_PPM = 1000;

export const SIM_PHASES: SimulationPhaseInfo[] = [
  { id: 'to-rest', label: '出発・走行', caption: '東京 → A地点', startMinute: 0, endMinute: 20 },
  { id: 'rest', label: 'A地点で休憩', caption: '60分休憩・窓開け換気', startMinute: 20, endMinute: 80 },
  { id: 'drive', label: '再出発・走行', caption: 'B・C地点を通過', startMinute: 80, endMinute: 165 },
  { id: 'finish', label: '温度調整・到着', caption: '冷凍機を強運転 → 静岡', startMinute: 165, endMinute: 200 },
];

export const SIM_EVENTS: SimulationEvent[] = [
  {
    atMinute: 0,
    tone: 'info',
    title: '07:00 東京を出発',
    detail: '体調チェック「問題ない」／計画: A地点で60分休憩・到着予定 10:20',
  },
  {
    atMinute: 12,
    tone: 'ok',
    title: '荷室温度 4.3°C — 今の温度は最適です',
    detail: '目標 2〜6°C の範囲内。冷凍機は標準運転です。',
  },
  {
    atMinute: 18,
    tone: 'warn',
    title: 'CO2 1,100 ppm — CO2濃度が高いです',
    detail: '窓を開けて換気しましょう。',
  },
  {
    atMinute: 20,
    tone: 'info',
    title: '07:20 A地点に到着',
    detail: 'PブレーキON・駐車場「空きあり」を確認。休憩を開始します。',
  },
  {
    atMinute: 22,
    tone: 'info',
    title: '07:22 窓を開けて換気',
    detail: '運転席の窓を開け、車内の空気を入れ替えています。',
  },
  {
    atMinute: 32,
    tone: 'ok',
    title: 'CO2 650 ppm — 換気完了',
    detail: '車内の空気は快適です。休憩を継続します。',
  },
  {
    atMinute: 80,
    tone: 'info',
    title: '08:20 休憩終了・A地点を出発',
    detail: '休憩60分を記録。実績は車両センサー検知から自動反映されます。',
  },
  {
    atMinute: 110,
    tone: 'info',
    title: '08:50 B地点を通過',
    detail: '駐車場の状況: 空きが不確実（計画では利用しない判断）。',
  },
  {
    atMinute: 145,
    tone: 'info',
    title: '09:25 C地点を通過',
    detail: '目的地まで順調に走行中です。',
  },
  {
    atMinute: 168,
    tone: 'warn',
    title: '荷室温度が目標を上回りました — 温度を下げましょう',
    detail: '目標 2〜6°C を上回りました。冷凍機を強運転に切り替えます。',
  },
  {
    atMinute: 180,
    tone: 'ok',
    title: '荷室温度が目標範囲に戻りました — 今の温度は最適です',
    detail: '冷凍機の強運転で目標範囲に戻りました。',
  },
  {
    atMinute: 200,
    tone: 'ok',
    title: '10:20 静岡に到着',
    detail: '運行完了。休憩実績を車両センサー（モック）から記録しました。',
  },
];

/** Route polyline points in a synthetic 800x460 map. Fractions are travel progress. */
export const SIM_ROUTE_POINTS: { fraction: number; x: number; y: number }[] = [
  { fraction: 0, x: 92, y: 188 },
  { fraction: 0.07, x: 136, y: 172 },
  { fraction: 20 / FREE_FLOW_MINUTES, x: 188, y: 158 },
  { fraction: 0.22, x: 236, y: 182 },
  { fraction: 0.3, x: 294, y: 216 },
  { fraction: 50 / FREE_FLOW_MINUTES, x: 356, y: 224 },
  { fraction: 0.45, x: 420, y: 208 },
  { fraction: 0.53, x: 474, y: 198 },
  { fraction: 85 / FREE_FLOW_MINUTES, x: 540, y: 214 },
  { fraction: 0.72, x: 600, y: 248 },
  { fraction: 0.83, x: 646, y: 270 },
  { fraction: 0.91, x: 674, y: 284 },
  { fraction: 1, x: 706, y: 300 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function simProgressFromMinute(minute: number): number {
  return clamp01(minute / SIM_TOTAL_MINUTES);
}

export function simMinuteFromProgress(progress: number): number {
  return clamp01(progress) * SIM_TOTAL_MINUTES;
}

export function travelMinuteAt(minute: number): number {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (m <= SIM_REST_START_MINUTE) return m;
  if (m <= SIM_REST_END_MINUTE) return SIM_REST_START_MINUTE;
  return m - (SIM_REST_END_MINUTE - SIM_REST_START_MINUTE);
}

export function phaseAt(minute: number): SimulationPhase {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (m >= SIM_ARRIVAL_MINUTE) return 'arrived';
  if (m < SIM_REST_START_MINUTE) return 'driving_to_rest';
  if (m < SIM_REST_END_MINUTE) return 'resting';
  return 'driving_to_destination';
}

export function phaseIndexAt(minute: number): number {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (m < SIM_REST_START_MINUTE) return 0;
  if (m < SIM_REST_END_MINUTE) return 1;
  if (m < 165) return 2;
  return 3;
}

export function routeFractionAt(minute: number): number {
  return clamp01(travelMinuteAt(minute) / FREE_FLOW_MINUTES);
}

export function cargoTempAt(minute: number): number {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (m <= 160) return 4.2 + (m / 160) * 0.8;
  if (m <= 170) return 5.0 + ((m - 160) / 10) * 2.2;
  if (m <= 190) return 7.2 - ((m - 170) / 20) * 2.8;
  return 4.4;
}

export function cargoTempStatusAt(minute: number): CargoTempStatus {
  return cargoTempAt(minute) > SIM_TEMP_TARGET.max ? 'high' : 'optimal';
}

export function co2At(minute: number): number {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (m <= 18) return 620 + (m / 18) * 480;
  if (m <= 22) return 1100;
  if (m <= 32) return 1100 - ((m - 22) / 10) * 450;
  if (m <= 80) return 650;
  return 650 + ((m - 80) / 120) * 250;
}

export function co2StatusAt(minute: number): Co2Status {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (co2At(m) >= SIM_CO2_WARN_PPM) return 'high';
  if (m >= 22 && m < 80) return 'ventilating';
  return 'fresh';
}

export function windowOpenAt(minute: number): boolean {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  return m >= 22 && m < 80;
}

export function locationLabelAt(minute: number): string {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  if (m >= SIM_ARRIVAL_MINUTE) return '静岡（デモ目的地）';
  if (m >= SIM_REST_END_MINUTE) {
    const travel = m - (SIM_REST_END_MINUTE - SIM_REST_START_MINUTE);
    if (travel < 50) return 'A地点 → B地点';
    if (travel < 85) return 'B地点 → C地点';
    return 'C地点 → 静岡';
  }
  if (m >= SIM_REST_START_MINUTE) return 'A地点（休憩中）';
  if (m <= 0) return '東京（デモ出発地）';
  return '東京 → A地点';
}

export function speedKmhAt(minute: number): number {
  const m = clamp(minute, 0, SIM_TOTAL_MINUTES);
  const parked = (m >= SIM_REST_START_MINUTE && m < SIM_REST_END_MINUTE) || m >= SIM_ARRIVAL_MINUTE;
  if (parked) return 0;
  return Math.max(0, Math.round(52 + 6 * Math.sin(m / 11)));
}

export function routePointAt(fraction: number): { x: number; y: number; angleDeg: number } {
  const f = clamp01(fraction);
  const points = SIM_ROUTE_POINTS;
  if (f <= points[0].fraction) {
    const angle = Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x) * (180 / Math.PI);
    return { x: points[0].x, y: points[0].y, angleDeg: angle };
  }
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (f <= b.fraction) {
      const t = (f - a.fraction) / (b.fraction - a.fraction);
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * (180 / Math.PI);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angleDeg: angle };
    }
  }
  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  const angle = Math.atan2(last.y - prev.y, last.x - prev.x) * (180 / Math.PI);
  return { x: last.x, y: last.y, angleDeg: angle };
}

export function routePointsUpTo(fraction: number): { x: number; y: number }[] {
  const f = clamp01(fraction);
  const points = SIM_ROUTE_POINTS.filter((point) => point.fraction < f - 1e-9).map((point) => ({
    x: point.x,
    y: point.y,
  }));
  const edge = routePointAt(f);
  points.push({ x: edge.x, y: edge.y });
  return points;
}

export function getSimulationSnapshot(progress: number): SimulationSnapshot {
  const p = clamp01(progress);
  const simMinute = simMinuteFromProgress(p);
  const currentEventIndex = Math.max(
    0,
    SIM_EVENTS.reduce((found, event, index) => (event.atMinute <= simMinute + 1e-9 ? index : found), 0),
  );
  const phase = phaseAt(simMinute);
  const parkingBrake =
    (simMinute >= SIM_REST_START_MINUTE && simMinute < SIM_REST_END_MINUTE) ||
    simMinute >= SIM_ARRIVAL_MINUTE;

  return {
    progress: p,
    simMinute,
    clock: formatClock(SIM_START_MINUTE + simMinute),
    phase,
    phaseIndex: phaseIndexAt(simMinute),
    routeFraction: routeFractionAt(simMinute),
    travelMinute: travelMinuteAt(simMinute),
    locationLabel: locationLabelAt(simMinute),
    speedKmh: speedKmhAt(simMinute),
    ignitionOn: !parkingBrake,
    parkingBrake,
    windowOpen: windowOpenAt(simMinute),
    reeferLevel: simMinute >= 165 && simMinute < 188 ? '強' : '標準',
    cargoTempC: cargoTempAt(simMinute),
    cargoTempStatus: cargoTempStatusAt(simMinute),
    co2Ppm: co2At(simMinute),
    co2Status: co2StatusAt(simMinute),
    currentEventIndex,
    currentEvent: SIM_EVENTS[currentEventIndex],
  };
}
