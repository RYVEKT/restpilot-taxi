import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatClock, isValidClock, mockEta, parseClock, recommendPlan } from './planner';
import type { PlanRequest } from './types';

function baseRequest(overrides: Partial<PlanRequest> = {}): PlanRequest {
  return {
    departure_time: '08:00',
    rest_target_minutes: 60,
    advance_minutes: 0,
    traffic_delay_minutes: 0,
    parking: { A: 'available', B: 'available', C: 'available' },
    arrival_deadline: null,
    ...overrides,
  };
}

test('standard scenario selects B with rest timing and arrival', () => {
  const rec = recommendPlan(baseRequest());
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.selected_stop, 'B');
  assert.equal(rec.rest_start_time, '08:50');
  assert.equal(rec.rest_end_time, '09:50');
  assert.equal(rec.estimated_arrival_time, '11:20');
  assert.equal(rec.delivery_conflict, false);
  assert.ok(rec.reasons.length >= 2);
  assert.equal(rec.alternatives.find((a) => a.stop_id === 'B')?.status, 'selected');
  assert.equal(rec.alternatives.find((a) => a.stop_id === 'C')?.status, 'infeasible');
});

test('uncertain B falls back to A', () => {
  const rec = recommendPlan(baseRequest({ parking: { A: 'available', B: 'uncertain', C: 'available' } }));
  assert.equal(rec.outcome, 'ok');
  assert.equal(rec.selected_stop, 'A');
  assert.equal(rec.rest_start_time, '08:20');
  assert.equal(rec.estimated_arrival_time, '11:20');
});

test('full B and uncertain A has no candidate', () => {
  const rec = recommendPlan(baseRequest({ parking: { A: 'uncertain', B: 'full', C: 'uncertain' } }));
  assert.equal(rec.outcome, 'replan');
  assert.equal(rec.selected_stop, null);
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
  assert.ok(rec.reasons.some((r) => r.includes('納品期限')));
});

test('clock math wraps past midnight', () => {
  assert.equal(formatClock(parseClock('23:30') + 60), '00:30');
  const rec = recommendPlan(baseRequest({ departure_time: '23:30' }));
  assert.equal(rec.rest_start_time, '00:20');
  assert.equal(rec.rest_end_time, '01:20');
  assert.equal(isValidClock('24:00'), false);
  assert.equal(isValidClock('9:05'), true);
});

test('mock eta is clearly synthetic and respects scenario delay', () => {
  const eta = mockEta(11);
  assert.equal(eta.is_mock, true);
  assert.equal(eta.delay_minutes, 11);
  assert.equal(eta.traffic_minutes, 151);
  assert.equal(mockEta(999).delay_minutes, 60);
});
