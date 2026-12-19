import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEMO_ASSIGNMENT,
  DEMO_HEALTH_DEVICE,
  autoRecommendation,
  parkingStatusLabel,
  planMatchesRecommendation,
  requestFromAssignment,
  requestsEqual,
  thresholdMinutes,
} from './driverDemo';
import { localTodayServiceDate } from './planner';
import type { PlanRequest, SavedPlan } from './types';

function baseRequest(overrides: Partial<PlanRequest> = {}): PlanRequest {
  return { ...requestFromAssignment(), ...overrides };
}

test('mock assignment yields an automatic 08:00 departure with fixed 60 minute demo rest', () => {
  assert.equal(DEMO_ASSIGNMENT.dispatchNumber, 'RP-204');
  assert.equal(DEMO_ASSIGNMENT.departureTime, '08:00');
  assert.equal(DEMO_ASSIGNMENT.deliveryDeadline, '15:00');
  assert.equal(DEMO_ASSIGNMENT.legalRestMinutes, 60);
  assert.equal(DEMO_HEALTH_DEVICE.sleepMinutes, 400);
  assert.equal(DEMO_HEALTH_DEVICE.privacyNote.includes('端末内'), true);

  const request = requestFromAssignment();
  assert.deepEqual(request, {
    service_date: localTodayServiceDate(),
    departure_time: '08:00',
    rest_target_minutes: 60,
    advance_minutes: 0,
    traffic_delay_minutes: 0,
    parking: { A: 'available', B: 'available', C: 'uncertain' },
    arrival_deadline: '15:00',
  });
  assert.equal(thresholdMinutes(request), 60);
});

test('automatic optimization selects B 08:50-09:50 and arrives at 14:00 before the deadline', () => {
  const rec = autoRecommendation();
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.selected_stop, 'B');
  assert.equal(rec.stop_name, '海老名SA（下り・デモ）');
  assert.equal(rec.rest_start_time, '08:50');
  assert.equal(rec.rest_end_time, '09:50');
  assert.equal(rec.rest_minutes, 60);
  assert.equal(rec.estimated_arrival_time, '14:00');
  assert.equal(rec.delivery_conflict, false);
  assert.equal(rec.compliance?.status, 'exception_required');
  assert.equal(rec.compliance?.continuous_driving_minutes, 250);
});

test('11 minute delay moves the automatically optimized rest stop to A', () => {
  const rec = autoRecommendation(baseRequest({ traffic_delay_minutes: 11 }));
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.selected_stop, 'A');
  assert.equal(rec.rest_start_time, '08:20');
  assert.equal(rec.rest_end_time, '09:20');
  assert.equal(rec.estimated_arrival_time, '14:11');
  assert.equal(rec.delay_minutes, 11);
});

test('no confirmed parking produces replan instead of an unsafe rest stop', () => {
  const rec = autoRecommendation(
    baseRequest({
      parking: { A: 'full', B: 'full', C: 'uncertain' },
    }),
  );
  assert.equal(rec.outcome, 'replan');
  assert.equal(rec.selected_stop, null);
  assert.equal(rec.rest_start_time, null);
  assert.equal(rec.rest_end_time, null);
});

test('request comparison and saved-plan matching detect changes', () => {
  const request = requestFromAssignment();
  assert.equal(requestsEqual(request, requestFromAssignment()), true);
  assert.equal(
    requestsEqual(request, baseRequest({ parking: { ...request.parking, C: 'available' } })),
    false,
  );
  assert.equal(requestsEqual(request, baseRequest({ traffic_delay_minutes: 11 })), false);
  assert.equal(
    requestsEqual(
      baseRequest({ service_date: '2026-12-19' }),
      baseRequest({ service_date: '2026-12-20' }),
    ),
    false,
  );

  const rec = autoRecommendation();
  const plan = {
    id: 1,
    driver_id: 'demo-01',
    service_date: rec.service_date,
    departure_time: '08:00',
    departure_at: rec.departure_at,
    selected_stop: 'B',
    stop_name: '海老名SA（下り・デモ）',
    stop_minutes_from_start: 50,
    rest_minutes: 60,
    rest_start_time: '08:50',
    rest_end_time: '09:50',
    rest_start_at: rec.rest_start_at!,
    rest_end_at: rec.rest_end_at!,
    estimated_arrival_time: '14:00',
    estimated_arrival_at: rec.estimated_arrival_at,
    arrival_deadline_at: rec.arrival_deadline_at,
    delay_minutes: 0,
    delivery_conflict: false,
    compliance: rec.compliance,
    reasons: [],
    created_at: new Date().toISOString(),
    vehicle: null,
    rest_record: null,
  } satisfies SavedPlan;
  assert.equal(planMatchesRecommendation(plan, rec), true);
  assert.equal(planMatchesRecommendation({ ...plan, selected_stop: 'A' }, rec), false);
  assert.equal(planMatchesRecommendation({ ...plan, service_date: '2026-12-18' }, rec), false);
  assert.equal(planMatchesRecommendation(null, rec), false);
  assert.equal(parkingStatusLabel('uncertain'), '空き不明');
});
