import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  evaluateContinuousDriving,
  formatAbsoluteShort,
  formatClock,
  formatClockRange,
  formatRestWindow,
  isValidClock,
  isValidServiceDate,
  mockEta,
  parseClock,
  recommendPlan,
} from './planner';
import type { PlanRequest } from './types';

function baseRequest(overrides: Partial<PlanRequest> = {}): PlanRequest {
  return {
    service_date: '2026-12-19',
    departure_time: '08:00',
    rest_target_minutes: 60,
    advance_minutes: 0,
    traffic_delay_minutes: 0,
    parking: { A: 'available', B: 'available', C: 'available' },
    arrival_deadline: null,
    ...overrides,
  };
}

test('standard scenario selects B with rest timing, absolute times, and compliance flag', () => {
  const rec = recommendPlan(baseRequest());
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.service_date, '2026-12-19');
  assert.equal(rec.selected_stop, 'B');
  assert.equal(rec.departure_at, '2026-12-19T08:00');
  assert.equal(rec.rest_start_time, '08:50');
  assert.equal(rec.rest_end_time, '09:50');
  assert.equal(rec.rest_start_at, '2026-12-19T08:50');
  assert.equal(rec.rest_end_at, '2026-12-19T09:50');
  assert.equal(rec.estimated_arrival_time, '14:00');
  assert.equal(rec.estimated_arrival_at, '2026-12-19T14:00');
  assert.equal(rec.delivery_conflict, false);
  assert.equal(rec.compliance?.status, 'exception_required');
  assert.equal(rec.compliance?.continuous_driving_minutes, 250);
  assert.equal(rec.compliance?.rest_meets_minimum, true);
  assert.match(rec.message, /4時間/);
  assert.ok(rec.reasons.length >= 2);
  assert.equal(rec.alternatives.find((a) => a.stop_id === 'B')?.status, 'selected');
  assert.equal(rec.alternatives.find((a) => a.stop_id === 'C')?.status, 'infeasible');
});

test('uncertain B falls back to A and flags continuous driving over 4h30', () => {
  const rec = recommendPlan(baseRequest({ parking: { A: 'available', B: 'uncertain', C: 'available' } }));
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.selected_stop, 'A');
  assert.equal(rec.rest_start_time, '08:20');
  assert.equal(rec.estimated_arrival_time, '14:00');
  assert.equal(rec.compliance?.status, 'violation');
  assert.equal(rec.compliance?.continuous_driving_minutes, 280);
});

test('full B and uncertain A has no candidate', () => {
  const rec = recommendPlan(baseRequest({ parking: { A: 'uncertain', B: 'full', C: 'uncertain' } }));
  assert.equal(rec.outcome, 'replan');
  assert.equal(rec.selected_stop, null);
  assert.equal(rec.rest_start_at, null);
  assert.equal(rec.compliance, null);
  assert.equal(rec.departure_at, '2026-12-19T08:00');
  assert.equal(rec.estimated_arrival_at, '2026-12-19T14:00');
});

test('advance 30 plus delay 11 with target 60 requires replan', () => {
  const rec = recommendPlan(baseRequest({ advance_minutes: 30, traffic_delay_minutes: 11 }));
  assert.equal(rec.outcome, 'replan');
  assert.equal(rec.selected_stop, null);
  assert.match(rec.reasons[0], /19分/);
  assert.equal(rec.rest_minutes, 60);
});

test('delivery conflict warns without changing stop or rest', () => {
  const rec = recommendPlan(baseRequest({ arrival_deadline: '11:00' }));
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.selected_stop, 'B');
  assert.equal(rec.rest_minutes, 60);
  assert.equal(rec.delivery_conflict, true);
  assert.equal(rec.arrival_deadline_at, '2026-12-19T11:00');
  assert.ok(rec.reasons.some((r) => r.includes('納品期限')));
});

test('C selected with 90 minute target is compliant (215 min after rest)', () => {
  const rec = recommendPlan(baseRequest({ rest_target_minutes: 90 }));
  assert.equal(rec.selected_stop, 'C');
  assert.equal(rec.compliance?.status, 'compliant');
  assert.equal(rec.compliance?.continuous_driving_minutes, 215);
  assert.doesNotMatch(rec.message, /4時間/);
});

test('short rest below 30 minutes is a violation even for a short leg', () => {
  const shortPlanner = recommendPlan(baseRequest({ rest_target_minutes: 20 }));
  assert.equal(shortPlanner.selected_stop, 'A');
  assert.equal(shortPlanner.compliance?.rest_minutes, 20);
  assert.equal(shortPlanner.compliance?.rest_meets_minimum, false);
  assert.equal(shortPlanner.compliance?.status, 'violation');

  const direct = evaluateContinuousDriving({
    first_leg_minutes: 20,
    second_leg_minutes: 20,
    rest_minutes: 20,
  });
  assert.equal(direct.status, 'violation');
  assert.equal(direct.rest_meets_minimum, false);
});

