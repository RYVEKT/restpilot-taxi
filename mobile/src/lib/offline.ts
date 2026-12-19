import type { TripRecommendation } from './tripScenario';
import { ApiError } from './errors';
import {
  FREE_FLOW_MINUTES,
  MINUTES_PER_DAY,
  combineLocalDateTime,
  epochDayToServiceDate,
  evaluateContinuousDriving,
  formatClock,
  formatLocalDateTime,
  isValidClock,
  isValidServiceDate,
  localTodayServiceDate,
  mockEta,
  parseClock,
  parseLocalDateTime,
  recommendPlan,
} from './planner';
import type {
  DriverId,
  EtaInfo,
  FleetDriver,
  FleetOverview,
  HistoryResponse,
  PlanRequest,
  RecordRestRequest,
  RestRecord,
  SavedPlan,
  VehicleInfo,
  VehicleSummary,
} from './types';

// A rest record is a break within one plan, not an overnight daily rest period.
const MAX_ACTUAL_REST_MINUTES = 12 * 60;

/**
 * In-memory fallback so the UI still works in Expo Go when the local backend
 * is unreachable. Mirrors the backend contract; nothing is persisted.
 */

export const OFFLINE_DRIVERS: Record<DriverId, { name: string; companyName: string }> = {
  'demo-01': { name: 'ドライバー 01', companyName: 'デモ運輸' },
  'demo-02': { name: 'ドライバー 02', companyName: 'デモ運輸' },
};

const capturedAt = new Date().toISOString();

export const OFFLINE_VEHICLES: Record<DriverId, VehicleInfo> = {
  'demo-01': {
    id: 'veh-01',
    plate_number: '品川 100 あ 12-34',
    chassis_number: 'RP2-DEMO-0001',
    vehicle_type: '大型ウイングトラック',
    length_m: 8.5,
    height_m: 3.4,
    max_payload_kg: 10000,
    has_reefer: false,
    telematics_source: '車載テレマティクス（モック）',
    telemetry: {
      captured_at: capturedAt,
      location_label: '海老名SA（下り・デモ）付近',
      stop_id: 'B',
      speed_kmh: 0,
      ignition_on: false,
      parking_brake: true,
      parked_since: '08:50',
      odometer_km: 48210,
      reefer_on: false,
      parking_observation: 'available',
      rest_detected: {
        stop_id: 'B',
        stop_name: '海老名SA（下り・デモ）',
        start_time: '08:50',
        end_time: '09:50',
        parking_feedback: 'available',
      },
    },
  },
  'demo-02': {
    id: 'veh-02',
    plate_number: '静岡 200 い 56-78',
    chassis_number: 'RP2-DEMO-0002',
    vehicle_type: '中型冷凍トラック',
    length_m: 6.2,
    height_m: 3.1,
    max_payload_kg: 4000,
    has_reefer: true,
    telematics_source: '車載テレマティクス（モック）',
    telemetry: {
      captured_at: capturedAt,
      location_label: '港北PA（下り・デモ）付近',
      stop_id: 'A',
      speed_kmh: 0,
      ignition_on: false,
      parking_brake: true,
      parked_since: '07:25',
      odometer_km: 31580,
      reefer_on: true,
      parking_observation: 'available',
      rest_detected: {
        stop_id: 'A',
        stop_name: '港北PA（下り・デモ）',
        start_time: '07:25',
        end_time: '08:25',
        parking_feedback: 'available',
      },
    },
  },
};

function vehicleSummary(vehicle: VehicleInfo): VehicleSummary {
  const { telemetry: _telemetry, ...summary } = vehicle;
  return summary;
}

function clonePlan(plan: SavedPlan): SavedPlan {
  return {
    ...plan,
    compliance: plan.compliance ? { ...plan.compliance } : null,
    reasons: [...plan.reasons],
    vehicle: plan.vehicle ? { ...plan.vehicle } : null,
    rest_record: plan.rest_record ? { ...plan.rest_record } : null,
  };
}

let nextPlanId = 1;
let nextRestId = 1;
let plans: SavedPlan[] = [];

