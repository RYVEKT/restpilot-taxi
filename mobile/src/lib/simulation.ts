import {
  FREE_FLOW_MINUTES,
  STOPS,
  formatClock,
  localTodayServiceDate,
  recommendPlan,
} from './planner';
import type { ParkingMap, ParkingStatus, PlanRequest, Recommendation, StopId } from './types';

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

export interface SimulationPlanConfig {
  restStop: StopId;
  restMinutes: number;
  trafficDelayMinutes: number;
  parking: ParkingMap;
}

export interface SimulationConditions {
  trafficDelayMinutes: number;
  restTargetMinutes: number;
  parking: ParkingMap;
}

export interface SimulationTimeline {
  plan: SimulationPlanConfig;
  restStop: StopId;
  restStopName: string;
  restStopMinutes: number;
  restMinutes: number;
  trafficDelayMinutes: number;
  restStartMinute: number;
  restEndMinute: number;
  arrivalMinute: number;
  totalMinutes: number;
  tempWarmStartMinute: number;
  tempPeakMinute: number;
  tempCoolEndMinute: number;
  reeferStrongStartMinute: number;
  reeferStrongEndMinute: number;
  phases: SimulationPhaseInfo[];
  events: SimulationEvent[];
  departureClock: string;
  restStartClock: string;
  restEndClock: string;
  arrivalClock: string;
}

