import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 as V } from "three";
import { Game, door } from "../game.ts";
import { Range, config, sweep, targets } from "../range.ts";
function setup() {
  const g = new Game(),
    r = new Range();
  g.x = -7.4;
  g.z = 17;
  const cam = new V(-7.4, 1.6, 21),
    look = new V(0, 0, -1);
  const tick = (n) => {
    for (let i = 0; i < n; i++) {
      g.tick();
      r.tick(g);
    }
  };
  return { g, r, cam, look, tick };
}
test("nearest reticle candidate, tie distance and wall occlusion", () => {
  const { r, g, cam, look } = setup();
  assert.equal(r.candidate(g, cam, look).id, 0);
  g.x = 0;
  g.z = 2;
  r.stones.forEach((s, i) => s.p.set(0, 1.6, 1.1 + i * 0.4));
  assert.equal(r.candidate(g, new V(0, 1.6, 4), look).id, 2);
  r.stones.forEach((s) => (s.p.z = -1.2));
  assert.equal(r.candidate(g, new V(0, 1.6, 4), look), undefined);
  g.form = 0;
  assert.equal(r.candidate(g, cam, look), undefined);
});
test("charge cap, single release, airborne id and recovery", () => {
  const { r, g, cam, look, tick } = setup();
  r.use(g, r.stones[0]);
  r.down(g);
  tick(210);
  assert.equal(r.charge, config.charge);
  r.up(g, cam, look);
  r.up(g, cam, look);
  assert.equal(r.airborne.length, 1);
  assert.equal(r.airborne[0].id, 0);
  assert.ok(Math.abs(r.stones[0].v.length() - 22) < 1e-6);
  assert.equal(g.attack, 0);
  tick(220);
  assert.equal(r.airborne.length, 0);
  assert.equal(g.hits, 0);
  tick(1000);
  assert.ok(r.stones.every((s) => s.state === "ready"));
});
test("blocked shot, failed growth, cancel and terminal priority preserve held stone", () => {
  const { g, r, cam, look } = setup();
  r.use(g, r.stones[1]);
  g.x = 0;
  g.z = 1.37;
  r.down(g);
  r.up(g, cam, look);
  assert.equal(g.msg, "blocked");
  assert.equal(r.held.id, 1);
  g.action("Digit3");
  assert.equal(g.shift, 0);
  assert.equal(r.held.id, 1);
  r.down(g);
  r.cancel();
  r.up(g, cam, look);
  assert.equal(r.held.id, 1);
  g.x = 9;
  g.z = -3;
  r.use(g);
  assert.equal(g.stage, 1);
  assert.equal(r.held.id, 1);
});
test("swept sphere stops at nearest cover, thin plate or gate surface", () => {
  const a = new V(-8, 1.55, 8),
    b = new V(-8, 1.55, -6);
  assert.equal(sweep(a, b, 0.1, []).id, 2);
  assert.ok(
    Math.abs(
      sweep(a, b, 0.1, [
        [-8, 0, 5, 2, 2, 0.1],
        [-8, 0, 6, 2, 2, 0.1],
      ]).p.z - 6.15,
    ) < 1e-8,
  );
  assert.ok(
    Math.abs(sweep(new V(0, 5, 12), new V(0, 5, -12), 0.1, [door]).p.z - 1.1) <
      1e-6,
  );
});
test("unique plates in any order, one completion, no rebound score", () => {
  const { g, r, tick } = setup();
  const s = r.stones[0];
  for (const id of [1, 1, 2, 0, 2]) {
    s.state = "flight";
    s.p.copy(targets[id]);
    s.p.z += 0.2;
    s.v.set(0, 0, -22);
    s.thrown = g.time;
    tick(1);
    assert.equal(s.thrown, null);
    s.p.copy(targets[0]);
    s.p.z += 0.2;
    s.v.set(0, 0, -22);
    tick(1);
    if (id === 1) assert.equal(r.scored.size, 1);
  }
  assert.equal(r.scored.size, 3);
  assert.equal(g.events.filter((e) => e === "complete").length, 1);
});
test("no stale return after pickup, backup home and restart", () => {
  const { g, r, tick } = setup();
  r.use(g, r.stones[0]);
  r.drop(g);
  tick(580);
  r.use(g, r.stones[0]);
  tick(80);
  assert.equal(r.held.id, 0);
  r.stones[1].p.copy(r.stones[2].home);
  r.home(r.stones[2], g);
  assert.ok(r.stones[2].p.distanceTo(r.stones[2].home) > 0.2);
  for (let i = 0; i < 3; i++) {
    const fresh = new Range();
    for (let j = 0; j < 800; j++) fresh.tick(new Game());
    assert.equal(fresh.stones.length, 3);
    assert.equal(fresh.scored.size, 0);
    assert.ok(fresh.stones.every((s) => s.age === 0 && s.p.equals(s.home)));
  }
});
