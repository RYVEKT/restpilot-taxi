import { FREE_FLOW_MINUTES, localTodayServiceDate, recommendPlan } from './planner';
import type { ParkingStatus, PlanRequest, Recommendation, SavedPlan } from './types';

/** Single-device driver demo. All dispatch and health values here are synthetic. */
export const DEMO_DRIVER_ID = 'demo-01' as const;

export const DEMO_HEALTH_DEVICE = {
  name: 'b.ring G2（モック）',
  sleepMinutes: 6 * 60 + 40,
  bedtime: '23:10',
  wakeTime: '05:50',
  privacyNote: '睡眠・体調データはこの端末内だけで扱い、配車システムには送信しません。',
} as const;

export const DEMO_ASSIGNMENT = {
  dispatchNumber: 'RP-204',
  origin: '東京営業所（デモ）',
  destination: '岐阜羽島IC（デモ）',
  departureTime: '08:00',
  deliveryDeadline: '15:00',
  legalRestMinutes: 60,
  vehicleType: '大型ウイングトラック',
  plateNumber: '品川 100 あ 12-34',
  chassisNumber: 'RP2-DEMO-0001',
  routeNote: `東京 → 岐阜羽島IC（合成区間・休憩なし ${FREE_FLOW_MINUTES}分）`,
  sourceLabel: '配車システム（モック）から自動取得',
} as const;

export const DRIVER_DEPARTURE_OPTIONS = ['07:00', '08:00', '09:00', '10:00', '11:00'];
export const DRIVER_REST_TARGET_OPTIONS = [60, 75, 90];
export const DRIVER_DELAY_OPTIONS = [0, 11, 20];
export const DRIVER_DEADLINE_OPTIONS: (string | null)[] = [null, '13:00', '14:00', '15:00'];

export const PARKING_STATUS_OPTIONS: { value: ParkingStatus; label: string }[] = [
  { value: 'available', label: '空きあり' },
  { value: 'uncertain', label: '空き不明' },
  { value: 'full', label: '満車' },
];

export function parkingStatusLabel(status: ParkingStatus): string {
  if (status === 'available') return '空きあり';
  if (status === 'uncertain') return '空き不明';
  return '満車';
}

/** Default conditions come from the mock dispatch assignment, not manual input. */
export function requestFromAssignment(
  assignment: Pick<
    typeof DEMO_ASSIGNMENT,
    'departureTime' | 'deliveryDeadline' | 'legalRestMinutes'
  > = DEMO_ASSIGNMENT,
): PlanRequest {
  return {
    service_date: localTodayServiceDate(),
    departure_time: assignment.departureTime,
    rest_target_minutes: assignment.legalRestMinutes,
    advance_minutes: 0,
    traffic_delay_minutes: 0,
    parking: { A: 'available', B: 'available', C: 'uncertain' },
    arrival_deadline: assignment.deliveryDeadline,
  };
}

export function autoRecommendation(request: PlanRequest = requestFromAssignment()): Recommendation {
  return recommendPlan(request);
}

export function thresholdMinutes(request: PlanRequest): number {
  return request.rest_target_minutes - request.advance_minutes - request.traffic_delay_minutes;
}

export function requestsEqual(a: PlanRequest, b: PlanRequest): boolean {
  return (
    (a.service_date ?? localTodayServiceDate()) === (b.service_date ?? localTodayServiceDate()) &&
    a.departure_time === b.departure_time &&
    a.rest_target_minutes === b.rest_target_minutes &&
    a.advance_minutes === b.advance_minutes &&
    a.traffic_delay_minutes === b.traffic_delay_minutes &&
    a.arrival_deadline === b.arrival_deadline &&
    a.parking.A === b.parking.A &&
    a.parking.B === b.parking.B &&
    a.parking.C === b.parking.C
  );
}

export function planMatchesRecommendation(
  plan: SavedPlan | null | undefined,
  recommendation: Recommendation,
): boolean {
  if (!plan || recommendation.outcome !== 'ok') return false;
  return (
    plan.service_date === recommendation.service_date &&
    plan.selected_stop === recommendation.selected_stop &&
    plan.rest_start_time === recommendation.rest_start_time &&
    plan.rest_end_time === recommendation.rest_end_time &&
    plan.rest_minutes === recommendation.rest_minutes
  );
}
