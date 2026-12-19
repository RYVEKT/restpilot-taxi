import { requestFromAssignment } from './driverDemo';
import { FREE_FLOW_MINUTES, evaluateContinuousDriving, formatClock, formatLocalDateTime, parseClock, parseLocalDateTime, recommendPlan } from './planner';
import type { Recommendation } from './types';

// Only for the interactive demo. These are scenario controls, not a fitted fatigue model.
export const sampleStops = [
  { id: 'B', name: '海老名SA', minute: 50, spaces: 18 },
  { id: 'C', name: '足柄SA', minute: 85, spaces: 12 },
  { id: 'D', name: '駿河湾沼津SA', minute: 110, spaces: 23 },
  { id: 'E', name: '静岡SA', minute: 150, spaces: 0 },
] as const;

type Stop = Omit<(typeof sampleStops)[number], 'spaces'> & { spaces: number };
export type TripRecommendation = Omit<Recommendation, 'selected_stop'> & { selected_stop: string | null };

export function tripScenario(sleep: number, breakfast: string, stops: readonly Stop[] = sampleStops) {
  const request = requestFromAssignment();
  const base = recommendPlan(request);
  const departure = parseClock(request.departure_time);
  const start = parseClock(breakfast) + 180 + (sleep - 400) / 2;
  const window = formatClock(start) + '〜' + formatClock(start + 30);
  const options = stops.map(stop => {
    const after = FREE_FLOW_MINUTES - stop.minute + base.delay_minutes;
    const check = evaluateContinuousDriving({
      first_leg_minutes: stop.minute, second_leg_minutes: after,
      rest_minutes: base.rest_minutes,
    });
    const arrival = departure + stop.minute;
    const excess = Math.max(0, check.continuous_driving_minutes - check.max_continuous_driving_minutes);
    const limitLabel = excess > 0 ? `${stop.minute > after ? '休憩前' : '休憩後'}に${excess}分超過`
      : !check.rest_meets_minimum ? '休憩時間不足' : '基準内';
    const reason = check.status !== 'compliant' ? limitLabel : stop.spaces <= 0 ? '満車'
      : arrival > start - 5 ? '到着が遅い' : null;
    return { ...stop, after, excess, limitLabel, check, reason, clock: formatClock(arrival) };
  });
  // Minimise the longest uninterrupted leg. Use free spaces to break ties.
  const chosen = options.filter(o => !o.reason)
    .sort((a, b) => a.check.continuous_driving_minutes - b.check.continuous_driving_minutes
      || b.spaces - a.spaces || a.minute - b.minute)[0];
  const at = chosen ? parseLocalDateTime(base.departure_at) + chosen.minute : null;
  const rec: TripRecommendation = {
    ...base, outcome: chosen ? 'ok' : 'replan', selected_stop: chosen?.id ?? null,
    stop_name: chosen?.name ?? null, stop_minutes_from_start: chosen?.minute ?? null,
    rest_start_time: chosen?.clock ?? null,
    rest_end_time: at === null ? null : formatClock(at + base.rest_minutes),
    rest_start_at: at === null ? null : formatLocalDateTime(at),
    rest_end_at: at === null ? null : formatLocalDateTime(at + base.rest_minutes),
    compliance: chosen?.check ?? null, reasons: [], alternatives: [],
    message: chosen ? '休憩候補あり' : '条件を満たす休憩場所がありません。配車の見直しが必要です。',
  };
  return { request, rec, window, options, chosen, sleep, breakfast, lead: chosen ? start - departure - chosen.minute : 0 };
}

export type Scenario = ReturnType<typeof tripScenario>;
