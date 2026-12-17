import test from "node:test";
import assert from "node:assert/strict";
import { Game, dt, forms } from "../game.ts";
import { Range, sweep } from "../range.ts";
import { Vector3 as V } from "three";
import { barrier } from "../patrol.ts";
import { nearPort } from "../district.ts";
function setup() {
  const g = new Game(),
    p = g.patrol,
    r = new Range();
  g.stage = 2;
  p.enter(g);
  const d = p.district;
  p.time = 3;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      g.tick();
      r.tick(g);
      p.tick(g, dt);
    }
  };
  const [a, b] = p.bots;
  const breakPart = (i, id = "test") => d.damage(g, d.parts[i].box, 100, id);
  return { g, p, d, a, b, r, tick, breakPart };
}
function place(b, x, z, stun = true) {
  b.pos.set(x, 0, z);
  b.hull[0] = x;
  b.hull[2] = z;
  b.stagger = stun ? 100 : 0;
}
function titan(g, x, z, yaw = Math.PI / 2) {
  Object.assign(g, { form: 2, target: 2, x, z, yaw });
}
test("entry, warmup, held cargo and five returns without losing gate records", () => {
  const g = new Game(),
    p = g.patrol,
    r = new Range();
  p.enter(g);
  assert.equal(p.mode, "idle");
  p.won = true;
  g.stage = 2;
  Object.assign(g, { x: 6, z: 18.5 });
  assert.equal(nearPort(g, new V(0, 0, -1)), false);
  assert.ok(nearPort(g, new V(0, 0, 1)));
  r.stones[0].state = "held";
  for (let i = 0; i < 5; i++) {
    p.enter(g);
    const b = p.bots[0],
      at = b.pos.clone();
    for (let j = 0; j < 359; j++) p.tick(g, dt);
    assert.ok(b.pos.equals(at));
    p.tick(g, dt);
    assert.ok(!b.pos.equals(at));
    p.finish("left");
    p.leave(g);
    assert.equal(g.stage, 2);
    assert.ok(p.won);
    assert.equal(p.bots.length, 0);
    assert.ok(!p.district);
    assert.equal(r.stones.length, 3);
    assert.ok(r.held);
  }
});
test("two supports, one fall, evasion vs stunned contact, no combo inflation", () => {
  const { d, g, a, b, p, breakPart, tick } = setup();
  breakPart(1);
  tick(140);
  assert.equal(d.awning.phase, "up");
  place(a, 41, -27);
  place(b, 44, -27, false);
  b.disabled = 10;
  b.fireAt = 8;
  breakPart(2, "truck:1");
  tick(90);
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 100);
  assert.equal(b.fireAt, 0);
  tick(200);
  assert.equal(d.count, 1);
  assert.equal(b.hp, 100);
  assert.deepEqual(d.kills, [{ bot: 0, source: "awning", cause: "truck:1" }]);
  assert.equal(p.combo.score, 100);
  assert.equal(p.combo.count, 0);
  assert.equal(g.events.filter((k) => k === "collapse").length, 1);
});
for (const [left, right, dir] of [
  [100, 0, -1],
  [0, 100, 1],
  [100, 100, -1],
  [100, 110, 1],
])
  test("tower selection " + left + "/" + right, () => {
    const { d, g, a, b, tick, breakPart } = setup();
    place(a, 70, -25 + dir * 7);
    place(b, 70, -25 - dir * 7);
    d.damage(g, d.parts[3].box, left, "one");
    d.damage(g, d.parts[4].box, right, "two");
    tick();
    breakPart(3);
    breakPart(4);
    tick(119);
    assert.equal(d.tower.dir, dir);
    assert.equal(a.hp, 100);
    tick(135);
    assert.equal(a.hp, 0);
    assert.equal(b.hp, 100);
    assert.equal(d.count, 1);
  });

for (const fps of [30, 60])
  test("truck punch and independent collapse " + fps, () => {
    const { d, g, a, b, tick, breakPart } = setup();
    place(a, 33, -23);
    place(b, 73, -19);
    titan(g, 57, -24);
    const advance = (n) => {
      for (let i = 0; i < n; i++) tick(120 / fps);
    };
    assert.ok(d.preview(g));
    g.action("hit");
    advance((fps / 2) | 0);
    assert.equal(d.trucks[0].first, "A1");
    assert.equal(d.parts[1].last, "truck:punch:1");
    assert.equal(d.parts[2].hp, 100);
    breakPart(2);
    advance(fps * 2);
    assert.equal(d.count, 1);
    assert.equal(g.hits, 0);
  });
