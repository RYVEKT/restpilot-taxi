import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_SIM_CONDITIONS,
  SIM_EVENTS,
  SIM_PHASES,
  SIM_TOTAL_MINUTES,
  cargoTempAt,
  cargoTempStatusAt,
  co2At,
  co2StatusAt,
  getSimulationSnapshot,
  optimizeSimulationRoute,
  phaseAt,
  phaseIndexAt,
  routeFractionAt,
  routePointAt,
  routePointsUpTo,
  simProgressFromMinute,
  travelMinuteAt,
} from './simulation';

test('simulation timeline maps 07:00 departure to 13:00 arrival with rest hold', () => {
  const start = getSimulationSnapshot(0);
  assert.equal(start.clock, '07:00');
  assert.equal(start.phase, 'driving_to_rest');
  assert.equal(start.routeFraction, 0);
  assert.equal(start.ignitionOn, true);
  assert.equal(start.parkingBrake, false);

  const atStop = getSimulationSnapshot(simProgressFromMinute(20));
  assert.equal(atStop.clock, '07:20');
  assert.equal(atStop.phase, 'resting');
  assert.equal(atStop.parkingBrake, true);
  assert.equal(atStop.ignitionOn, false);
  assert.equal(atStop.speedKmh, 0);
  assert.ok(Math.abs(atStop.routeFraction - 20 / 300) < 1e-9);

  const duringRest = getSimulationSnapshot(simProgressFromMinute(45));
  assert.equal(duringRest.phase, 'resting');
  assert.equal(duringRest.routeFraction, atStop.routeFraction);
  assert.equal(travelMinuteAt(45), 20);

  const arrival = getSimulationSnapshot(1);
  assert.equal(arrival.clock, '13:00');
  assert.equal(arrival.phase, 'arrived');
  assert.equal(arrival.routeFraction, 1);
  assert.equal(arrival.speedKmh, 0);
  assert.equal(arrival.parkingBrake, true);
});

test('route progress resumes after rest and pauses only while parked', () => {
  assert.equal(routeFractionAt(0), 0);
  assert.equal(routeFractionAt(20), 20 / 300);
  assert.equal(routeFractionAt(80), 20 / 300);
  assert.equal(routeFractionAt(85), 25 / 300);
  assert.equal(routeFractionAt(140), 80 / 300);
  assert.equal(routeFractionAt(SIM_TOTAL_MINUTES), 1);
});

test('cargo temperature has optimal and cooling states', () => {
  assert.equal(cargoTempStatusAt(10), 'optimal');
  assert.equal(cargoTempStatusAt(330), 'high');
  assert.equal(cargoTempStatusAt(350), 'optimal');
  assert.ok(cargoTempAt(330) > 6);
  assert.ok(cargoTempAt(350) <= 6);
  const high = getSimulationSnapshot(simProgressFromMinute(330));
  assert.equal(high.cargoTempStatus, 'high');
  assert.equal(high.reeferLevel, '強');
});

test('CO2 rises, triggers ventilation warning, drops with window open, and stays below threshold', () => {
  assert.equal(co2StatusAt(10), 'fresh');
  assert.equal(co2StatusAt(18), 'high');
  assert.equal(co2StatusAt(25), 'ventilating');
  assert.equal(co2StatusAt(40), 'ventilating');
  assert.equal(co2StatusAt(200), 'fresh');
  assert.ok(co2At(18) >= 1000);
  assert.ok(co2At(40) < 1000);

  const alert = getSimulationSnapshot(simProgressFromMinute(18));
  assert.equal(alert.co2Status, 'high');
  assert.equal(alert.windowOpen, false);

  const ventilating = getSimulationSnapshot(simProgressFromMinute(25));
  assert.equal(ventilating.co2Status, 'ventilating');
  assert.equal(ventilating.windowOpen, true);
});