test('continuous driving rule boundaries match the 改善基準告示', () => {
  const at240 = evaluateContinuousDriving({
    first_leg_minutes: 240,
    second_leg_minutes: 100,
    rest_minutes: 30,
  });
  assert.equal(at240.status, 'compliant');

  const at241 = evaluateContinuousDriving({
    first_leg_minutes: 241,
    second_leg_minutes: 100,
    rest_minutes: 30,
  });
  assert.equal(at241.status, 'exception_required');
  assert.match(at241.note, /1回限り/);

  const at270 = evaluateContinuousDriving({
    first_leg_minutes: 270,
    second_leg_minutes: 100,
    rest_minutes: 30,
  });
  assert.equal(at270.status, 'exception_required');

  const at271 = evaluateContinuousDriving({
    first_leg_minutes: 271,
    second_leg_minutes: 100,
    rest_minutes: 30,
  });
  assert.equal(at271.status, 'violation');

  const rest29 = evaluateContinuousDriving({
    first_leg_minutes: 240,
    second_leg_minutes: 100,
    rest_minutes: 29,
  });
  assert.equal(rest29.status, 'violation');
  assert.equal(rest29.rest_meets_minimum, false);

  const rest30 = evaluateContinuousDriving({
    first_leg_minutes: 240,
    second_leg_minutes: 100,
    rest_minutes: 30,
  });
  assert.equal(rest30.status, 'compliant');
  assert.equal(rest30.rest_meets_minimum, true);
});

test('clock math wraps past midnight and rejects non-padded clock input', () => {
  assert.equal(formatClock(parseClock('23:30') + 60), '00:30');
  assert.equal(isValidClock('24:00'), false);
  assert.equal(isValidClock('09:05'), true);
  assert.equal(isValidClock('9:05'), false);
  assert.equal(isValidClock('09:5'), false);
  assert.throws(() => parseClock('9:05'));
  assert.throws(() => parseClock(' 09:05'));

  const rec = recommendPlan(baseRequest({ departure_time: '23:30' }));
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.departure_at, '2026-12-19T23:30');
  assert.equal(rec.rest_start_time, '00:20');
  assert.equal(rec.rest_end_time, '01:20');
  assert.equal(rec.rest_start_at, '2026-12-20T00:20');
  assert.equal(rec.rest_end_at, '2026-12-20T01:20');
  assert.equal(rec.estimated_arrival_time, '05:30');
  assert.equal(rec.estimated_arrival_at, '2026-12-20T05:30');
  assert.equal(rec.delivery_conflict, false);
});

test('night deadline resolves to the next occurrence at or after departure', () => {
  const conflict = recommendPlan(
    baseRequest({ departure_time: '23:30', arrival_deadline: '02:00' }),
  );
  assert.equal(conflict.arrival_deadline_at, '2026-12-20T02:00');
  assert.equal(conflict.delivery_conflict, true);

  const onTime = recommendPlan(
    baseRequest({ departure_time: '23:30', arrival_deadline: '05:30' }),
  );
  assert.equal(onTime.arrival_deadline_at, '2026-12-20T05:30');
  assert.equal(onTime.delivery_conflict, false);

  // 18:00 departure + 01:00 deadline is the next day; midnight arrival is on time.
  const evening = recommendPlan(
    baseRequest({ departure_time: '18:00', arrival_deadline: '01:00' }),
  );
  assert.equal(evening.estimated_arrival_at, '2026-12-20T00:00');
  assert.equal(evening.arrival_deadline_at, '2026-12-20T01:00');
  assert.equal(evening.delivery_conflict, false);
});

test('service date validation rejects impossible dates and supports year rollover', () => {
  assert.equal(isValidServiceDate('2026-12-19'), true);
  assert.equal(isValidServiceDate('2026-02-30'), false);
  assert.equal(isValidServiceDate('2026/12/19'), false);

  const rollover = recommendPlan(
    baseRequest({ service_date: '2026-12-31', departure_time: '23:30' }),
  );
  assert.equal(rollover.rest_start_at, '2027-01-01T00:20');
  assert.equal(rollover.estimated_arrival_at, '2027-01-01T05:30');
});

test('display helpers show the date only when the clock crosses the service date', () => {
  const rec = recommendPlan(baseRequest({ departure_time: '23:30' }));
  assert.equal(formatAbsoluteShort(rec.service_date, rec.departure_at), '23:30');
  assert.equal(formatAbsoluteShort(rec.service_date, rec.rest_start_at!), '12/20 00:20');
  assert.equal(formatClockRange(rec.service_date, rec.rest_start_at!, rec.rest_end_at!), '12/20 00:20〜01:20');

  const acrossMidnight = recommendPlan(
    baseRequest({ departure_time: '23:00', rest_target_minutes: 60 }),
  );
  assert.equal(acrossMidnight.rest_start_at, '2026-12-19T23:50');
  assert.equal(acrossMidnight.rest_end_at, '2026-12-20T00:50');
  assert.equal(
    formatClockRange(acrossMidnight.service_date, acrossMidnight.rest_start_at!, acrossMidnight.rest_end_at!),
    '23:50〜12/20 00:50',
  );
  assert.equal(
    formatRestWindow(
      acrossMidnight.service_date,
      acrossMidnight.rest_start_at,
      acrossMidnight.rest_end_at,
      acrossMidnight.rest_start_time,
      acrossMidnight.rest_end_time,
    ),
    '23:50〜12/20 00:50',
  );
  assert.equal(formatRestWindow('2026-12-19', null, null, null, null), '未定');
});

test('mock eta is clearly synthetic and respects scenario delay', () => {
  const eta = mockEta(11);
  assert.equal(eta.is_mock, true);
  assert.equal(eta.delay_minutes, 11);
  assert.equal(eta.traffic_minutes, 311);
  assert.equal(mockEta(999).delay_minutes, 60);
});