test("a glancing launch misses the pillar; retry during flight clears the old launch", () => {
  const { d, g, tick, p } = setup();
  titan(g, 56.4, -24.5, Math.PI / 2 + 0.39);
  g.action("hit");
  tick(35);
  assert.ok(d.trucks[0].v.lengthSq());
  tick(120);
  assert.equal(d.parts[1].hp, 100);
  p.finish("loss");
  p.enter(g);
  titan(g, 57, -24);
  p.time = 3;
  g.action("hit");
  tick(30);
  assert.ok(p.district.trucks[0].v.lengthSq());
  p.finish("loss");
  p.enter(g);
  tick(420);
  assert.equal(p.district.trucks[0].v.lengthSq(), 0);
  assert.equal(p.district.parts[1].hp, 100);
});
test("panel removal opens movement, growth, projectile, view and a shorter robot path", () => {
  const { g, p, d, a, breakPart } = setup();
  const from = new V(33, 1.96, -35),
    to = new V(33, 1, -28);
  place(a, 33, -35);
  a.yaw = 0;
  const path = () => {
    p.route(a, to.clone().setY(0), g);
    return a.nodes.length;
  };
  const before = path();
  for (const open of [false, true]) {
    if (open) breakPart(0);
    assert.equal(g.fits(33, 0, -32, forms[2]), open);
    assert.equal(g.fits(33, 0, -32, forms[1]), open);
    assert.equal(p.canSee(a, to, 1), open);
    assert.equal(
      barrier(
        from,
        to,
        g.blocks.filter((b) => b !== a.hull),
      ) === Infinity,
      open,
    );
    assert.equal(!sweep(from, to, 0.1, d.cover), open);
  }
  assert.ok(path() < before);
});
test("slam occlusion, one attack per part, escape, failure priority", () => {
  const { g, p, d, a, b, tick, breakPart } = setup();
  const o = new V(46, 0, -24),
    attack = p.combo.action("slam");
  d.wave(g, o, attack, 0, 0);
  d.wave(g, o, attack, 0, 0);
  assert.equal(d.parts[1].hp, 25);
  for (let i = 0; i < 5; i++) breakPart(i);
  tick(300);
  assert.equal(d.count, 2);
  for (let z = -20; z >= -44; z--) assert.ok(g.fits(57, 0, z, forms[2]));
  a.hp = b.hp = 0;
  tick();
  assert.ok(p.active);
  g.x = 54;
  g.z = -44;
  p.hp = 0;
  tick();
  assert.equal(p.mode, "loss");
  p.enter(g);
  p.bots.forEach((b) => (b.hp = 0));
  g.x = 54;
  g.z = -44;
  tick(361);
  assert.equal(p.mode, "win");
  p.leave(g);
  assert.ok(p.cleared);
});
for (const [speed, hp] of [
  [3.99, 100],
  [4, 60],
  [7.99, 60],
  [8, 0],
])
  test("truck approach threshold " + speed, () => {
    const { d, g, p, a, tick } = setup();
    place(a, 49.15, -24);
    const t = d.trucks[0];
    t.launch(new V(-1, 0, 0), "launch", speed);
    tick(20);
    assert.equal(a.hp, hp);
    assert.equal(d.kills.length, +(hp === 0));
    assert.equal(p.combo.score, hp === 0 ? 100 : 0);
    assert.equal(p.combo.count, 0);
    assert.equal(g.stage, 2);
  });
test("fallen slab damages once, ejects the player and frees pooled debris", () => {
  const { g, p, d, tick, breakPart, a, b } = setup();
  place(a, 33, -28);
  place(b, 65, -22);
  g.x = 41;
  g.z = -27;
  breakPart(1);
  breakPart(2);
  tick(95);
  assert.equal(p.hp, 100);
  tick(95);
  assert.equal(p.hp, 75);
  assert.ok(g.fits(g.x, g.y, g.z));
  assert.ok(g.chain.debris.length <= 48);
  tick(520);
  assert.equal(p.hp, 75);
  assert.equal(g.chain.debris.filter((f) => f.age < f.life).length, 0);
  assert.equal(d.count, 1);
});
test("both trucks stop after momentum transfer, cover moves and can launch again", () => {
  const { g, d, tick } = setup();
  const [t, u] = d.trucks;
  u.box[0] = 58;
  u.box[2] = -24;
  const blocked = () =>
    barrier(new V(52, 1, -28), new V(52, 1, -20), d.cover) !== Infinity;
  assert.ok(blocked());
  t.launch(new V(1, 0, 0), "first");
  tick(25);
  assert.equal(t.first, "truck");
  assert.ok(u.box[0] > 58 && u.v.x < 16);
  tick(360);
  assert.equal(t.v.length() + u.v.length(), 0);
  titan(g, 49, -24, -Math.PI / 2);
  g.action("hit");
  tick(60);
  assert.equal(blocked(), false);
});
test("rock serial, one-time part damage and attack isolation on retry", () => {
  const { p, g, d } = setup();
  const part = d.parts[2];
  p.rock(g, part.box, 1, false, p.attempt);
  p.rock(g, part.box, 1, false, p.attempt);
  assert.equal(part.hp, 99);
  p.rock(g, part.box, 2, true, p.attempt - 1);
  assert.equal(part.hp, 99);
  p.rock(g, part.box, 2, true, p.attempt);
  assert.equal(part.hp, 0);
  assert.equal(p.combo.count, 0);
  assert.equal(g.hits, 0);
});
