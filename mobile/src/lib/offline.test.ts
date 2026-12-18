import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from './errors';
import {
  localFleet,
  localHistory,
  localRecordRest,
  localSavePlan,
  resetOfflineStore,
} from './offline';
import type { PlanRequest } from './types';

const SAMPLE_REQ: PlanRequest = {
  departure_time: '08:00',
  rest_target_minutes: 60,
  advance_minutes: 0,
  traffic_delay_minutes: 0,
  parking: { A: 'available', B: 'available', C: 'available' },
  arrival_deadline: null,
};

test('offline store saves plan and records rest immutably', () => {
  resetOfflineStore();
  const saved = localSavePlan('demo-01', SAMPLE_REQ);
  assert.equal(saved.selected_stop, 'B');
  assert.equal(saved.rest_record, null);

  const recorded = localRecordRest('demo-01', {
    plan_id: saved.id,
    parked_confirmed: true,
    actual_start_time: '08:50',
    actual_end_time: '09:50',
    parking_feedback: 'available',
    recorded_via: 'vehicle_sensor',
  });

  // Previous snapshot remains unmutated and updated object carries rest_record.
  assert.notEqual(recorded, saved);
  assert.equal(saved.rest_record, null);
  assert.equal(recorded.rest_record?.rest_minutes, 60);
  assert.equal(recorded.rest_record?.recorded_via, 'vehicle_sensor');

  const history = localHistory('demo-01');
  assert.equal(history.plans.length, 1);
  assert.equal(history.plans[0].rest_record?.actual_start_time, '08:50');
});

test('offline rest recording enforces parked confirmation, ownership, and overlaps', () => {
  resetOfflineStore();
  const plan1 = localSavePlan('demo-01', SAMPLE_REQ);
  const plan2 = localSavePlan('demo-01', { ...SAMPLE_REQ, departure_time: '10:00' });

  assert.throws(
    () =>
      localRecordRest('demo-01', {
        plan_id: plan1.id,
        parked_confirmed: false,
        actual_start_time: '08:50',
        actual_end_time: '09:50',
        parking_feedback: 'available',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 422,
  );

  assert.throws(
    () =>
      localRecordRest('demo-02', {
        plan_id: plan1.id,
        parked_confirmed: true,
        actual_start_time: '08:50',
        actual_end_time: '09:50',
        parking_feedback: 'available',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 403,
  );

  localRecordRest('demo-01', {
    plan_id: plan1.id,
    parked_confirmed: true,
    actual_start_time: '08:50',
    actual_end_time: '09:50',
    parking_feedback: 'available',
  });

  // Overlapping interval rejected with 409.
  assert.throws(
    () =>
      localRecordRest('demo-01', {
        plan_id: plan2.id,
        parked_confirmed: true,
        actual_start_time: '09:30',
        actual_end_time: '10:30',
        parking_feedback: 'available',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 409,
  );

  // Touching endpoint [09:50, 10:50) is permitted.
  const recorded2 = localRecordRest('demo-01', {
    plan_id: plan2.id,
    parked_confirmed: true,
    actual_start_time: '09:50',
    actual_end_time: '10:50',
    parking_feedback: 'full',
  });
  assert.equal(recorded2.rest_record?.rest_minutes, 60);
});

test('offline fleet overview aggregates seeded and new records accurately', () => {
  resetOfflineStore();
  const initial = localFleet();
  assert.equal(initial.totals.drivers, 2);
  assert.equal(initial.totals.plans, 1);
  assert.equal(initial.totals.rests, 1);

  localSavePlan('demo-01', SAMPLE_REQ);
  const updated = localFleet();
  assert.equal(updated.totals.plans, 2);
  assert.equal(updated.totals.rests, 1);
});
