import { sampleStops, tripScenario } from './tripScenario';
import { beginScenario, localRecordRest, resetOfflineStore } from './offline';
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



test('the demo responds to sleep and breakfast and never assumes an exception', () => {
  const normal = tripScenario(400, '07:00');
  assert.equal(normal.window, '10:00〜10:30');
  assert.equal(normal.rec.stop_name, '駿河湾沼津SA');
  assert.equal(normal.rec.rest_start_time, '09:50');
  assert.equal(normal.rec.rest_end_time, '10:50');
  assert.equal(normal.rec.compliance?.status, 'compliant');
  assert.equal(normal.options[0].reason, '休憩後に10分超過');
  assert.equal(normal.options[0].clock, '08:50');
  assert.equal(normal.options[0].after, 250);
  assert.equal(normal.options[2].after, 190);
  assert.equal(normal.options[2].limitLabel, '基準内');
  assert.equal(normal.options[3].reason, '満車');
  assert.equal(tripScenario(340, '07:00').chosen?.id, 'C');
  assert.equal(tripScenario(400, '06:30').chosen?.id, 'C');
  assert.equal(tripScenario(340, '06:30').rec.outcome, 'replan');
  assert.equal(tripScenario(400, '07:00', sampleStops.map(s => ({...s, spaces: 0}))).chosen, undefined);
  assert.equal(tripScenario(400, '07:00', sampleStops.map(s => ({...s, spaces: s.id === 'C' ? 99 : 1}))).chosen?.id, 'D');
  assert.equal(tripScenario(400, '07:00', sampleStops.map(s => ({...s, spaces: s.id === 'D' ? 0 : 1}))).chosen?.id, 'C');
});

test('replaying a different scenario does not collide with the previous synthetic break', () => {
  resetOfflineStore();
  for (const sleep of [400, 340]) {
    const plan = beginScenario('demo-01', tripScenario(sleep, '07:00').rec);
    const saved = localRecordRest('demo-01', {
      plan_id: plan.id, parked_confirmed: true, parking_feedback: 'available',
      actual_start_time: plan.rest_start_time, actual_end_time: plan.rest_end_time,
    });
    assert.equal(saved.rest_record?.rest_minutes, 60);
  }
  resetOfflineStore();
});
