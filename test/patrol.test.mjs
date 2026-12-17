import test from "node:test";
import assert from "node:assert/strict";
import { Game, dt } from "../game.ts";
import { Range } from "../range.ts";
import { Vector3 as V } from "three";
import { barrier, playerContact, inside } from "../patrol.ts";
function setup(x = 28, z = 10) {
  const g = new Game(),
    r = new Range(),
    p = g.patrol;
  g.x = x;
  g.z = z;
  g.yaw = -Math.PI / 2;
  p.start(g);
  const [a, b] = p.bots;
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      g.tick();
      r.tick(g);
      p.tick(g, dt);
    }
  };
  return { g, p, r, a, b, step };
}
function place(b, x, z) {
  b.pos.set(x, 0, z);
  b.hull[0] = x;
  b.hull[2] = z;
}
test("startup, partial detection, 8m shrink cancels warning and freezes memory", () => {
  const { g, a, b, p, step } = setup();
  step(239);
  assert.equal(a.state, "PATROL");
  assert.equal(a.meter, 0);
  step(21);
  assert.equal(a.state, "ALERT");
  assert.ok(a.meter > 0 && a.meter < 1);
  step(40);
  assert.ok(a.fireAt);
  const seen = a.seen.clone(),
    time = a.seenTime;
  g.action("Digit1");
  step();
  assert.equal(a.state, "SEARCH");
  assert.equal(a.fireAt, 0);
  step(40);
  g.x = 28;
  g.z = 17;
  assert.equal(g.fits(28, 0, 17, { h: 1.8, r: 0.36 }), false);
  assert.equal(g.fits(28, 0, 17), true);
  step(240);
  assert.ok(a.seen.equals(seen));
  assert.equal(a.seenTime, time);
  assert.ok(
    p.bots.every(
      (o) => Math.abs(o.pos.x - 28) > 1.5 || Math.abs(o.pos.z - 17) > 1.5,
    ),
  );
  step(243);
  assert.equal(a.state, "PATROL");
  assert.equal(p.hp, 100);
});
test("MICRO is detectable at two metres; a broadcast alone never authorizes fire", () => {
  const { g, a, b, p, step } = setup(34, 10);
  g.form = g.target = 0;
  step(330);
  assert.equal(a.state, "ALERT");
  step(7);
  assert.equal(a.state, "TRACK");
  assert.ok(a.fireAt);
  assert.equal(b.state, "SEARCH");
  assert.equal(b.fireAt, 0);
  assert.equal(b.seenTime, -1);
  assert.ok(!b.announced);
  assert.equal(p.canSee(a, new V(38, 0.05, 10), 0), false);
});
test("pipe traversal and human exit and no path through a large crate", () => {
  const { g, b, p, step } = setup(25, 17);
  g.form = g.target = 0;
  for (let i = 0; i < 485; i++) g.tick(0, 1);
  assert.ok(g.x > 30);
  g.action("Digit2");
  step(37);
  assert.equal(g.form, 1);
  p.resize(2);
  place(b, 38, 18);
  p.route(b, new V(30, 0, 18), g);
  assert.ok(b.nodes.length > 0);
  assert.ok(
    b.nodes.every((n) => Math.abs(n.x - 34) > 2.3 || Math.abs(n.z - 18) > 2.3),
  );
  p.resize(1);
  assert.equal(b.nodes.length, 0);
});
test("TITAN has one retreat period, lateral wall escape and staggered warnings", () => {
  const { g, p, a, b, step } = setup(44, 13);
  g.form = g.target = 2;
  place(a, 53.15, 12);
  place(b, 51, 18);
  step(260);
  assert.ok(a.retreatEnd > p.time);
  const end = a.retreatEnd;
  assert.ok(a.pos.z !== 12);
  step(72);
  assert.ok(a.fireAt && b.fireAt);
  assert.ok(Math.abs(b.fireAt - a.fireAt) >= 0.6 - 1e-6);
  assert.ok(a.aim.y > 5);
  step(260);
  assert.equal(a.retreatEnd, end);
  assert.ok(end < p.time);
});
test("Q during charge cancels, post-shot Q leaves pulse, five seconds then new warning", () => {
  for (const after of [false, true]) {
    const { g, r, p, a, step } = setup();
    step(after ? 402 : 318);
    const from = new V(28, 1.6, 10),
      look = a.muzzle.sub(from).normalize();
    r.aiming = true;
    r.selected(g, from, look);
    assert.equal(r.barrel, a);
    const count = p.shots.length;
    assert.equal(count > 0, after);
    r.glove(g, "KeyQ", false);
    assert.equal(r.cells, 1);
    assert.equal(a.fireAt, 0);
    assert.equal(p.shots.length, count);
    r.selected(g, from, look);
    r.glove(g, "KeyQ", false);
    assert.equal(r.cells, 1);
    step(599);
    assert.ok(a.disabled);
    assert.equal(a.fireAt, 0);
    step();
    assert.equal(a.disabled, 0);
    assert.ok(a.fireAt > p.time + 0.89);
    assert.equal(r.cells, 2);
  }
});
test("large cargo occludes barrel, sight and energy shot; small cargo opens the shot", () => {
  const { g, r, a, p, step } = setup(30, 18);
  place(a, 39, 18);
  p.time = 3;
  const start = new V(30, 1.6, 18),
    target = new V(30, 1, 18),
    look = a.muzzle.sub(start).normalize();
  p.resize(2);
  r.aiming = true;
  assert.equal(p.canSee(a, target, 1), false);
  assert.ok(r.selected(g, start, look));
  assert.equal(r.barrel, undefined);
  const shot = () => ({ p: new V(36, 1.35, 18), v: new V(-15, 0, 0) });
  p.shots.push(shot());
  step(18);
  assert.equal(p.shots.length, 0);
  r.glove(g, "KeyQ", true);
  assert.equal(p.level, 1);
  p.resize(0);
  assert.ok(p.canSee(a, target, 1));
  p.shots.push(shot());
  step(48);
  assert.equal(p.hp, 85);
});
test("small stone vs enlarged rock via hand release, once per serial", () => {
  for (const big of [false, true]) {
    const { g, r, p, a, step } = setup();
    step(295);
    r.use(g, r.stones[0]);
    r.charge = 0.85;
    r.up(g, new V(28, 2, 10), new V(1, 0, 0));
    step(16);
    if (big) r.glove(g, "KeyF", false);
    step(40);
    assert.equal(r.lastImpact.id, "sentinel0");
    assert.equal(r.lastImpact.large, big);
    p.rock(g, a.hull, r.lastImpact.serial, big, p.attempt);
    assert.equal(a.hp, big ? 0 : 85);
    assert.equal(p.kills, +big);
    if (big) {
      assert.ok(!g.blocks.includes(a.hull));
      assert.equal(a.state, "DESTROYED");
    }
  }
});
test("one hit per swing, immunity, shot above MICRO and simultaneous loss precedence", () => {
  const { g, p, a, b, step } = setup(34.5, 10);
  p.time = 3;
  g.action("hit");
  g.action("hit");
  step(40);
  assert.equal(a.hp, 80);
  const shot = () => ({ p: new V(g.x + 0.35, 1, g.z), v: new V(-15, 0, 0) });
  p.shots.push(shot(), shot());
  step();
  assert.equal(p.hp, 85);
  g.form = g.target = 0;
  assert.equal(playerContact(new V(35, 1, 10), new V(33, 1, 10), g), Infinity);
  assert.equal(p.hp, 85);
  g.form = g.target = 1;
  p.hp = 15;
  p.immune = 0;
  p.shots.push(shot());
  p.hurt(a, 100, g);
  p.hurt(b, 100, g);
  step();
  assert.equal(p.mode, "loss");
  assert.equal(p.shots.length, 0);
  assert.ok(!p.won);
});
test("leaving resets tracking, return re-detects, retries preserve resources and discard old throws", () => {
  const { g, p, r, step } = setup();
  r.use(g, r.stones[0]);
  step(307);
  g.x = 21;
  step(350);
  assert.equal(p.shots.length, 0);
  assert.ok(p.active);
  g.x = 25;
  step();
  assert.equal(p.outside, 0);
  assert.ok(p.bots.every((b) => !b.fireAt));
  g.x = 21;
  step(360);
  assert.equal(p.mode, "left");
  p.won = true;
  r.cells = 1;
  for (let i = 0; i < 5; i++) {
    p.start(g, true);
    assert.equal(p.bots.length, 2);
    assert.equal(p.shots.length, 0);
    assert.ok(p.won && inside(g));
    assert.equal(r.cells, 1);
    assert.equal(r.held.id, 0);
    p.time = 3;
    p.rock(g, p.bots[0].hull, 19, true, p.attempt - 1);
    assert.equal(p.kills, 0);
    p.finish("loss");
  }
});
test("30/60 frame scheduling gives identical per-robot shots and fixed final aim", () => {
  const logs = [];
  for (const fps of [30, 60]) {
    const { p, a, step, g } = setup();
    const shots = [];
    for (let i = 0; i < fps * 12; i++) {
      const old = a.cooldown;
      step(120 / fps);
      if (old !== a.cooldown) shots.push(a.cooldown - 2.5);
    }
    assert.ok(shots.length >= 3);
    assert.ok(shots.every((n, i) => !i || n - shots[i - 1] >= 2.5));
    logs.push(shots);
  }
  assert.deepEqual(logs[0], logs[1]);
  console.log("launch seconds", logs[0]);
  const { g, a, step } = setup();
  step(370);
  const aim = a.aim.clone();
  g.z += 1;
  step(21);
  assert.ok(aim.equals(a.aim));
});
test("cover drains ALERT, cancels TRACK, intercepts a launched round", () => {
  const { g, p, a, step } = setup(30, 18);
  place(a, 39, 18);
  p.time = 2;
  p.resize(0);
  step(30);
  const prev = a.meter;
  assert.ok(prev > 0);
  p.resize(2);
  step(12);
  assert.ok(a.meter < prev);
  p.resize(0);
  step(65);
  assert.ok(a.fireAt);
  p.resize(2);
  step();
  assert.equal(a.fireAt, 0);
  assert.equal(a.state, "SEARCH");
  p.shots.push({ p: new V(36, 1.5, 18), v: new V(-15, 0, 0) });
  step(8);
  assert.equal(p.shots.length, 0);
  assert.equal(p.hp, 100);
});
test("wall-first throw and boundary crossing cannot damage hidden units", () => {
  const { g, r, p, a, step } = setup(30, 18);
  place(a, 39, 18);
  p.time = 2;
  p.resize(2);
  r.use(g, r.stones[0]);
  r.charge = 0.85;
  r.up(g, new V(30, 1.6, 18), new V(1, 0, 0));
  step(60);
  assert.equal(a.hp, 100);
  assert.equal(r.first.object, p.crate);
  p.shots.push({ p: new V(22.04, 1, 12), v: new V(-15, 0, 0) });
  step();
  assert.equal(p.shots.length, 0);
});
