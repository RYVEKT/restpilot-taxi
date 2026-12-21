import assert from 'node:assert/strict';
import test from 'node:test';
import { LOOP, NIGHT, clockAt } from './juken';

test('juken footer scene matches RYVEKT navy and 64s loop contract', () => {
  assert.equal(LOOP, 64);
  assert.equal(NIGHT, '#0a1230');
});

test('clockAt progresses monotonically across the exam day and wraps cleanly', () => {
  assert.equal(clockAt(0), '00:30');
  assert.equal(clockAt(12), '05:30');
  assert.equal(clockAt(24), '08:30');
  assert.equal(clockAt(36), '12:30');
  assert.equal(clockAt(46), '16:30');
  assert.equal(clockAt(53), '19:00');
  assert.equal(clockAt(64), clockAt(0));
  assert.equal(clockAt(-64), clockAt(0));

  for (let t = 0; t < LOOP; t += 1.5) {
    assert.match(clockAt(t), /^\d{2}:\d{2}$/);
  }
});