function createSeedPlan(): SavedPlan {
  const created = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const planId = nextPlanId++;
  const serviceDate = localTodayServiceDate();
  const departureAbs = combineLocalDateTime(serviceDate, '07:00');
  const restStartAbs = departureAbs + 20;
  const restEndAbs = restStartAbs + 60;
  const arrivalAbs = departureAbs + FREE_FLOW_MINUTES + 60;
  const actualStartAbs = combineLocalDateTime(serviceDate, '07:25');
  const actualEndAbs = combineLocalDateTime(serviceDate, '08:25');
  const compliance = evaluateContinuousDriving({
    first_leg_minutes: 20,
    second_leg_minutes: FREE_FLOW_MINUTES - 20,
    rest_minutes: 60,
  });
  return {
    id: planId,
    driver_id: 'demo-02',
    service_date: serviceDate,
    departure_time: '07:00',
    departure_at: formatLocalDateTime(departureAbs),
    selected_stop: 'A',
    stop_name: '港北PA（下り・デモ）',
    stop_minutes_from_start: 20,
    rest_minutes: 60,
    rest_start_time: '07:20',
    rest_end_time: '08:20',
    rest_start_at: formatLocalDateTime(restStartAbs),
    rest_end_at: formatLocalDateTime(restEndAbs),
    estimated_arrival_time: '13:00',
    estimated_arrival_at: formatLocalDateTime(arrivalAbs),
    arrival_deadline_at: null,
    delay_minutes: 0,
    delivery_conflict: false,
    compliance,
    reasons: [
      'A地点は出発から20分地点で、目標60分の休憩を取れます。',
      '駐車場の空きが確認できている地点のうち、最も遅い地点を選びました。',
    ],
    created_at: created,
    vehicle: vehicleSummary(OFFLINE_VEHICLES['demo-02']),
    rest_record: {
      id: nextRestId++,
      plan_id: planId,
      service_date: serviceDate,
      actual_start_time: '07:25',
      actual_end_time: '08:25',
      actual_start_at: formatLocalDateTime(actualStartAbs),
      actual_end_at: formatLocalDateTime(actualEndAbs),
      rest_minutes: 60,
      parking_feedback: 'available',
      recorded_via: 'vehicle_sensor',
      created_at: created,
    },
  };
}

// Only replace the previous synthetic run, never API plans or manual history.
let previousScenarioId: number | undefined;

export function beginScenario(identity: DriverId, rec: TripRecommendation): SavedPlan {
  const next = localSaveRecommendation(identity, rec);
  plans = plans.filter(item => item.id !== previousScenarioId || item.driver_id !== identity);
  previousScenarioId = next.id;
  return next;
}

export function resetOfflineStore(): void {
  previousScenarioId = undefined;
  nextPlanId = 1;
  nextRestId = 1;
  plans = [createSeedPlan()];
}

resetOfflineStore();

function findOverlappingRest(
  identity: DriverId,
  excludePlanId: number,
  startAbs: number,
  endAbs: number,
): RestRecord | null {
  for (const other of plans) {
    if (other.driver_id !== identity || !other.rest_record || other.id === excludePlanId) {
      continue;
    }
    const otherStart = parseLocalDateTime(other.rest_record.actual_start_at);
    const otherEnd = parseLocalDateTime(other.rest_record.actual_end_at);
    if (startAbs < otherEnd && otherStart < endAbs) {
      return other.rest_record;
    }
  }
  return null;
}

function formatRestInterval(rest: RestRecord): string {
  const startAbs = parseLocalDateTime(rest.actual_start_at);
  const endAbs = parseLocalDateTime(rest.actual_end_at);
  const startDay = Math.floor(startAbs / MINUTES_PER_DAY);
  const endDay = Math.floor(endAbs / MINUTES_PER_DAY);
  if (startDay === endDay) {
    return `${formatClock(startAbs)}〜${formatClock(endAbs)}`;
  }
  const startIso = epochDayToServiceDate(startDay);
  const endIso = epochDayToServiceDate(endDay);
  const startLabel = `${Number(startIso.slice(5, 7))}/${Number(startIso.slice(8, 10))} ${formatClock(startAbs)}`;
  const endLabel = `${Number(endIso.slice(5, 7))}/${Number(endIso.slice(8, 10))} ${formatClock(endAbs)}`;
  return `${startLabel}〜${endLabel}`;
}

export function localEta(scenarioDelay: number): EtaInfo {
  return mockEta(scenarioDelay);
}