test('phases and events stay ordered across the full run', () => {
  assert.equal(phaseAt(-1), 'driving_to_rest');
  assert.equal(phaseAt(20), 'resting');
  assert.equal(phaseAt(80), 'driving_to_destination');
  assert.equal(phaseAt(360), 'arrived');
  assert.equal(phaseIndexAt(0), 0);
  assert.equal(phaseIndexAt(20), 1);
  assert.equal(phaseIndexAt(80), 2);
  assert.equal(phaseIndexAt(325), 3);
  assert.equal(SIM_PHASES.length, 4);
  assert.equal(SIM_EVENTS[0].atMinute, 0);
  assert.equal(SIM_EVENTS[SIM_EVENTS.length - 1].atMinute, SIM_TOTAL_MINUTES);
  for (let i = 1; i < SIM_EVENTS.length; i += 1) {
    assert.ok(SIM_EVENTS[i].atMinute >= SIM_EVENTS[i - 1].atMinute);
  }
});

test('route geometry returns interpolated points and partial path', () => {
  const mid = routePointAt(0.5);
  assert.ok(mid.x > 400 && mid.x < 500);
  assert.ok(Number.isFinite(mid.angleDeg));
  const path = routePointsUpTo(0.5);
  assert.ok(path.length >= 2);
  assert.equal(path[0].x, 92);
  assert.ok(path[path.length - 1].x > 400);
  const startPath = routePointsUpTo(0);
  assert.equal(startPath.length, 1);
  const endPath = routePointsUpTo(1);
  assert.equal(endPath[endPath.length - 1].x, 706);
});

test('default conditions optimize to A and keep the base timeline', () => {
  const result = optimizeSimulationRoute(DEFAULT_SIM_CONDITIONS);
  assert.equal(result.thresholdMinutes, 60);
  assert.equal(result.recommendation.outcome, 'ok');
  assert.equal(result.recommendation.selected_stop, 'A');
  assert.ok(result.timeline);
  assert.equal(result.timeline.restStop, 'A');
  assert.equal(result.timeline.restStartClock, '07:20');
  assert.equal(result.timeline.restEndClock, '08:20');
  assert.equal(result.timeline.arrivalClock, '13:00');
  assert.equal(result.timeline.totalMinutes, 360);
  assert.equal(result.timeline.events.length, 12);
});

test('available B moves the rest stop and pauses route progress at B', () => {
  const result = optimizeSimulationRoute({
    trafficDelayMinutes: 0,
    restTargetMinutes: 60,
    parking: { A: 'available', B: 'available', C: 'full' },
  });
  assert.equal(result.thresholdMinutes, 60);
  assert.equal(result.recommendation.outcome, 'ok');
  assert.equal(result.recommendation.selected_stop, 'B');
  assert.ok(result.timeline);
  const timeline = result.timeline;
  assert.equal(timeline.restStop, 'B');
  assert.equal(timeline.restStartMinute, 50);
  assert.equal(timeline.restEndMinute, 110);
  assert.equal(timeline.restStartClock, '07:50');
  assert.equal(timeline.restEndClock, '08:50');
  assert.equal(timeline.arrivalClock, '13:00');
  assert.equal(timeline.phases[0].caption, '東京 → B地点');
  assert.equal(timeline.phases[1].label, 'B地点で休憩');
  assert.equal(timeline.phases[2].caption, 'C地点を通過');
  assert.equal(timeline.phases[2].startMinute, 110);

  const resting = getSimulationSnapshot(simProgressFromMinute(65, timeline), timeline);
  assert.equal(resting.clock, '08:05');
  assert.equal(resting.phase, 'resting');
  assert.ok(Math.abs(resting.routeFraction - 50 / 300) < 1e-9);
  assert.equal(resting.locationLabel, 'B地点（休憩中）');
  assert.equal(resting.parkingBrake, true);

  const arrived = getSimulationSnapshot(1, timeline);
  assert.equal(arrived.clock, '13:00');
  assert.equal(arrived.phase, 'arrived');
  assert.equal(arrived.routeFraction, 1);
});