export interface SimulationOptimizationResult {
  recommendation: Recommendation;
  timeline: SimulationTimeline | null;
  thresholdMinutes: number;
  conditions: SimulationConditions;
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
export const SIM_REST_MINUTES = 60;
export const SIM_DURATION_MS = 60_000;
export const SIM_REST_STOP: StopId = 'A';
export const SIM_REST_START_MINUTE = 20;
export const SIM_REST_END_MINUTE = 80;
export const SIM_ARRIVAL_MINUTE = FREE_FLOW_MINUTES + SIM_REST_MINUTES;
export const SIM_TOTAL_MINUTES = FREE_FLOW_MINUTES + SIM_REST_MINUTES;
export const SIM_TEMP_TARGET = { min: 2, max: 6 };
export const SIM_CO2_WARN_PPM = 1000;

export const DEFAULT_SIM_CONDITIONS: SimulationConditions = {
  trafficDelayMinutes: 0,
  restTargetMinutes: SIM_REST_MINUTES,
  parking: { A: 'available', B: 'uncertain', C: 'full' },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function normalizeDelay(value: number): number {
  return Math.min(120, Math.max(0, Math.round(value)));
}

function normalizeRestTarget(value: number): number {
  return Math.min(240, Math.max(15, Math.round(value)));
}

function parkingPassLabel(status: ParkingStatus): string {
  if (status === 'uncertain') return '空きが不確実';
  if (status === 'full') return '満車';
  return '空きあり';
}

export function buildSimulationTimeline(plan: SimulationPlanConfig): SimulationTimeline {
  const stop = STOPS.find((item) => item.id === plan.restStop) ?? STOPS[0];
  const restMinutes = Math.max(0, Math.round(plan.restMinutes));
  const trafficDelayMinutes = normalizeDelay(plan.trafficDelayMinutes);
  const restStopMinutes = stop.minutes_from_start;
  const restStartMinute = restStopMinutes;
  const restEndMinute = restStartMinute + restMinutes;
  const totalMinutes = FREE_FLOW_MINUTES + restMinutes + trafficDelayMinutes;
  const arrivalMinute = totalMinutes;
  const tempWarmStartMinute = totalMinutes - 40;
  const tempPeakMinute = totalMinutes - 30;
  const tempCoolEndMinute = totalMinutes - 10;
  const reeferStrongStartMinute = totalMinutes - 35;
  const reeferStrongEndMinute = totalMinutes - 12;

  const departureClock = formatClock(SIM_START_MINUTE);
  const restStartClock = formatClock(SIM_START_MINUTE + restStartMinute);
  const restEndClock = formatClock(SIM_START_MINUTE + restEndMinute);
  const arrivalClock = formatClock(SIM_START_MINUTE + arrivalMinute);

  const remainingStops = STOPS.filter((item) => item.minutes_from_start > restStopMinutes);
  const driveCaption =
    remainingStops.length > 0
      ? `${remainingStops.map((item) => item.id).join('・')}地点を通過`
      : '岐阜羽島ICへ向けて走行';

  const phases: SimulationPhaseInfo[] = [
    {
      id: 'to-rest',
      label: '出発・走行',
      caption: `東京 → ${stop.id}地点`,
      startMinute: 0,
      endMinute: restStartMinute,
    },
    {
      id: 'rest',
      label: `${stop.id}地点で休憩`,
      caption: `${restMinutes}分休憩・窓開け換気`,
      startMinute: restStartMinute,
      endMinute: restEndMinute,
    },
    {
      id: 'drive',
      label: '再出発・走行',
      caption: driveCaption,
      startMinute: restEndMinute,
      endMinute: reeferStrongStartMinute,
    },
    {
      id: 'finish',
      label: '温度調整・到着',
      caption: '冷凍機を強運転 → 岐阜羽島IC',
      startMinute: reeferStrongStartMinute,
      endMinute: arrivalMinute,
    },
  ];

  const events: SimulationEvent[] = [];
  const restArrivalClock = restStartClock;
  const windowOpenClock = formatClock(SIM_START_MINUTE + restStartMinute + 2);
  const restEndEventClock = restEndClock;

  events.push({
    atMinute: 0,
    tone: 'info',
    title: `${departureClock} 東京を出発`,
    detail: `体調チェック「問題ない」／計画: ${stop.id}地点で${restMinutes}分休憩・到着予定 ${arrivalClock}`,
  });
  events.push({
    atMinute: 12,
    tone: 'ok',
    title: '荷室温度 4.3°C — 荷室はデモ設定範囲内です',
    detail: '目標 2〜6°C の範囲内。冷凍機は標準運転です。',
  });
  events.push({
    atMinute: restStartMinute - 2,
    tone: 'warn',
    title: `CO2 1,100 ppm — CO2濃度が高いです`,
    detail: '窓を開けて換気しましょう。',
  });
  events.push({
    atMinute: restStartMinute,
    tone: 'info',
    title: `${restArrivalClock} ${stop.id}地点に到着`,
    detail: 'PブレーキON・駐車場「空きあり」を確認。休憩を開始します。',
  });
  events.push({
    atMinute: restStartMinute + 2,
    tone: 'info',
    title: `${windowOpenClock} 窓を開けて換気`,
    detail: '運転席の窓を開け、車内の空気を入れ替えています。',
  });
  events.push({
    atMinute: restStartMinute + 12,
    tone: 'ok',
    title: 'CO2 650 ppm — 換気完了',
    detail: '車内の空気は快適です。休憩を継続します。',
  });
  events.push({
    atMinute: restEndMinute,
    tone: 'info',
    title: `${restEndEventClock} 休憩終了・${stop.id}地点を出発`,
    detail: `休憩${restMinutes}分を記録。実績は車両センサー検知から自動反映されます。`,
  });

  // Remaining candidate stops are passed after the rest. Delay is spread over the
  // remaining drive so the later candidates arrive proportionally later.
  const remainingFreeMinutes = Math.max(1, FREE_FLOW_MINUTES - restStopMinutes);
  remainingStops.forEach((item) => {
    const freeDelta = item.minutes_from_start - restStopMinutes;
    const passMinute =
      restEndMinute + freeDelta + Math.round((trafficDelayMinutes * freeDelta) / remainingFreeMinutes);
    const passClock = formatClock(SIM_START_MINUTE + passMinute);
    const isLastStop = item.id === STOPS[STOPS.length - 1].id;
    const detail = isLastStop
      ? '目的地まで順調に走行中です。'
      : `駐車場の状況: ${parkingPassLabel(plan.parking[item.id])}（計画では利用しない判断）。`;
    events.push({
      atMinute: passMinute,
      tone: 'info',
      title: `${passClock} ${item.id}地点を通過`,
      detail,
    });
  });

  events.push({
    atMinute: totalMinutes - 32,
    tone: 'warn',
    title: '荷室温度が目標を上回りました — 温度を下げましょう',
    detail: '目標 2〜6°C を上回りました。冷凍機を強運転に切り替えます。',
  });
  events.push({
    atMinute: totalMinutes - 20,
    tone: 'ok',
    title: '荷室温度が目標範囲に戻りました — 荷室はデモ設定範囲内です',
    detail: '冷凍機の強運転で目標範囲に戻りました。',
  });
  events.push({
    atMinute: arrivalMinute,
    tone: 'ok',
    title: `${arrivalClock} 岐阜羽島ICに到着`,
    detail: '運行完了。休憩実績を車両センサー（モック）から記録しました。',
  });
  events.sort((a, b) => a.atMinute - b.atMinute);

  return {
    plan: {
      restStop: stop.id,
      restMinutes,
      trafficDelayMinutes,
      parking: { ...plan.parking },
    },
    restStop: stop.id,
    restStopName: stop.name,
    restStopMinutes,
    restMinutes,
    trafficDelayMinutes,
    restStartMinute,
    restEndMinute,
    arrivalMinute,
    totalMinutes,
    tempWarmStartMinute,
    tempPeakMinute,
    tempCoolEndMinute,
    reeferStrongStartMinute,
    reeferStrongEndMinute,
    phases,
    events,
    departureClock,
    restStartClock,
    restEndClock,
    arrivalClock,
  };
}

export const DEFAULT_SIM_TIMELINE = buildSimulationTimeline({
  restStop: SIM_REST_STOP,
  restMinutes: SIM_REST_MINUTES,
  trafficDelayMinutes: DEFAULT_SIM_CONDITIONS.trafficDelayMinutes,
  parking: DEFAULT_SIM_CONDITIONS.parking,
});

export const SIM_PHASES = DEFAULT_SIM_TIMELINE.phases;
export const SIM_EVENTS = DEFAULT_SIM_TIMELINE.events;

export function optimizeSimulationRoute(conditions: SimulationConditions): SimulationOptimizationResult {
  const trafficDelayMinutes = normalizeDelay(conditions.trafficDelayMinutes);
  const restTargetMinutes = normalizeRestTarget(conditions.restTargetMinutes);
  const parking: ParkingMap = { ...conditions.parking };
  const request: PlanRequest = {
    service_date: localTodayServiceDate(),
    departure_time: formatClock(SIM_START_MINUTE),
    rest_target_minutes: restTargetMinutes,
    advance_minutes: 0,
    traffic_delay_minutes: trafficDelayMinutes,
    parking,
    arrival_deadline: null,
  };
  const recommendation = recommendPlan(request);
  const thresholdMinutes = restTargetMinutes - trafficDelayMinutes;
  const timeline =
    recommendation.outcome === 'ok' && recommendation.selected_stop
      ? buildSimulationTimeline({
          restStop: recommendation.selected_stop,
          restMinutes: recommendation.rest_minutes,
          trafficDelayMinutes,
          parking,
        })
      : null;

  return {
    recommendation,
    timeline,
    thresholdMinutes,
    conditions: { trafficDelayMinutes, restTargetMinutes, parking },
  };
}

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

export function simProgressFromMinute(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  return clamp01(minute / timeline.totalMinutes);
}

export function simMinuteFromProgress(
  progress: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  return clamp01(progress) * timeline.totalMinutes;
}

export function travelMinuteAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  const m = clamp(minute, 0, timeline.totalMinutes);
  if (m <= timeline.restStartMinute) return m;
  if (m <= timeline.restEndMinute) return timeline.restStopMinutes;
  const remainingFree = Math.max(0, FREE_FLOW_MINUTES - timeline.restStopMinutes);
  const remainingDriveMinutes = Math.max(1, timeline.totalMinutes - timeline.restEndMinute);
  const afterRest = m - timeline.restEndMinute;
  return timeline.restStopMinutes + (afterRest / remainingDriveMinutes) * remainingFree;
}

export function phaseAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): SimulationPhase {
  const m = clamp(minute, 0, timeline.totalMinutes);
  if (m >= timeline.arrivalMinute) return 'arrived';
  if (m < timeline.restStartMinute) return 'driving_to_rest';
  if (m < timeline.restEndMinute) return 'resting';
  return 'driving_to_destination';
}

