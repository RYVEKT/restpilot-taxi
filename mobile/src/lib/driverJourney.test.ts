import assert from 'node:assert/strict';
import test from 'node:test';
import { journeyFrame } from './driverJourney';
import { requestFromAssignment } from './driverDemo';
import { recommendPlan } from './planner';

test('truck holds at the selected SA throughout rest then resumes to the destination', () => {
  const rec = recommendPlan(requestFromAssignment());
  assert.equal(journeyFrame(rec, 0).phase, 'ready');
  assert.equal(journeyFrame(rec, 49).phase, 'driving');
  for (const minute of [50, 75, 109.9]) {
    const frame = journeyFrame(rec, minute);
    assert.equal(frame.phase, 'resting');
    assert.equal(frame.x, 245);
    assert.equal(frame.y, 170);
  }
  assert.equal(journeyFrame(rec, 110).phase, 'resumed');
  assert.equal(journeyFrame(rec, 110).clock, '09:50');
  const end = journeyFrame(rec, 999);
  assert.equal(end.phase, 'arrived');
  assert.equal(end.clock, '14:00');
  assert.equal(end.progress, 1);
  assert.equal(end.x, 40);
  assert.equal(end.y, 188);
});

test('replanning to another stop and delay preserve the recommendation timeline', () => {
  const rec = recommendPlan({ ...requestFromAssignment(), traffic_delay_minutes: 11 });
  const frame = journeyFrame(rec, 20);
  assert.equal(rec.selected_stop, 'A');
  assert.equal(frame.phase, 'resting');
  assert.equal(frame.x, 285);
  assert.equal(frame.y, 113);
  assert.equal(journeyFrame(rec, 371).clock, rec.estimated_arrival_time);
  assert.equal(journeyFrame(rec, -10).clock, rec.departure_time);
});
