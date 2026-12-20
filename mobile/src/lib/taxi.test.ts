import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initial as s, plan, update as u, clock, end } from './taxi';
test('area, sleep, and time change estimated overlap', () => {
  assert.equal(plan(s).overlap, 35);
  assert.equal(plan({ ...s, night: 2 }).overlap, 10);
  assert.equal(plan({ ...s, area: 1 }).overlap, 55);
  assert.equal(plan(u(s, 'advance')).overlap, 70);
  assert.equal(plan({ ...s, now: 1390 }).overlap, 100);
});
test('waiting is work, trip blocks break until dropoff', () => {
  const q = u(u(s, '客待ち'), 'advance');
  assert.equal(q.waiting, 15);
  assert.equal(q.last, s.last);
  assert.equal(u(q, 'rest'), q);
  const ride = u(q, '実車');
  assert.equal(u(ride, 'nap'), ride);
  assert.equal(u(ride, '空車').trips, 8);
});
test('no automatic restart or dismissing sleepiness', () => {
  const alert = u(u(s, '実車'), 'sleepy');
  for (const a of ['sleepy', 'advance', 'rest', '空車', 'resume'] as const)
    assert.equal(u(alert, a), alert);
  const check = u(u(u(alert, 'park'), 'nap'), 'wake');
  assert.equal(check.phase, '再開前確認');
  assert.equal(u(check, 'resume'), check);
  const consult = u(check, 'more');
  assert.equal(u(consult, 'clear'), consult);
  const done = u(u(u(u(consult, 'rest'), 'wake'), 'clear'), 'resume');
  assert.equal(done.phase, '確認完了');
  assert.equal(done.minutes, 35);
  assert.equal(done.last, done.now);
});
test('midnight and end', () => {
  assert.equal(clock(1450), '00:10');
  assert.equal(u({ ...s, now: end - 15 }, 'advance').phase, '帰庫時刻');
});
