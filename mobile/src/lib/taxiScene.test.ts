import assert from 'node:assert/strict';
import test from 'node:test';
import { LOOP, NIGHT, clockAt } from './taxiScene';

test('taxi footer scene matches RYVEKT navy and 64s loop contract', () => {
  assert.equal(LOOP, 64);
  assert.equal(NIGHT, '#0a1230');
});

test('clockAt progresses across the overnight taxi shift and wraps cleanly', () => {
  assert.equal(clockAt(0), '07:30');
  assert.equal(clockAt(12), '11:00');
  assert.equal(clockAt(22), '15:30');
  assert.equal(clockAt(31), '18:00');
  assert.equal(clockAt(38), '21:30');
  assert.equal(clockAt(43), '22:30');
  assert.equal(clockAt(51), '23:30');
  assert.equal(clockAt(59), '01:00');
  assert.equal(clockAt(64), clockAt(0));
  assert.equal(clockAt(-64), clockAt(0));

  for (let t = 0; t < LOOP; t += 1.5) {
    assert.match(clockAt(t), /^\d{2}:\d{2}$/);
  }
});
