import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 as V } from "three";
import { Game, dt } from "../game.ts";
import { Range } from "../range.ts";
import { impact, rig, Chain, canRestore } from "../chain.ts";

const tick = (g, count, r) => {
  for (let i = 0; i < count; i++) {
    g.tick();
    r?.tick(g);
  }
};
function hit(g, id = "lock", cause = "rock", speed = 20, serial = 1) {
  const [x, , z] = rig[id];
  return impact(
    serial,
    g.chain.attempt,
    id,
    new V(x, 2, z + 2.25),
    new V(0, 0, 1),
    new V(0, 0, -speed),
    cause === "rock" ? 1.2 : 0.1,
    cause,
  );
}
function release() {
  const g = new Game();
  const h = hit(g);
  g.chain.contact(h, g);
  g.chain.flush(g);
  return g;
}
test("normal energy ignores tangential and separating velocity; low hits never stack", () => {
  const g = new Game();
  const incoming = impact(
    2,
    1,
    "lock",
    new V(),
    new V(0, 0, 1),
    new V(20, 0, -8),
    1.2,
    "rock",
    new V(0, 0, -2),
  );
  assert.equal(incoming.speed, 6);
  assert.equal(incoming.energy, 720);
  assert.equal(hit(g, "lock", "rock", -20).energy, 0);
  for (let i = 0; i < 20; i++) {
    g.chain.contact(hit(g, "lock", "stone", 22, i), g);
    g.chain.contact(incoming, g);
    g.chain.flush(g);
  }
  assert.equal(g.chain.mode, "locked");
  assert.equal(g.chain.progress, 0);
});
test("stopping short of a wall cannot produce delayed destruction", () => {
  for (const [limit, expected] of [
    [-31, 1],
    [-28, 2],
  ]) {
    const g = release(),
      c = g.chain;
    for (let i = 0; i < 800 && c.drum.x < limit; i++) g.tick();
    assert.equal(c.mode, "flat");
    c.speed = 0;
    tick(g, 1000);
    assert.equal(c.progress, expected);
    assert.equal(c.status.A, expected === 1 ? "intact" : "gone");
    assert.equal(c.status.B, "intact");
    assert.equal(c.won, false);
  }
});
test("wall preemption, intervening throw and titan invalidate the chain", () => {
  for (const directFirst of [true, false]) {
    const g = new Game(),
      c = g.chain;
    for (const id of directFirst ? ["A", "lock"] : ["lock", "A"]) {
      c.contact(hit(g, id, "rock", 22, id === "A" ? 2 : 1), g);
      c.flush(g);
    }
    tick(g, 800);
    assert.equal(c.won, false);
    assert.equal(c.starter, null);
  }
  const g = new Game();
  g.x = -31.25;
  g.z = 13;
  g.action("Digit3");
  tick(g, 40);
  assert.equal(g.form, 2);
  g.action("hit");
  tick(g, 850);
  assert.equal(g.chain.status.lock, "gone");
  assert.equal(g.chain.won, false);
  assert.equal(g.hits, 0);
});
test("commit once, handle old serial, conserve yard record on local restores", () => {
  const g = new Game(),
    c = g.chain;
  const h = hit(g);
  c.contact(h, g);
  c.contact(h, g);
  assert.equal(c.status.lock, "breaking");
  assert.ok(c.blocks.includes(rig.lock));
  c.flush(g);
  assert.ok(!c.blocks.includes(rig.lock));
  tick(g, 800);
  assert.equal(c.events.filter((e) => e === "chainWin").length, 1);
  assert.equal(c.events.filter((e) => e === "lock").length, 1);
  tick(g, 480);
  assert.equal(c.debris.length, 48);
  assert.ok(c.debris.every((f) => f.age >= f.life));
  for (let i = 0; i < 10; i++) {
    g.chain = new Chain(g.chain.attempt + 1, g.chain.won);
    g.chain.contact(h, g);
    g.chain.flush(g);
    tick(g, 120);
    assert.equal(g.chain.status.lock, "intact");
    assert.ok(g.chain.won);
  }
  g.x = -33.5;
  g.z = 20.5;
  assert.equal(canRestore(g, new V(0, 0, -1)), true);
  assert.equal(canRestore(g, new V(0, 0, 1)), false);
});

for (const fps of [30, 60])
  test("swept contacts and pure rolling at " + fps + " fps", () => {
    const g = release(),
      c = g.chain;
    let peak = 0;
    for (let f = 0; f < fps * 6; f++) {
      const prev = c.drum.clone();
      tick(g, 120 / fps);
      peak = Math.max(peak, c.debris.filter((a) => a.age < a.life).length);
      assert.ok(c.drum.y >= rig.radius - 1e-7);
      assert.ok(prev.distanceTo(c.drum) < 7 / fps);
    }
    assert.ok(peak <= 48);
    assert.deepEqual(
      c.history.map((h) => h.id),
      ["lock", "A", "B"],
    );
    assert.equal(c.won, true);
    assert.equal(c.progress, 3);
    assert.ok(c.events.indexOf("land") < c.events.indexOf("A"));
    assert.equal(c.mode, "stopped");
  });
test("an actual in-flight throw cannot affect a restored attempt or repeat its damage", () => {
  const g = new Game(),
    r = new Range();
  g.x = -31.7625;
  g.z = 20.4916666667;
  g.pitch = -0.269;
  const look = new V(0, -Math.sin(g.pitch), -Math.cos(g.pitch));
  const origin = new V(g.x + 0.59, 1.593, g.z).addScaledVector(look, -1.848);
  r.use(g, r.stones[0]);
  r.charge = 0.85;
  r.up(g, origin, look);
  tick(g, 30, r);
  r.glove(g, "KeyF", false);
  const s = r.stones[0];
  assert.equal(s.r, 1.2);
  g.chain = new Chain(2);
  tick(g, 100, r);
  assert.equal(r.lastImpact.id, "lock");
  assert.equal(r.lastImpact.serial, 1);
  assert.equal(r.lastImpact.radius, 1.2);
  assert.equal(s.r, 0.1);
  assert.equal(s.thrown, null);
  assert.equal(g.chain.mode, "locked");
  assert.equal(g.chain.history.length, 0);
});
test("insufficient drum speed is blocked at the first contact", () => {
  const g = release(),
    c = g.chain;
  while (c.mode === "slope") g.tick();
  c.speed = 2.2;
  tick(g, 600);
  assert.equal(c.mode, "stopped");
  assert.equal(c.status.A, "intact");
  assert.equal(c.status.B, "intact");
  assert.equal(c.progress, 1);
  assert.ok(Math.abs(c.drum.x + rig.radius - rig.A[0] + rig.A[3] / 2) < 1e-6);
});
test("a TITAN strike centered on A cannot count as a drum hit", () => {
  const g = new Game();
  g.x = rig.A[0];
  g.z = 13;
  g.action("Digit3");
  tick(g, 40);
  g.action("hit");
  tick(g, 75);
  assert.equal(g.chain.status.A, "gone");
  assert.equal(g.chain.status.lock, "intact");
  assert.equal(g.chain.won, false);
});
