import test from "node:test";
import assert from "node:assert/strict";
import { Game, dt, forms } from "../game.ts";
import { phase, trips, beams } from "../grid.ts";
import { Vector3 as V } from "three";
function setup(x = 51, z = -18.55) {
  const g = new Game(),
    p = g.patrol;
  g.stage = 2;
  p.enter(g);
  p.time = 9;
  const u = p.grid;
  Object.assign(g, { x, z, form: 0, target: 0 });
  const tick = (n = 1, r = 0, f = 0) => {
    for (let i = 0; i < n; i++) {
      g.tick(r, f);
      p.tick(g, dt);
    }
  };
  return { g, p, u, tick, b: p.bots[0] };
}
test("pulse boundary clips the swept body only during the active interval", () => {
  assert.deepEqual(
    [0, 1.6, 3, 3.6].map((t) => phase(t, 0)),
    ["laser", "go", "warning", "laser"],
  );
  const x = beams[0];
  assert.ok(!trips(0, 3.59, 0.02, x + 0.03, x - 0.15));
  assert.ok(trips(0, 3.59, 0.02, x + 0.15, x - 0.03));
  assert.ok(!trips(0, 1.59, 0.02, x + 0.15, x - 0.03));
  assert.ok(trips(0, 1.59, 0.02, x + 0.03, x - 0.15));
});
test("alarm returns once, both crossings, no bonus after an alarm", () => {
  const { g, p, u, tick } = setup(54.6, -14);
  p.time = 10.8;
  tick(14, -1);
  tick(180);
  assert.equal(u.alarms, 1);
  assert.equal(p.hp, 100);
  tick(113, -1);
  tick(90);
  tick(120, -1);
  assert.deepEqual(u.passed, [true, true]);
  g.x = 50.91;
  g.z = -18.55;
  u.use(g);
  tick(72);
  assert.equal(u.choice, "weapons");
  assert.ok(!u.bonus);
});
for (const fps of [30, 60])
  test("fan " + fps, () => {
    const { g, p, tick } = setup(51, -15.2);
    for (let i = 0; i < fps; i++) tick(120 / fps, 0, 1);
    assert.ok(Math.abs(g.z + 14.85) < 0.0001);
    p.time = 11;
    g.z = -14.75;
    let n = 0;
    while (g.z > -16.25 && n < 300) {
      tick(1, 0, 1);
      n++;
    }
    console.log(
      "fan",
      fps,
      "drift",
      0.35,
      "seconds",
      n * dt,
      "reserve",
      2.5 - n * dt,
    );
    assert.ok(n * dt < 2);
    tick(43, 1);
    const z = g.z;
    tick(300);
    assert.equal(g.z, z);
    tick(43, -1);
    tick(200, 0, -1);
    assert.ok(g.z <= -13.7 && g.z >= -14.75);
  });
test("hatch, growth, interruption, zero survivors and retry", () => {
  const { g, p, u, tick } = setup(48.91, -18.45);
  tick(20, 1);
  assert.ok(g.x < 49);
  assert.equal(u.use(g), false);
  g.x = 51.09;
  g.z = -18.55;
  for (const k of ["Digit2", "Digit3"]) {
    g.action(k);
    assert.equal(g.shift, 0);
    assert.equal(g.msg, "gridSpace");
  }
  u.use(g);
  tick(71);
  g.yaw = 2;
  tick();
  assert.equal(u.held, 0);
  g.yaw = 0;
  u.use(g);
  tick(40);
  p.bots.forEach((b) => (b.hp = 0));
  tick(32);
  assert.equal(u.choice, undefined);
  g.x = 49.18;
  g.z = -18.45;
  g.yaw = Math.PI / 2;
  u.use(g);
  assert.ok(u.open);
  tick(100, 0, 1);
  assert.ok(g.x < 48.8);
  assert.ok(g.fits(47.95, 0, -21.8, forms[2]));
  p.finish("left");
  p.enter(g);
  assert.ok(!p.grid.open && !p.grid.progress);
});
for (const choice of ["drive", "weapons"])
  test(choice + " timeout, overrides, one survivor", () => {
    const { g, p, u, tick, b } = setup(choice === "drive" ? 51.09 : 50.91);
    p.bots[1].hp = 0;
    u.passed = [true, true];
    u.use(g);
    tick(71);
    b.fireAt = p.time + 1;
    p.shots.push({ p: new V(62, 1, -9), v: new V(1, 0, 0) });
    tick();
    assert.ok(u.bonus);
    assert.equal(p.shots.length, 1);
    assert.equal(p.circuit, choice);
    assert.equal(p.disable(b, g), choice === "drive");
    if (choice === "weapons") assert.equal(b.fireAt, 0);
    const pos = b.pos.clone();
    tick(600);
    assert.equal(pos.equals(b.pos), choice === "drive");
    assert.equal(b.disabled, 0);
    g.form = g.target = 1;
    g.x = 63;
    g.z = -30;
    b.pos.set(63, 0, -38);
    b.hull[0] = 63;
    b.hull[2] = -38;
    b.yaw = 0;
    tick(175);
    assert.equal(
      p.shots.some((s) => s.v.z > 0),
      choice === "drive",
    );
    tick(1024);
    assert.equal(p.circuit, choice);
    tick();
    assert.equal(p.circuit, undefined);
    assert.equal(p.living.length, 1);
  });
