import assert from 'node:assert/strict';
import test from 'node:test';
import { durationOf, flightAt, moonAt, planFlight, touchdownAt } from './moonLaunch';

const cases = {
  desktop: { ground: 58, fromX: 303, height: 43, topY: -820, rows: 301, width: 427 },
  phone: { ground: 58, fromX: 97, height: 35, topY: -1900, rows: 423, width: 195 },
  landscape: { ground: 58, fromX: 200, height: 43, topY: -1250, rows: 131, width: 282 },
};

for (const [name, input] of Object.entries(cases)) {
  test(`${name}: 地上から離れ、月面に逆さで着陸する`, () => {
    const plan = planFlight(input);
    const start = flightAt(plan, 0);
    assert.deepEqual([start.x, start.y, start.angle, start.thrust], [input.fromX, input.ground, 0, 0]);

    const touch = touchdownAt(plan);
    const end = flightAt(plan, touch);
    assert.equal(end.angle, Math.PI);
    assert.equal(end.thrust, 0);
    // 逆さなので、機体の底（上側）が月面の下端に接する
    assert.ok(Math.abs(end.y - input.height / 2 - (input.topY + plan.surface)) <= 1);
    // 着陸点は、ページ先頭まで戻した画面に収まる
    assert.ok(end.y + input.height / 2 < input.topY + input.rows);
    assert.ok(end.x > 0 && end.x < input.width);
  });

  test(`${name}: 上昇は途切れず、下へ戻らない`, () => {
    const plan = planFlight(input);
    let prev = flightAt(plan, 0).y;
    for (let s = 0; s <= touchdownAt(plan); s += 1 / 60) {
      const { y } = flightAt(plan, s);
      assert.ok(y <= prev + 1e-6, `s=${s.toFixed(2)}`);
      assert.ok(prev - y < 12, `s=${s.toFixed(2)} で飛びすぎ`);
      prev = y;
    }
  });

  test(`${name}: 月は着陸前に降りきり、最後は画面の外へ去る`, () => {
    const plan = planFlight(input);
    assert.equal(moonAt(plan, 0), 0);
    assert.equal(moonAt(plan, touchdownAt(plan)), 1);
    assert.equal(moonAt(plan, durationOf(plan)), 0);
  });
}
