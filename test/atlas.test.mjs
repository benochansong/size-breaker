import test from "node:test";
import assert from "node:assert/strict";
import { Game, dt } from "../game.ts";
import { Mission } from "../mission.ts";
import { Cores, stages } from "../cores.ts";
import { Range } from "../range.ts";
import { Vector3 as V } from "three";
function init(old) {
  const g = new Game(),
    r = new Range(),
    m = new Mission("atlas_07");
  m.enter(g, r, !!old, old);
  const a = m.atlas,
    p = g.patrol;
  function tick(n = 1) {
    while (n--) {
      g.tick();
      r.tick(g);
      p.tick(g, dt);
      m.tick(g, dt);
    }
  }
  return { a, g, r, m, p, tick };
}
test("Atlas 04 migration, duplicate victory and lethal tick", () => {
  const c = new Cores({
    getItem: () =>
      JSON.stringify({
        version: 1,
        earned: ["gate_escape"],
        bought: [],
        completed: stages.slice(0, 4),
      }),
    setItem() {},
  });
  assert.equal(c.next, "atlas_07");
  assert(!new Cores().open(c.next));
  for (const hp of [0, 100]) {
    const { g, r, m, a, p, tick } = init();
    a.struck = true;
    p.hp = hp;
    tick();
    c.record(g, r);
    c.record(g, r);
    assert.equal(m.failed, !hp);
    assert.equal(c.completed.size, hp ? 5 : 4);
    assert.equal(c.repaired, 3);
    assert.equal(c.earned.size, 1);
  }
});
test("45 second tube, persistent lock and checkpoint, simultaneous timeout", () => {
  const { m } = init();
  m.atlas.cp = 1;
  const { a, g, tick } = init(m);
  assert.equal(g.form, 0);
  g.z = 3.9;
  tick();
  assert.equal(a.cooling, 45);
  g.x = 397;
  g.z = 0;
  a.use(g);
  tick(60);
  a.cancel();
  assert(!a.seals[0]);
  a.use(g);
  tick(72);
  assert(a.seals[0]);
  tick(5800);
  assert.equal(a.mode, "entry");
  assert.equal(g.patrol.hp, 100);
  g.z = 3.9;
  tick();
  assert.equal(a.cooling, 45);
  g.x = 403;
  g.z = 0;
  a.use(g);
  a.cooling = 0.6;
  tick(72);
  assert.equal(a.mode, "exit");
  assert(a.seals.every(Boolean));
  g.x = 400;
  g.z = 7.5;
  g.y = 0;
  tick();
  assert.equal(a.cp, 2);
  const b = init(g.mission);
  assert.equal(b.g.form, 1);
  assert.equal(b.a.mode, "run");
  assert.equal(b.a.parts.length, 1);
});
test("pad cycle, exclusion zone and core shutter", () => {
  const { a, g, tick } = init();
  a.route(0);
  g.x = 400;
  g.z = 0;
  for (const id of [0, 1, 2, 0]) {
    for (let i = 0; a.mode !== "pad" && i < 2500; i++) tick();
    assert.equal(a.pad, id);
    if (id === 0 && g.time > 30) break;
    tick(720);
  }
  a.selected = true;
  a.q(g, { cells: 1, aiming: true });
  tick(1000);
  assert.equal(a.mode, "return");
  g.z = 14;
  tick(193);
  assert.equal(a.mode, "core");
  tick(1440);
  assert.equal(a.mode, "shield");
  tick(480);
  assert.equal(a.mode, "core");
});
test("30/60 Hz damage timing and cover", () => {
  for (const fps of [30, 60]) {
    const { g, p, tick, a } = init();
    g.x = 400;
    g.z = 10;
    let order = [],
      old = p.hp;
    for (let i = 0; i < fps * 12; i++) {
      tick(120 / fps);
      if (p.hp !== old) {
        order.push(old - p.hp);
        old = p.hp;
      }
    }
    assert.deepEqual(order, [20, 15]);
    assert.equal(a.move, "charge");
  }
  const { g, p, tick, a } = init();
  g.x = 413;
  g.z = 15;
  a.shot = { p: new V(413, 2, 5), v: new V(0, -3, 30) };
  tick(50);
  assert.equal(p.hp, 100);
  g.form = 0;
  g.z = 10;
  g.x = 400;
  a.move = "sweep";
  a.left = 0;
  tick(75);
  assert.equal(p.hp, 100);
  g.x = 405;
  g.z = 5;
  a.move = "stomp";
  a.left = dt;
  tick();
  assert.equal(p.hp, 75);
});
test("burst can hit exposed pin, not through the torso", () => {
  const { g, a } = init();
  a.burst(g, new V(400, 0, 2));
  assert.equal(a.mode, "fight");
  a.burst(g, new V(405, 0, 8));
  assert.equal(a.mode, "kneel");
});
