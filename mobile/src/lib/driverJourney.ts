import { FREE_FLOW_MINUTES, formatClock, parseClock } from './planner';
import type { Recommendation } from './types';

export const JOURNEY_POINTS = [
  { minute: 0, x: 310, y: 65 }, { minute: 20, x: 285, y: 113 },
  { minute: 50, x: 245, y: 170 }, { minute: 85, x: 192, y: 213 },
  { minute: 150, x: 157, y: 260 }, { minute: 210, x: 108, y: 275 },
  { minute: 270, x: 62, y: 238 }, { minute: 300, x: 40, y: 188 },
];

export function journeyFrame(rec: Recommendation, elapsed: number) {
  const stopAt = rec.stop_minutes_from_start ?? 50;
  const restEnd = stopAt + rec.rest_minutes;
  const total = FREE_FLOW_MINUTES + rec.rest_minutes + rec.delay_minutes;
  const minute = Math.max(0, Math.min(total, elapsed));
  const phase = minute >= total ? 'arrived' : minute >= restEnd ? 'resumed' : minute >= stopAt ? 'resting' : minute > 0 ? 'driving' : 'ready';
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
  const label = { ready: '出発前', driving: '休憩地点へ走行中', resting: '休憩中', resumed: '再出発・目的地へ', arrived: '到着・運行完了' }[phase];
  return { phase, label, minute, total, restEnd, stopAt, x, y, path,
    clock: formatClock(parseClock(rec.departure_time) + Math.floor(minute)),
    progress: minute / total,
  };
}
