import { ApiError } from './errors';
import { isValidClock, mockEta, parseClock, recommendPlan } from './planner';
import type {
  DriverId,
  EtaInfo,
  FleetDriver,
  FleetOverview,
  HistoryResponse,
  PlanRequest,
  RecordRestRequest,
  SavedPlan,
} from './types';

/**
 * In-memory fallback so the UI still works in Expo Go when the local backend
 * is unreachable. Mirrors the backend contract; nothing is persisted.
 */

export const OFFLINE_DRIVERS: Record<DriverId, { name: string; companyName: string }> = {
  'demo-01': { name: 'ドライバー 01', companyName: 'デモ運輸' },
  'demo-02': { name: 'ドライバー 02', companyName: 'デモ運輸' },
};

let nextPlanId = 1;
let nextRestId = 1;
const plans: SavedPlan[] = [];

function seed(): void {
  const created = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  plans.push({
    id: nextPlanId++,
    driver_id: 'demo-02',
    departure_time: '07:00',
    selected_stop: 'A',
    stop_name: 'A地点（デモ）',
    stop_minutes_from_start: 20,
    rest_minutes: 60,
    rest_start_time: '07:20',
    rest_end_time: '08:20',
    estimated_arrival_time: '10:20',
    delay_minutes: 0,
    delivery_conflict: false,
    reasons: [
      'A地点は出発から20分地点で、目標60分の休憩を取れます。',
      '駐車場の空きが確認できている地点のうち、最も遅い地点を選びました。',
    ],
    created_at: created,
    rest_record: {
      id: nextRestId++,
      plan_id: 1,
      actual_start_time: '07:25',
      actual_end_time: '08:25',
      rest_minutes: 60,
      parking_feedback: 'available',
      created_at: created,
    },
  });
}
seed();

export function localEta(scenarioDelay: number): EtaInfo {
  return mockEta(scenarioDelay);
}

export function localSavePlan(identity: DriverId, req: PlanRequest): SavedPlan {
  const rec = recommendPlan(req);
  if (
    rec.outcome !== 'ok' ||
    !rec.selected_stop ||
    !rec.stop_name ||
    rec.stop_minutes_from_start === null ||
    !rec.rest_start_time ||
    !rec.rest_end_time
  ) {
    throw new ApiError(422, rec.message);
  }
  const plan: SavedPlan = {
    id: nextPlanId++,
    driver_id: identity,
    departure_time: req.departure_time,
    selected_stop: rec.selected_stop,
    stop_name: rec.stop_name,
    stop_minutes_from_start: rec.stop_minutes_from_start,
    rest_minutes: rec.rest_minutes,
    rest_start_time: rec.rest_start_time,
    rest_end_time: rec.rest_end_time,
    estimated_arrival_time: rec.estimated_arrival_time,
    delay_minutes: rec.delay_minutes,
    delivery_conflict: rec.delivery_conflict,
    reasons: rec.reasons,
    created_at: new Date().toISOString(),
    rest_record: null,
  };
  plans.unshift(plan);
  return plan;
}

export function localRecordRest(identity: DriverId, body: RecordRestRequest): SavedPlan {
  const plan = plans.find((p) => p.id === body.plan_id);
  if (!plan) throw new ApiError(404, '計画が見つかりません。');
  if (plan.driver_id !== identity) throw new ApiError(403, '他のドライバーの計画には記録できません。');
  if (plan.rest_record) throw new ApiError(409, 'この計画にはすでに実績が記録されています。');
  if (!body.parked_confirmed) throw new ApiError(422, '駐車できたことを確認してから記録してください。');
  if (!isValidClock(body.actual_start_time) || !isValidClock(body.actual_end_time)) {
    throw new ApiError(422, '時刻は HH:MM の形式で入力してください。');
  }
  const start = parseClock(body.actual_start_time);
  const end = parseClock(body.actual_end_time);
  if (end <= start) throw new ApiError(422, '終了時刻は開始時刻より後にしてください。');

  for (const other of plans) {
    if (other.driver_id !== identity || !other.rest_record || other.id === plan.id) continue;
    const otherStart = parseClock(other.rest_record.actual_start_time);
    const otherEnd = parseClock(other.rest_record.actual_end_time);
    if (start < otherEnd && otherStart < end) {
      throw new ApiError(409, '他の実績記録と時間が重なっています。');
    }
  }

  const record = {
    id: nextRestId++,
    plan_id: plan.id,
    actual_start_time: body.actual_start_time,
    actual_end_time: body.actual_end_time,
    rest_minutes: end - start,
    parking_feedback: body.parking_feedback,
    created_at: new Date().toISOString(),
  };
  plan.rest_record = record;
  return plan;
}

export function localHistory(identity: DriverId): HistoryResponse {
  const driver = OFFLINE_DRIVERS[identity];
  return {
    driver: { id: identity, name: driver.name, company_name: driver.companyName },
    plans: plans.filter((p) => p.driver_id === identity),
  };
}

export function localFleet(): FleetOverview {
  const drivers: FleetDriver[] = (Object.keys(OFFLINE_DRIVERS) as DriverId[]).map((id) => {
    const driverPlans = plans.filter((p) => p.driver_id === id);
    const latest = driverPlans[0] ?? null;
    const latestRecord = driverPlans
      .map((p) => p.rest_record)
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0] ?? null;
    return {
      id,
      name: OFFLINE_DRIVERS[id].name,
      plan_count: driverPlans.length,
      rest_count: driverPlans.filter((p) => p.rest_record).length,
      latest_plan: latest
        ? {
            id: latest.id,
            selected_stop: latest.selected_stop,
            stop_name: latest.stop_name,
            departure_time: latest.departure_time,
            rest_start_time: latest.rest_start_time,
            rest_end_time: latest.rest_end_time,
            estimated_arrival_time: latest.estimated_arrival_time,
            created_at: latest.created_at,
            has_rest: latest.rest_record !== null,
          }
        : null,
      latest_rest: latestRecord
        ? {
            actual_start_time: latestRecord.actual_start_time,
            actual_end_time: latestRecord.actual_end_time,
            rest_minutes: latestRecord.rest_minutes,
            parking_feedback: latestRecord.parking_feedback,
            created_at: latestRecord.created_at,
          }
        : null,
    };
  });
  return {
    company: { id: 'demo-company', name: 'デモ運輸' },
    totals: {
      drivers: drivers.length,
      plans: plans.length,
      rests: plans.filter((p) => p.rest_record).length,
    },
    drivers,
  };
}