test('traffic delay tightens the threshold and changes the optimum from B to A', () => {
  const result = optimizeSimulationRoute({
    trafficDelayMinutes: 11,
    restTargetMinutes: 60,
    parking: { A: 'available', B: 'available', C: 'available' },
  });
  assert.equal(result.thresholdMinutes, 49);
  assert.equal(result.recommendation.outcome, 'ok');
  assert.equal(result.recommendation.selected_stop, 'A');
  assert.equal(
    result.recommendation.alternatives.find((alt) => alt.stop_id === 'B')?.status,
    'infeasible',
  );
  assert.ok(result.timeline);
  assert.equal(result.timeline.restStop, 'A');
  assert.equal(result.timeline.restStartClock, '07:20');
  assert.equal(result.timeline.restEndClock, '08:20');
  assert.equal(result.timeline.arrivalClock, '13:11');
  assert.equal(result.timeline.totalMinutes, 371);

  const arrived = getSimulationSnapshot(1, result.timeline);
  assert.equal(arrived.clock, '13:11');
  assert.equal(arrived.phase, 'arrived');
  assert.equal(arrived.cargoTempStatus, 'optimal');
  assert.equal(arrived.co2Status, 'fresh');
});

test('no feasible parking or too little time returns replan without a timeline', () => {
  const noParking = optimizeSimulationRoute({
    trafficDelayMinutes: 0,
    restTargetMinutes: 60,
    parking: { A: 'uncertain', B: 'full', C: 'full' },
  });
  assert.equal(noParking.recommendation.outcome, 'replan');
  assert.equal(noParking.timeline, null);

  const tooLate = optimizeSimulationRoute({
    trafficDelayMinutes: 20,
    restTargetMinutes: 60,
    parking: { A: 'full', B: 'available', C: 'available' },
  });
  assert.equal(tooLate.thresholdMinutes, 40);
  assert.equal(tooLate.recommendation.outcome, 'replan');
  assert.equal(tooLate.timeline, null);
});

test('90 minute target makes C selectable when its parking is available', () => {
  const result = optimizeSimulationRoute({
    trafficDelayMinutes: 0,
    restTargetMinutes: 90,
    parking: { A: 'available', B: 'available', C: 'available' },
  });
  assert.equal(result.thresholdMinutes, 90);
  assert.equal(result.recommendation.outcome, 'ok');
  assert.equal(result.recommendation.selected_stop, 'C');
  assert.equal(result.recommendation.rest_minutes, 90);
  assert.ok(result.timeline);
  const timeline = result.timeline;
  assert.equal(timeline.restStop, 'C');
  assert.equal(timeline.restStartMinute, 85);
  assert.equal(timeline.restEndMinute, 175);
  assert.equal(timeline.restStartClock, '08:25');
  assert.equal(timeline.restEndClock, '09:55');
  assert.equal(timeline.arrivalClock, '13:30');
  assert.equal(timeline.totalMinutes, 390);
  assert.equal(timeline.events.length, 10);
  assert.equal(timeline.phases[2].caption, '岐阜羽島ICへ向けて走行');

  const resting = getSimulationSnapshot(simProgressFromMinute(95, timeline), timeline);
  assert.equal(resting.clock, '08:35');
  assert.equal(resting.phase, 'resting');
  assert.ok(Math.abs(resting.routeFraction - 85 / 300) < 1e-9);
  assert.equal(resting.locationLabel, 'C地点（休憩中）');
  assert.equal(resting.parkingBrake, true);

  const arrived = getSimulationSnapshot(1, timeline);
  assert.equal(arrived.clock, '13:30');
  assert.equal(arrived.phase, 'arrived');
  assert.equal(arrived.routeFraction, 1);
});

test('90 minute target with delay 11 excludes C and selects B with arrival shift', () => {
  const result = optimizeSimulationRoute({
    trafficDelayMinutes: 11,
    restTargetMinutes: 90,
    parking: { A: 'available', B: 'available', C: 'available' },
  });
  assert.equal(result.thresholdMinutes, 79);
  assert.equal(result.recommendation.outcome, 'ok');
  assert.equal(result.recommendation.selected_stop, 'B');
  assert.equal(
    result.recommendation.alternatives.find((alt) => alt.stop_id === 'C')?.status,
    'infeasible',
  );
  assert.ok(result.timeline);
  assert.equal(result.timeline.restStop, 'B');
  assert.equal(result.timeline.restStartClock, '07:50');
  assert.equal(result.timeline.restEndClock, '09:20');
  assert.equal(result.timeline.arrivalClock, '13:41');
  assert.equal(result.timeline.totalMinutes, 401);
  const passC = result.timeline.events.find((event) => event.title.includes('C地点を通過'));
  assert.equal(passC?.atMinute, 177);
  assert.equal(passC?.title, '09:57 C地点を通過');
});