export function localVehicle(identity: DriverId): VehicleInfo {
  const vehicle = OFFLINE_VEHICLES[identity];
  return {
    ...vehicle,
    telemetry: {
      ...vehicle.telemetry,
      rest_detected: vehicle.telemetry.rest_detected
        ? { ...vehicle.telemetry.rest_detected }
        : null,
    },
  };
}

export function localSavePlan(identity: DriverId, req: PlanRequest): SavedPlan {
  return localSaveRecommendation(identity, recommendPlan(req));
}

function localSaveRecommendation(identity: DriverId, rec: TripRecommendation): SavedPlan {
  if (
    rec.outcome !== 'ok' ||
    !rec.selected_stop ||
    !rec.stop_name ||
    rec.stop_minutes_from_start === null ||
    !rec.rest_start_time ||
    !rec.rest_end_time ||
    !rec.rest_start_at ||
    !rec.rest_end_at
  ) {
    throw new ApiError(422, rec.message);
  }
  const plan: SavedPlan = {
    id: nextPlanId++,
    driver_id: identity,
    service_date: rec.service_date,
    departure_time: rec.departure_time,
    departure_at: rec.departure_at,
    selected_stop: rec.selected_stop,
    stop_name: rec.stop_name,
    stop_minutes_from_start: rec.stop_minutes_from_start,
    rest_minutes: rec.rest_minutes,
    rest_start_time: rec.rest_start_time,
    rest_end_time: rec.rest_end_time,
    rest_start_at: rec.rest_start_at,
    rest_end_at: rec.rest_end_at,
    estimated_arrival_time: rec.estimated_arrival_time,
    estimated_arrival_at: rec.estimated_arrival_at,
    arrival_deadline_at: rec.arrival_deadline_at,
    delay_minutes: rec.delay_minutes,
    delivery_conflict: rec.delivery_conflict,
    compliance: rec.compliance,
    reasons: [...rec.reasons],
    created_at: new Date().toISOString(),
    vehicle: vehicleSummary(OFFLINE_VEHICLES[identity]),
    rest_record: null,
  };
  plans = [plan, ...plans];
  return clonePlan(plan);
}

export function localRecordRest(identity: DriverId, body: RecordRestRequest): SavedPlan {
  const index = plans.findIndex((p) => p.id === body.plan_id);
  const plan = index >= 0 ? plans[index] : undefined;
  if (!plan) throw new ApiError(404, '計画が見つかりません。');
  if (plan.driver_id !== identity) {
    throw new ApiError(403, '他のドライバーの計画には記録できません。');
  }
  if (plan.rest_record) throw new ApiError(409, 'この計画にはすでに実績が記録されています。');
  if (!body.parked_confirmed) {
    throw new ApiError(422, '駐車できたことを確認してから記録してください。');
  }
  if (!isValidClock(body.actual_start_time) || !isValidClock(body.actual_end_time)) {
    throw new ApiError(422, '時刻は HH:MM の形式で入力してください。');
  }
  const startClock = parseClock(body.actual_start_time);
  const endClock = parseClock(body.actual_end_time);
  if (startClock === endClock) {
    throw new ApiError(422, '休憩の終了時刻は開始時刻と別の時刻にしてください。');
  }

  const planDepartureAbs = parseLocalDateTime(plan.departure_at);
  const planArrivalAbs = parseLocalDateTime(plan.estimated_arrival_at);
  const startDate = body.service_date ?? plan.service_date;
  if (!isValidServiceDate(startDate)) {
    throw new ApiError(422, '運行日は YYYY-MM-DD 形式で入力してください。');
  }
  let startAbs = combineLocalDateTime(startDate, body.actual_start_time);
  if (!body.service_date && startAbs < planDepartureAbs) {
    // Omitted date: a clock time before departure belongs to the next day.
    startAbs += MINUTES_PER_DAY;
  }
  if (startAbs < planDepartureAbs) {
    throw new ApiError(422, '休憩開始は計画の出発時刻以降にしてください。');
  }
  if (startAbs > planArrivalAbs) {
    throw new ApiError(422, '休憩開始が計画の到着予定時刻を過ぎています。');
  }

  let endAbs = Math.floor(startAbs / MINUTES_PER_DAY) * MINUTES_PER_DAY + endClock;
  if (endAbs <= startAbs) endAbs += MINUTES_PER_DAY;
  const restMinutes = endAbs - startAbs;
  if (restMinutes > MAX_ACTUAL_REST_MINUTES) {
    throw new ApiError(
      422,
      `休憩時間が長すぎます。終了時刻は開始時刻と同じ日か翌日（最大${MAX_ACTUAL_REST_MINUTES / 60}時間）にしてください。`,
    );
  }

  const overlap = findOverlappingRest(identity, plan.id, startAbs, endAbs);
  if (overlap) {
    throw new ApiError(
      409,
      `既存の休憩記録（${formatRestInterval(overlap)}）と時間帯が重複しています。`,
    );
  }

  const record: RestRecord = {
    id: nextRestId++,
    plan_id: plan.id,
    service_date: epochDayToServiceDate(Math.floor(startAbs / MINUTES_PER_DAY)),
    actual_start_time: body.actual_start_time,
    actual_end_time: body.actual_end_time,
    actual_start_at: formatLocalDateTime(startAbs),
    actual_end_at: formatLocalDateTime(endAbs),
    rest_minutes: restMinutes,
    parking_feedback: body.parking_feedback,
    recorded_via: body.recorded_via ?? 'manual',
    created_at: new Date().toISOString(),
  };
  const updated: SavedPlan = { ...plan, rest_record: record };
  plans = plans.map((item, idx) => (idx === index ? updated : item));
  return clonePlan(updated);
}

