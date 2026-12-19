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
  RestRecord,
  SavedPlan,
  VehicleInfo,
  VehicleSummary,
} from './types';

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
  return {
    id: planId,
    driver_id: 'demo-02',
    departure_time: '07:00',
    selected_stop: 'A',
    stop_name: '港北PA（下り・デモ）',
    stop_minutes_from_start: 20,
    rest_minutes: 60,
    rest_start_time: '07:20',
    rest_end_time: '08:20',
    estimated_arrival_time: '13:00',
    delay_minutes: 0,
    delivery_conflict: false,
    reasons: [
      'A地点は出発から20分地点で、目標60分の休憩を取れます。',
      '駐車場の空きが確認できている地点のうち、最も遅い地点を選びました。',
    ],
    created_at: created,
    vehicle: vehicleSummary(OFFLINE_VEHICLES['demo-02']),
    rest_record: {
      id: nextRestId++,
      plan_id: planId,
      actual_start_time: '07:25',
      actual_end_time: '08:25',
      rest_minutes: 60,
      parking_feedback: 'available',
      recorded_via: 'vehicle_sensor',
      created_at: created,
    },
  };
}

export function resetOfflineStore(): void {
  nextPlanId = 1;
  nextRestId = 1;
  plans = [createSeedPlan()];
}

resetOfflineStore();

function findOverlappingRest(
  identity: DriverId,
  excludePlanId: number,
  startMin: number,
  endMin: number,
): RestRecord | null {
  for (const other of plans) {
    if (other.driver_id !== identity || !other.rest_record || other.id === excludePlanId) {
      continue;
    }
    const otherStart = parseClock(other.rest_record.actual_start_time);
    const otherEnd = parseClock(other.rest_record.actual_end_time);
    if (startMin < otherEnd && otherStart < endMin) {
      return other.rest_record;
    }
  }
  return null;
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

  const start = parseClock(body.actual_start_time);
  const end = parseClock(body.actual_end_time);
  if (end <= start) throw new ApiError(422, '終了時刻は開始時刻より後にしてください。');

  const overlap = findOverlappingRest(identity, plan.id, start, end);
  if (overlap) {
    throw new ApiError(
      409,
      `既存の休憩記録（${overlap.actual_start_time}〜${overlap.actual_end_time}）と時間帯が重複しています。`,
    );
  }

  const record: RestRecord = {
    id: nextRestId++,
    plan_id: plan.id,
    actual_start_time: body.actual_start_time,
    actual_end_time: body.actual_end_time,
    rest_minutes: end - start,
    parking_feedback: body.parking_feedback,
    recorded_via: body.recorded_via ?? 'manual',
    created_at: new Date().toISOString(),
  };
  const updated: SavedPlan = { ...plan, rest_record: record };
  plans = plans.map((item, idx) => (idx === index ? updated : item));
  return clonePlan(updated);
}

export function localHistory(identity: DriverId): HistoryResponse {
  const driver = OFFLINE_DRIVERS[identity];
  return {
    driver: { id: identity, name: driver.name, company_name: driver.companyName },
    plans: plans.filter((p) => p.driver_id === identity).map(clonePlan),
  };
}

export function localFleet(): FleetOverview {
  const drivers: FleetDriver[] = (Object.keys(OFFLINE_DRIVERS) as DriverId[]).map((id) => {
    const driverPlans = plans.filter((p) => p.driver_id === id);
    const latest = driverPlans[0] ?? null;
    const latestRecord =
      driverPlans
        .map((p) => p.rest_record)
        .filter((r): r is NonNullable<typeof r> => r !== null)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0] ?? null;
    return {
      id,
      name: OFFLINE_DRIVERS[id].name,
      vehicle: localVehicle(id),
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
