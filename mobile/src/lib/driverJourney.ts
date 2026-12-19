import { FREE_FLOW_MINUTES, formatClock, parseClock } from './planner';
import type { TripRecommendation as Recommendation } from './tripScenario';

export const JOURNEY_POINTS = [
  { minute: 0, x: 310, y: 65 }, { minute: 20, x: 285, y: 113 },
  { minute: 50, x: 245, y: 170 }, { minute: 85, x: 192, y: 213 },
  { minute: 110, x: 179, y: 231 }, { minute: 150, x: 157, y: 260 }, { minute: 210, x: 108, y: 275 },
  { minute: 270, x: 62, y: 238 }, { minute: 300, x: 40, y: 188 },
];

export function journeyFrame(rec: Recommendation, elapsed: number, leg?: Leg) {
  const stopAt = rec.stop_minutes_from_start ?? 50;
  const restEnd = stopAt + rec.rest_minutes;
  const total = FREE_FLOW_MINUTES + rec.rest_minutes + rec.delay_minutes;
  const minute = Math.max(0, Math.min(leg ? journeyLimit(rec, leg) : total, elapsed));
  const phase = leg === 'outbound' && minute === stopAt ? 'parked'
    : leg === 'break' && minute === restEnd ? 'rested'
    : minute >= total ? 'arrived' : minute >= restEnd ? 'resumed' : minute >= stopAt ? 'resting' : minute > 0 ? 'driving' : 'ready';
  const travel = minute <= stopAt ? minute : minute < restEnd ? stopAt :
    stopAt + (minute - restEnd) * (FREE_FLOW_MINUTES - stopAt) / (total - restEnd);
  const index = JOURNEY_POINTS.findIndex((point) => point.minute >= travel);
  const end = JOURNEY_POINTS[Math.max(1, index)];
  const start = JOURNEY_POINTS[Math.max(0, index - 1)];
  const fraction = (travel - start.minute) / (end.minute - start.minute);
  const x = start.x + (end.x - start.x) * fraction;
  const y = start.y + (end.y - start.y) * fraction;
  const path = [...JOURNEY_POINTS.filter((point) => point.minute < travel), { x, y }]
    .map((point, i) => `${i ? 'L' : 'M'}${point.x} ${point.y}`).join(' ');
  const label = { parked: '休憩地点に到着', rested: '休憩終了待ち', ready: '出発前', driving: '休憩地点へ走行中', resting: '休憩中', resumed: '再出発・目的地へ', arrived: '到着・運行完了' }[phase];
  const remainingKm = Math.ceil(360 * (1 - travel / FREE_FLOW_MINUTES));
  const location = travel === stopAt ? rec.stop_name?.split('（')[0] ?? '休憩地点'
    : travel >= 300 ? '岐阜羽島IC' : travel >= 270 ? '名古屋方面'
    : travel >= 210 ? '浜松方面' : travel >= 150 ? '静岡方面'
    : travel >= 85 ? '御殿場方面' : travel > 0 ? '東名高速' : '東京営業所';
  return { remainingKm, location, travel, phase, label, minute, total, restEnd, stopAt, x, y, path,
    clock: formatClock(parseClock(rec.departure_time) + Math.floor(minute)),
    progress: minute / total,
  };
}

export type Leg = 'outbound' | 'break' | 'inbound';

export function journeyLimit(rec: Recommendation, leg: Leg) {
  const stop = rec.stop_minutes_from_start ?? 50;
  if (leg === 'outbound') return stop;
  if (leg === 'break') return stop + rec.rest_minutes;
  return FREE_FLOW_MINUTES + rec.rest_minutes + rec.delay_minutes;
}
