import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SIM_EVENTS,
  SIM_PHASES,
  SIM_TOTAL_MINUTES,
  cargoTempAt,
  cargoTempStatusAt,
  co2At,
  co2StatusAt,
  getSimulationSnapshot,
  phaseAt,
  phaseIndexAt,
  routeFractionAt,
  routePointAt,
  routePointsUpTo,
  simProgressFromMinute,
  travelMinuteAt,
} from './simulation';

test('simulation timeline maps 07:00 departure to 10:20 arrival with rest hold', () => {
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
  assert.ok(Math.abs(atStop.routeFraction - 20 / 140) < 1e-9);

  const duringRest = getSimulationSnapshot(simProgressFromMinute(45));
  assert.equal(duringRest.phase, 'resting');
  assert.equal(duringRest.routeFraction, atStop.routeFraction);
  assert.equal(travelMinuteAt(45), 20);

  const arrival = getSimulationSnapshot(1);
  assert.equal(arrival.clock, '10:20');
  assert.equal(arrival.phase, 'arrived');
  assert.equal(arrival.routeFraction, 1);
  assert.equal(arrival.speedKmh, 0);
  assert.equal(arrival.parkingBrake, true);
});

test('route progress resumes after rest and pauses only while parked', () => {
  assert.equal(routeFractionAt(0), 0);
  assert.equal(routeFractionAt(20), 20 / 140);
  assert.equal(routeFractionAt(80), 20 / 140);
  assert.equal(routeFractionAt(85), 25 / 140);
  assert.equal(routeFractionAt(140), 80 / 140);
  assert.equal(routeFractionAt(SIM_TOTAL_MINUTES), 1);
});

test('cargo temperature has optimal and cooling states', () => {
  assert.equal(cargoTempStatusAt(10), 'optimal');
  assert.equal(cargoTempStatusAt(170), 'high');
  assert.equal(cargoTempStatusAt(190), 'optimal');
  assert.ok(cargoTempAt(170) > 6);
  assert.ok(cargoTempAt(190) <= 6);
  const high = getSimulationSnapshot(simProgressFromMinute(170));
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
  assert.equal(phaseAt(200), 'arrived');
  assert.equal(phaseIndexAt(0), 0);
  assert.equal(phaseIndexAt(20), 1);
  assert.equal(phaseIndexAt(80), 2);
  assert.equal(phaseIndexAt(165), 3);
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
