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
  service_date: '2026-12-19',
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
  assert.equal(saved.service_date, '2026-12-19');
  assert.equal(saved.rest_start_at, '2026-12-19T08:50');
  assert.equal(saved.rest_end_at, '2026-12-19T09:50');
  assert.equal(saved.estimated_arrival_at, '2026-12-19T14:00');
  assert.equal(saved.compliance?.status, 'exception_required');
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
  assert.equal(recorded.rest_record?.service_date, '2026-12-19');
  assert.equal(recorded.rest_record?.actual_start_at, '2026-12-19T08:50');
  assert.equal(recorded.rest_record?.actual_end_at, '2026-12-19T09:50');

  const history = localHistory('demo-01');
  assert.equal(history.plans.length, 1);
  assert.equal(history.plans[0].rest_record?.actual_start_time, '08:50');
});

test('offline rest recording enforces parked confirmation, ownership, and overlaps', () => {
  resetOfflineStore();
  const plan1 = localSavePlan('demo-01', SAMPLE_REQ);
  const plan2 = localSavePlan('demo-01', { ...SAMPLE_REQ, departure_time: '08:30' });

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

test('offline night plans infer next-day rests and check overlap by absolute time', () => {
  resetOfflineStore();
  // Same HH:MM on different service dates does not overlap.
  const day1 = localSavePlan('demo-01', SAMPLE_REQ);
  const day2 = localSavePlan('demo-01', { ...SAMPLE_REQ, service_date: '2026-12-20' });
  localRecordRest('demo-01', {
    plan_id: day1.id,
    parked_confirmed: true,
    actual_start_time: '08:50',
    actual_end_time: '09:50',
    parking_feedback: 'available',
  });
  const day2Recorded = localRecordRest('demo-01', {
    plan_id: day2.id,
    parked_confirmed: true,
    actual_start_time: '08:50',
    actual_end_time: '09:50',
    parking_feedback: 'available',
  });
  assert.equal(day2Recorded.rest_record?.actual_start_at, '2026-12-20T08:50');

  // 23:30 departure: rest at B falls on the next calendar day.
  const night = localSavePlan('demo-01', {
    ...SAMPLE_REQ,
    service_date: '2026-12-21',
    departure_time: '23:30',
  });
  assert.equal(night.rest_start_at, '2026-12-22T00:20');
  assert.equal(night.rest_end_at, '2026-12-22T01:20');
  assert.equal(night.estimated_arrival_at, '2026-12-22T05:30');

  const nightRecorded = localRecordRest('demo-01', {
    plan_id: night.id,
    parked_confirmed: true,
    actual_start_time: '00:20',
    actual_end_time: '01:20',
    parking_feedback: 'available',
  });
  assert.equal(nightRecorded.rest_record?.service_date, '2026-12-22');
  assert.equal(nightRecorded.rest_record?.actual_start_at, '2026-12-22T00:20');
  assert.equal(nightRecorded.rest_record?.actual_end_at, '2026-12-22T01:20');
  assert.equal(nightRecorded.rest_record?.rest_minutes, 60);

  // Rest starting before midnight and ending after midnight.
  const across = localSavePlan('demo-01', {
    ...SAMPLE_REQ,
    service_date: '2026-12-22',
    departure_time: '23:00',
  });
  const acrossRecorded = localRecordRest('demo-01', {
    plan_id: across.id,
    parked_confirmed: true,
    actual_start_time: '23:50',
    actual_end_time: '00:50',
    parking_feedback: 'available',
  });
  assert.equal(acrossRecorded.rest_record?.service_date, '2026-12-22');
  assert.equal(acrossRecorded.rest_record?.actual_start_at, '2026-12-22T23:50');
  assert.equal(acrossRecorded.rest_record?.actual_end_at, '2026-12-23T00:50');
  assert.equal(acrossRecorded.rest_record?.rest_minutes, 60);

  // 12-23 00:10-01:00 overlaps 12-22 23:50-12-23 00:50.
  const nextDayOverlap = localSavePlan('demo-01', {
    ...SAMPLE_REQ,
    service_date: '2026-12-23',
    departure_time: '00:00',
  });
  assert.throws(
    () =>
      localRecordRest('demo-01', {
        plan_id: nextDayOverlap.id,
        parked_confirmed: true,
        actual_start_time: '00:10',
        actual_end_time: '01:00',
        parking_feedback: 'available',
      }),
    (err: unknown) =>
      err instanceof ApiError &&
      err.status === 409 &&
      err.message.includes('12/22 23:50〜12/23 00:50'),
  );

  // Touching at 00:50 is allowed.
  const nextDayTouch = localSavePlan('demo-01', {
    ...SAMPLE_REQ,
    service_date: '2026-12-23',
    departure_time: '00:00',
  });
  const touched = localRecordRest('demo-01', {
    plan_id: nextDayTouch.id,
    parked_confirmed: true,
    actual_start_time: '00:50',
    actual_end_time: '01:50',
    parking_feedback: 'available',
  });
  assert.equal(touched.rest_record?.actual_start_at, '2026-12-23T00:50');

  // History and fleet use service-date/absolute-time ordering like the backend.
  const history = localHistory('demo-01');
  assert.equal(history.plans[0].service_date, '2026-12-23');
  assert.equal(history.plans[history.plans.length - 1].service_date, '2026-12-19');
  const demo1 = localFleet().drivers.find((driver) => driver.id === 'demo-01');
  assert.equal(demo1?.latest_plan?.service_date, '2026-12-23');
  assert.equal(demo1?.latest_rest?.actual_start_at, '2026-12-23T00:50');
});

test('offline rest recording validates date, time order, and plan bounds', () => {
  resetOfflineStore();
  const plan = localSavePlan('demo-01', SAMPLE_REQ);
  const base = {
    plan_id: plan.id,
    parked_confirmed: true,
    parking_feedback: 'available' as const,
  };

  assert.throws(
    () =>
      localRecordRest('demo-01', {
        ...base,
        actual_start_time: '08:50',
        actual_end_time: '08:50',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 422,
  );
  assert.throws(
    () =>
      localRecordRest('demo-01', {
        ...base,
        service_date: '2026-12-19',
        actual_start_time: '07:30',
        actual_end_time: '08:30',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 422,
  );
  assert.throws(
    () =>
      localRecordRest('demo-01', {
        ...base,
        actual_start_time: '14:30',
        actual_end_time: '15:30',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 422,
  );
  assert.throws(
    () =>
      localRecordRest('demo-01', {
        ...base,
        actual_start_time: '08:00',
        actual_end_time: '21:00',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 422,
  );
  assert.throws(
    () =>
      localRecordRest('demo-01', {
        ...base,
        actual_start_time: '8:50',
        actual_end_time: '09:50',
      }),
    (err: unknown) => err instanceof ApiError && err.status === 422,
  );

  // Explicit date on the rest request is honoured for a post-midnight start.
  const night = localSavePlan('demo-01', {
    ...SAMPLE_REQ,
    service_date: '2026-12-24',
    departure_time: '23:30',
  });
  const recorded = localRecordRest('demo-01', {
    ...base,
    plan_id: night.id,
    service_date: '2026-12-25',
    actual_start_time: '00:20',
    actual_end_time: '01:20',
  });
  assert.equal(recorded.rest_record?.service_date, '2026-12-25');
  assert.equal(recorded.rest_record?.actual_start_at, '2026-12-25T00:20');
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
  const demo1 = updated.drivers.find((driver) => driver.id === 'demo-01');
  assert.equal(demo1?.latest_plan?.service_date, '2026-12-19');
  assert.equal(demo1?.latest_plan?.rest_start_at, '2026-12-19T08:50');
  assert.equal(demo1?.latest_plan?.estimated_arrival_at, '2026-12-19T14:00');
});