export function phaseIndexAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  const m = clamp(minute, 0, timeline.totalMinutes);
  if (m < timeline.restStartMinute) return 0;
  if (m < timeline.restEndMinute) return 1;
  if (m < timeline.reeferStrongStartMinute) return 2;
  return 3;
}

export function routeFractionAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  return clamp01(travelMinuteAt(minute, timeline) / FREE_FLOW_MINUTES);
}

export function cargoTempAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  const m = clamp(minute, 0, timeline.totalMinutes);
  if (m <= timeline.tempWarmStartMinute) {
    return 4.2 + (m / timeline.tempWarmStartMinute) * 0.8;
  }
  if (m <= timeline.tempPeakMinute) {
    const span = Math.max(1, timeline.tempPeakMinute - timeline.tempWarmStartMinute);
    return 5.0 + ((m - timeline.tempWarmStartMinute) / span) * 2.2;
  }
  if (m <= timeline.tempCoolEndMinute) {
    const span = Math.max(1, timeline.tempCoolEndMinute - timeline.tempPeakMinute);
    return 7.2 - ((m - timeline.tempPeakMinute) / span) * 2.8;
  }
  return 4.4;
}

export function cargoTempStatusAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): CargoTempStatus {
  return cargoTempAt(minute, timeline) > SIM_TEMP_TARGET.max ? 'high' : 'optimal';
}

