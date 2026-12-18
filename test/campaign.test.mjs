import test from "node:test";
import assert from "node:assert/strict";
import { Game, dt } from "../game.ts";
import { Mission, X } from "../mission.ts";
import { Range } from "../range.ts";
import { Cores, stages } from "../cores.ts";
import { Vector3 as V } from "three";
function start(i, cp = false, c = new Cores()) {
  const g = new Game(c),
    r = new Range(),
    m = new Mission(stages[i]);
  m.enter(g, r, cp);
  function step(n = 1) {
    while (n--) {
      g.tick();
      r.tick(g);
      g.patrol.tick(g, dt);
      m.tick(g, dt);
    }
  }
  return { g, m, r, step };
}
test("Legacy completion, sequential exits, no duplicate rewards", () => {
  let raw = JSON.stringify({
    version: 1,
    earned: ["gate_escape", "combo_four"],
    bought: ["B1"],
  });
  const store = { getItem: () => raw, setItem: (_, v) => (raw = v) };
  const c = new Cores(store);
  assert.equal(c.next, stages[1]);
  assert(c.bought.has("B1"));
  for (let i = 1; i < 4; i++) {
    const { g, m, r, step } = start(i, true, c);
    g.broken = g.patrol.won = true;
    g.x = m.exit[0];
    g.z = m.exit[2];
    step();
    c.record(g, r);
    assert.equal(c.next, m.id);
    assert.equal(g.stage, 2);
    m.collected = true;
    step();
    c.record(g, r);
    c.record(g, r);
    assert.equal(new Cores(store).repaired, i);
    assert.equal(c.earned.size, 2);
    assert.equal(c.next, stages[i + 1]);
  }
  raw = JSON.stringify({ version: 1, earned: ["target_sweep"], bought: [] });
  assert.equal(new Cores(store).next, stages[0]);
});
test("Lab: shutter occupancy, headroom and dual receiver truth table", () => {
  const { g, m, r, step } = start(1);
  assert(!m.blocked(g, 0));
  r.glove(g, "KeyF", true);
  step();
  assert(m.shutter);
  g.z = 6.5;
  g.form = 0;
  g.level = 1;
  g.crate = m.crate(1);
  step();
  assert(m.shutter);
  g.z = 5;
  g.action("Digit2");
  step(45);
  assert.equal(g.form, 0);
  assert(!m.shutter);
  const cp = start(1, true);
  assert(cp.m.shutter && cp.m.blocked(cp.g, 0));
  for (let i = 0; i < 3; i++) {
    cp.g.crate = cp.m.crate(i);
    assert.equal(cp.m.ready(cp.g), i === 1);
  }
});
function shoot(tick, frame, release = 2.1) {
  const { g, r, m, step } = start(2);
  const s = r.stones[2];
  r.use(g, s);
  r.charge = 0.85;
  const dir = new V(0, -Math.sin(g.pitch), -Math.cos(g.pitch)),
    origin = new V(X, 1.593, 12).addScaledVector(dir, -4.2);
  g.time = release;
  m.plate = moving(g.time);
  r.up(g, origin, dir);
  for (let i = 0; i < 124; i += frame) {
    if (i === tick) r.glove(g, "KeyF", false);
    step(frame);
  }
  return { g, m, r };
}
import { movingPlate as moving } from "../mission.ts";
test("Ironworks swept plate: early, late, mistimed and successful launch window", () => {
  for (const frame of [2, 4]) {
    assert.equal(shoot(16, frame).g.msg, "steelHit");
    assert.equal(shoot(-1, frame).g.msg, "lateGap");
    assert(!shoot(60, frame, 1).m.unlocked);
    assert(shoot(60, frame).m.unlocked);
  }
  for (const fps of [30, 60]) {
    const step = 120 / fps;
    const success = Array.from({ length: fps }, (_, i) => step * i).filter(
      (i) => shoot(i, step).m.unlocked,
    );
    const span = (success.at(-1) - success[0]) / 120;
    console.log("Ironworks", fps, success[0], success.at(-1), span);
    assert(span >= 0.3);
  }
  const ticks = Array.from({ length: 120 }, (_, i) => i).filter(
    (i) => shoot(i, 1).m.unlocked,
  );
  console.log("successful expansion ticks", ticks[0], ticks.at(-1));
  assert(ticks.length > 37);
  assert.equal(ticks.at(-1) - ticks[0] + 1, ticks.length);
});
test("Carrier waits for clearance, either anchor can be punched", () => {
  const { g, m, step } = start(2, true);
  assert.equal(m.bridge, 1);
  g.form = 2;
  g.z = -25;
  for (const x of [394, 406]) {
    g.x = x;
    m.strike(g);
  }
  assert.equal(m.supports.length, 0);
  g.x = X;
  g.z = -29;
  step(310);
  assert(!m.lowered);
  g.z = -22;
  step(310);
  assert(m.lowered);
});
test("Roof: checkpoint retries, bounds recovery, one ultimate per encounter", () => {
  const c = new Cores();
  c.earned = new Set(["gate_escape", "combo_four", "target_sweep"]);
  const { g, m, step } = start(3, true, c);
  assert(m.powered && !g.patrol.active);
  g.z = -25;
  step(245);
  const p = g.patrol,
    b = p.bots[0];
  b.hp = 33;
  b.pos.x = 100;
  step();
  assert(p.contains(b.pos));
  assert.equal(b.hp, 33);
  g.action("Digit1");
  step(40);
  g.action("KeyG");
  assert(p.burst.until);
  g.action("Digit3");
  step(45);
  assert(p.burst.used);
  g.action("Digit1");
  step(45);
  g.action("KeyG");
  assert.equal(p.burst.until, 0);
  p.hp = 0;
  step();
  assert(m.failed);
  const retry = start(3, true, c);
  assert.equal(retry.g.z, -13);
  assert(!retry.g.patrol.burst.used);
  assert(!retry.m.cleared);
});
test("Roof span exceeds titan jump, pipe blocks growth, falls fail and the relay is mandatory", () => {
  const { g, m, step } = start(3);
  g.z = 0;
  g.form = g.target = 0;
  g.action("Digit2");
  assert(!g.shift);
  g.action("Digit3");
  assert(!g.shift);
  g.x = X + 5;
  g.form = g.target = 2;
  g.z = 4;
  g.y = 2;
  g.vy = 0;
  for (let i = 0; i < 120 && !m.failed; i++) {
    g.tick(0, 1);
    m.tick(g, dt);
  }
  assert(m.failed);
  assert(g.z > -8);
  assert(!m.checkpoint);
});
test("Lost stones recycle and a blocked save retains progress in memory", () => {
  const c = new Cores({
    getItem: () => "{",
    setItem: () => assert.fail("corrupt save overwritten"),
  });
  assert(c.session);
  const g = new Game(c);
  g.stage = 3;
  c.record(g, new Range());
  assert.equal(c.next, "prism_lab");
  const a = start(2);
  for (const s of a.r.stones) {
    s.state = "flight";
    s.p.x = 500;
  }
  a.step();
  for (const s of a.r.stones) {
    assert.equal(s.state, "ready");
    assert.equal(s.p.distanceTo(s.home), 0);
  }
});
