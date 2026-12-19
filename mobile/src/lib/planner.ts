import type {
  Alternative,
  EtaInfo,
  ParkingStatus,
  PlanRequest,
  Recommendation,
  StopId,
  StopInfo,
} from './types';

export const FREE_FLOW_MINUTES = 300;
export const ROUTE_FROM = '東京（デモ出発地）';
export const ROUTE_TO = '岐阜羽島IC（デモ目的地）';

export const STOPS: StopInfo[] = [
  { id: 'A', name: '港北PA（下り・デモ）', minutes_from_start: 20 },
  { id: 'B', name: '海老名SA（下り・デモ）', minutes_from_start: 50 },
  { id: 'C', name: '足柄SA（下り・デモ）', minutes_from_start: 85 },
];

export function parseClock(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) throw new Error(`時刻の形式が正しくありません: ${value}`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new Error(`時刻の範囲が正しくありません: ${value}`);
  return hours * 60 + minutes;
}

export function formatClock(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function isValidClock(value: string): boolean {
  try {
    parseClock(value);
    return true;
  } catch {
    return false;
  }
}

export function minutesBetween(start: string, end: string): number {
  return parseClock(end) - parseClock(start);
}

function parkingStopReason(status: ParkingStatus): string {
  if (status === 'uncertain') return '駐車場の空き状況が不確実なため、確実な休憩先として扱いません。';
  if (status === 'full') return '満車の見込みのため対象外です。';
  return '';
}

export function recommendPlan(req: PlanRequest): Recommendation {
  const departure = parseClock(req.departure_time);
  const threshold = req.rest_target_minutes - req.advance_minutes - req.traffic_delay_minutes;

  const feasibleStops = STOPS.filter(
    (stop) => stop.minutes_from_start <= threshold && req.parking[stop.id] === 'available',
  );
  const selected = feasibleStops.length > 0 ? feasibleStops[feasibleStops.length - 1] : null;

  const estimatedArrival = formatClock(
    departure + FREE_FLOW_MINUTES + req.traffic_delay_minutes + req.rest_target_minutes,
  );

  const alternatives: Alternative[] = STOPS.map((stop) => {
    let reason: string;
    if (stop.minutes_from_start > threshold) {
      reason = `目標タイミング（出発後${threshold}分）より遅いため対象外です。`;
    } else if (req.parking[stop.id] !== 'available') {
      reason = parkingStopReason(req.parking[stop.id]);
    } else {
      reason = `出発から${stop.minutes_from_start}分地点。${req.rest_target_minutes}分の休憩を取れます。`;
    }
    const status: Alternative['status'] =
      selected && selected.id === stop.id ? 'selected' : stop.minutes_from_start <= threshold && req.parking[stop.id] === 'available' ? 'feasible' : 'infeasible';
    return { stop_id: stop.id, stop_name: stop.name, status, reason };
  });

  if (!selected) {
    const nearest = STOPS[0];
    const reasons: string[] = [];
    if (threshold < nearest.minutes_from_start) {
      reasons.push(
        `目標${req.rest_target_minutes}分 − 早め${req.advance_minutes}分 − 遅れ${req.traffic_delay_minutes}分 = 出発後${threshold}分以内の到着が必要ですが、最も近いA地点でも${nearest.minutes_from_start}分かかります。`,
      );
    } else {
      const blocked = STOPS.filter((s) => s.minutes_from_start <= threshold && req.parking[s.id] !== 'available');
      reasons.push(
        `到着枠は出発後${threshold}分ありますが、候補（${blocked.map((s) => `${s.id}地点`).join('・')}）はいずれも駐車場の空きが確認できていません。`,
      );
    }
    return {
      outcome: 'replan',
      selected_stop: null,
      stop_name: null,
      stop_minutes_from_start: null,
      rest_minutes: req.rest_target_minutes,
      departure_time: req.departure_time,
      rest_start_time: null,
      rest_end_time: null,
      estimated_arrival_time: estimatedArrival,
      delay_minutes: req.traffic_delay_minutes,
      delivery_conflict: false,
      reasons,
      alternatives,
      message: `この条件では目標${req.rest_target_minutes}分の休憩を取れる地点がありません。出発を早めるか、目標時間や早めの休憩の見直しを検討してください。`,
    };
  }

  const restStart = departure + selected.minutes_from_start;
  const restEnd = restStart + req.rest_target_minutes;
  const arrivalTotal = departure + FREE_FLOW_MINUTES + req.traffic_delay_minutes + req.rest_target_minutes;
  const restStartTime = formatClock(restStart);
  const restEndTime = formatClock(restEnd);

  let deliveryConflict = false;
  if (req.arrival_deadline) {
    const deadline = parseClock(req.arrival_deadline);
    deliveryConflict = arrivalTotal >= 1440 || arrivalTotal > deadline;
  }

  const reasons: string[] = [
    `${selected.id}地点は出発から${selected.minutes_from_start}分地点で、目標${req.rest_target_minutes}分の休憩を取れます。`,
    '駐車場の空きが確認できている地点のうち、最も遅い地点を選びました。',
  ];
  if (req.advance_minutes > 0 || req.traffic_delay_minutes > 0) {
    reasons.push(`早め${req.advance_minutes}分と遅れ${req.traffic_delay_minutes}分を差し引いた到着枠は出発後${threshold}分です。`);
  }
  if (deliveryConflict && req.arrival_deadline) {
    reasons.push(
      `到着予定 ${estimatedArrival} は納品期限 ${req.arrival_deadline} を過ぎます。休憩時間は削らず、出発時刻の見直しを検討してください。`,
    );
  }

  return {
    outcome: 'ok',
    selected_stop: selected.id,
    stop_name: selected.name,
    stop_minutes_from_start: selected.minutes_from_start,
    rest_minutes: req.rest_target_minutes,
    departure_time: req.departure_time,
    rest_start_time: restStartTime,
    rest_end_time: restEndTime,
    estimated_arrival_time: estimatedArrival,
    delay_minutes: req.traffic_delay_minutes,
    delivery_conflict: deliveryConflict,
    reasons,
    alternatives,
    message: `${selected.id}地点で${req.rest_target_minutes}分の休憩を計画しました。`,
  };
}

export function mockEta(scenarioDelay: number): EtaInfo {
  const delay = Math.min(60, Math.max(0, Math.round(scenarioDelay)));
  return {
    provider: 'mock',
    is_mock: true,
    free_flow_minutes: FREE_FLOW_MINUTES,
    traffic_minutes: FREE_FLOW_MINUTES + delay,
    delay_minutes: delay,
    captured_at: new Date().toISOString(),
    note: '開発用の合成渋滞データです（オフライン計算）',
  };
}

export function defaultParking(): Record<StopId, ParkingStatus> {
  return { A: 'available', B: 'available', C: 'available' };
}