export function co2At(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  const m = clamp(minute, 0, timeline.totalMinutes);
  const stopAt = timeline.restStartMinute;
  if (m <= stopAt - 2) return 620 + (m / Math.max(1, stopAt - 2)) * 480;
  if (m <= stopAt + 2) return 1100;
  if (m <= stopAt + 12) return 1100 - ((m - (stopAt + 2)) / 10) * 450;
  if (m <= timeline.restEndMinute) return 650;
  const afterRestSpan = Math.max(1, timeline.totalMinutes - timeline.restEndMinute);
  return 650 + ((m - timeline.restEndMinute) / afterRestSpan) * 250;
}

export function co2StatusAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): Co2Status {
  const m = clamp(minute, 0, timeline.totalMinutes);
  if (co2At(m, timeline) >= SIM_CO2_WARN_PPM) return 'high';
  if (m >= timeline.restStartMinute + 2 && m < timeline.restEndMinute) return 'ventilating';
  return 'fresh';
}

export function windowOpenAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): boolean {
  const m = clamp(minute, 0, timeline.totalMinutes);
  return m >= timeline.restStartMinute + 2 && m < timeline.restEndMinute;
}

export function locationLabelAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): string {
  const m = clamp(minute, 0, timeline.totalMinutes);
  if (m >= timeline.arrivalMinute) return '岐阜羽島IC（デモ目的地）';
  if (m >= timeline.restEndMinute) {
    const travel = travelMinuteAt(m, timeline);
    const remaining = STOPS.filter((stop) => stop.minutes_from_start > timeline.restStopMinutes);
    const nextIndex = remaining.findIndex((stop) => travel < stop.minutes_from_start - 1e-9);
    if (nextIndex === -1) return `${STOPS[STOPS.length - 1].id}地点 → 岐阜羽島IC`;
    const nextStop = remaining[nextIndex];
    const fromStop = nextIndex === 0 ? timeline.restStop : remaining[nextIndex - 1].id;
    return `${fromStop}地点 → ${nextStop.id}地点`;
  }
  if (m >= timeline.restStartMinute) return `${timeline.restStop}地点（休憩中）`;
  if (m <= 0) return '東京（デモ出発地）';
  return `東京 → ${timeline.restStop}地点`;
}

export function speedKmhAt(
  minute: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): number {
  const m = clamp(minute, 0, timeline.totalMinutes);
  const parked =
    (m >= timeline.restStartMinute && m < timeline.restEndMinute) || m >= timeline.arrivalMinute;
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

export function getSimulationSnapshot(
  progress: number,
  timeline: SimulationTimeline = DEFAULT_SIM_TIMELINE,
): SimulationSnapshot {
  const p = clamp01(progress);
  const simMinute = simMinuteFromProgress(p, timeline);
  const currentEventIndex = Math.max(
    0,
    timeline.events.reduce(
      (found, event, index) => (event.atMinute <= simMinute + 1e-9 ? index : found),
      0,
    ),
  );
  const phase = phaseAt(simMinute, timeline);
  const parkingBrake =
    (simMinute >= timeline.restStartMinute && simMinute < timeline.restEndMinute) ||
    simMinute >= timeline.arrivalMinute;

  return {
    progress: p,
    simMinute,
    clock: formatClock(SIM_START_MINUTE + simMinute),
    phase,
    phaseIndex: phaseIndexAt(simMinute, timeline),
    routeFraction: routeFractionAt(simMinute, timeline),
    travelMinute: travelMinuteAt(simMinute, timeline),
    locationLabel: locationLabelAt(simMinute, timeline),
    speedKmh: speedKmhAt(simMinute, timeline),
    ignitionOn: !parkingBrake,
    parkingBrake,
    windowOpen: windowOpenAt(simMinute, timeline),
    reeferLevel:
      simMinute >= timeline.reeferStrongStartMinute && simMinute < timeline.reeferStrongEndMinute
        ? '強'
        : '標準',
    cargoTempC: cargoTempAt(simMinute, timeline),
    cargoTempStatus: cargoTempStatusAt(simMinute, timeline),
    co2Ppm: co2At(simMinute, timeline),
    co2Status: co2StatusAt(simMinute, timeline),
    currentEventIndex,
    currentEvent: timeline.events[currentEventIndex],
  };
}
