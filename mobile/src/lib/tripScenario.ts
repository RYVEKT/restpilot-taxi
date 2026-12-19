import { requestFromAssignment } from './driverDemo';
import { FREE_FLOW_MINUTES, evaluateContinuousDriving, formatClock, formatLocalDateTime, parseClock, parseLocalDateTime, recommendPlan } from './planner';
import type { Recommendation } from './types';

// Only for the interactive demo. These are scenario controls, not a fitted fatigue model.
// The simulated accident counts use equal approach lengths, traffic volumes and periods.
export const sampleStops = [
  { id: 'B', name: '海老名SA', minute: 50, spaces: 18, incidents: 2 },
  { id: 'C', name: '足柄SA', minute: 85, spaces: 12, incidents: 3 },
  { id: 'D', name: '駿河湾沼津SA', minute: 110, spaces: 23, incidents: 1 },
  { id: 'E', name: '静岡SA', minute: 150, spaces: 0, incidents: 0 },
] as const;

type Stop = Omit<(typeof sampleStops)[number], 'spaces' | 'incidents'> & { spaces: number; incidents: number };
export type TripRecommendation = Omit<Recommendation, 'selected_stop'> & { selected_stop: string | null };

export function tripScenario(sleep: number, breakfast: string, stops: readonly Stop[] = sampleStops) {
  const request = requestFromAssignment();
  const base = recommendPlan(request);
  const departure = parseClock(request.departure_time);
  const start = parseClock(breakfast) + 180 + (sleep - 400) / 2;
  const window = formatClock(start) + '〜' + formatClock(start + 30);
  const options = stops.map(stop => {
    const check = evaluateContinuousDriving({
      first_leg_minutes: stop.minute, second_leg_minutes: FREE_FLOW_MINUTES - stop.minute + base.delay_minutes,
      rest_minutes: base.rest_minutes,
    });
    const arrival = departure + stop.minute;
    const reason = check.status !== 'compliant' ? '運転4時間超' : stop.spaces <= 0 ? '満車'
      : arrival > start - 5 ? '到着が遅い' : null;
    return { ...stop, check, reason, clock: formatClock(arrival) };
  });
  const chosen = options.filter(o => !o.reason)
    .sort((a, b) => a.incidents - b.incidents || b.spaces - a.spaces || a.minute - b.minute)[0];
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