/** Same ordering as the backend: service_date DESC, departure_at DESC, id DESC. */
function sortedDriverPlans(identity: DriverId): SavedPlan[] {
  return plans
    .filter((p) => p.driver_id === identity)
    .sort((a, b) => {
      if (a.service_date !== b.service_date) return a.service_date < b.service_date ? 1 : -1;
      if (a.departure_at !== b.departure_at) return a.departure_at < b.departure_at ? 1 : -1;
      return b.id - a.id;
    });
}

export function localHistory(identity: DriverId): HistoryResponse {
  const driver = OFFLINE_DRIVERS[identity];
  return {
    driver: { id: identity, name: driver.name, company_name: driver.companyName },
    plans: sortedDriverPlans(identity).map(clonePlan),
  };
}

export function localFleet(): FleetOverview {
  const drivers: FleetDriver[] = (Object.keys(OFFLINE_DRIVERS) as DriverId[]).map((id) => {
    const driverPlans = sortedDriverPlans(id);
    const latest = driverPlans[0] ?? null;
    const latestRecord =
      driverPlans
        .map((p) => p.rest_record)
        .filter((r): r is NonNullable<typeof r> => r !== null)
        .sort((a, b) => {
          if (a.actual_start_at !== b.actual_start_at) {
            return a.actual_start_at < b.actual_start_at ? 1 : -1;
          }
          return b.id - a.id;
        })[0] ?? null;
    return {
      id,
      name: OFFLINE_DRIVERS[id].name,
      vehicle: localVehicle(id),
      plan_count: driverPlans.length,
      rest_count: driverPlans.filter((p) => p.rest_record).length,
      latest_plan: latest
        ? {
            id: latest.id,
            service_date: latest.service_date,
            selected_stop: latest.selected_stop,
            stop_name: latest.stop_name,
            departure_time: latest.departure_time,
            departure_at: latest.departure_at,
            rest_start_time: latest.rest_start_time,
            rest_end_time: latest.rest_end_time,
            rest_start_at: latest.rest_start_at,
            rest_end_at: latest.rest_end_at,
            estimated_arrival_time: latest.estimated_arrival_time,
            estimated_arrival_at: latest.estimated_arrival_at,
            created_at: latest.created_at,
            has_rest: latest.rest_record !== null,
          }
        : null,
      latest_rest: latestRecord
        ? {
            service_date: latestRecord.service_date,
            actual_start_time: latestRecord.actual_start_time,
            actual_end_time: latestRecord.actual_end_time,
            actual_start_at: latestRecord.actual_start_at,
            actual_end_at: latestRecord.actual_end_at,
            rest_minutes: latestRecord.rest_minutes,
            parking_feedback: latestRecord.parking_feedback,
            recorded_via: latestRecord.recorded_via,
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
