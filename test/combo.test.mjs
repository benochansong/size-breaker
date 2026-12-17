import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 as V } from "three";
import { Combo, tuning } from "../combo.ts";
import { Game, dt, forms } from "../game.ts";
import { Range } from "../range.ts";

function setup() {
  const g = new Game(),
    p = g.patrol,
    r = new Range();
  p.start(g, false, true);
  const [a, b] = p.bots;
  const tick = (n = 1, x = 0, z = 0) => {
    while (n--) {
      g.tick(x, z);
      r.tick(g);
      p.tick(g, dt);
    }
  };
  return { g, p, r, a, b, tick, c: p.combo };
}
function place(b, x, z, y = 0) {
  b.pos.set(x, y, z);
  b.hull[0] = x;
  b.hull[1] = y;
  b.hull[2] = z;
}
for (const fps of [30, 60])
  test("buffered dash, air shift and slam at " + fps + " fps", () => {
    const { g, p, r, a, b, tick, c } = setup();
    function frames(n) {
      for (let i = 0; i < n; i++) tick(120 / fps);
    }
    assert.ok(p.disable(a, g));
    assert.equal(p.disable(a, g), false);
    frames(fps / 10);
    assert.equal(c.score, 50);
    assert.ok(c.dash(g, 0, 0));
    assert.ok(!c.dash(g, 0, 0));
    frames(fps / 10);
    g.action("Space");
    frames(fps / 10);
    assert.equal(a.hp, 75);
    assert.ok(g.y > 0);
    g.action("Digit3");
    r.down(g);
    r.down(g);
    frames(fps / 5);
    assert.ok(Math.abs(a.pos.x - g.x - 4) < 1e-6);
    assert.ok(g.shift > 0 && c.queued);
    assert.equal(a.hp, 75);
    assert.ok(a.disabled > a.stagger);
    for (let i = 0; i < 80 && !c.slammed; i++) tick();
    assert.ok(c.slammed);
    assert.ok(g.y > 0);
    assert.equal(a.hp, 75);
    assert.ok(g.vy <= -12);
    g.action("Digit2");
    assert.equal(g.shift, 0);
    for (let i = 0; i < 60 && c.slammed; i++) tick();
    assert.equal(a.hp, 0);
    assert.equal(b.hp, 100);
    assert.equal(c.score, 700);
    g.action("hit");
    assert.equal(g.attack, 0);
    frames(fps / 5);
    assert.equal(b.hp, 65);
    assert.ok(b.stagger > p.time);
    assert.equal(c.count, 3);
    frames(fps / 5);
    g.yaw = Math.PI;
    g.action("hit");
    frames(fps / 2);
    assert.equal(p.mode, "win");
    assert.equal(c.score, 1175);
    assert.equal(c.best, 4);
    assert.equal(p.won, false);
    assert.deepEqual(p.records, [0, 1175]);
    assert.equal(g.events.filter((e) => e === "slam").length, 1);
  });
test("outside battle, while aiming or occupied, and off the floor, dash is unavailable", () => {
  const { g, c, p } = setup();
  assert.ok(!c.dash(g, 0, 0, true));
  g.y = 1;
  assert.ok(!c.dash(g, 0, 0));
  g.y = 0;
  g.x = 20;
  assert.ok(!c.dash(g, 0, 0));
  g.x = 37;
  p.finish("loss");
  assert.ok(!c.dash(g, 0, 0));
});
test("dash stops at walls, crate, pipe and boundary; direction is locked and cooldown applies", () => {
  for (const [x, z, limit] of [
    [37, 5, 34.36],
    [38, 18, 34.96],
    [33, 17, 29.86],
    [24, 14, 22.36],
  ]) {
    const { g, c, tick } = setup();
    g.x = x;
    g.z = z;
    assert.ok(c.dash(g, 0, -1));
    g.yaw = 0;
    tick(32);
    assert.ok(Math.abs(g.x - limit) < 0.001, g.x + " vs " + limit);
    assert.equal(c.score, 0);
    assert.equal(c.dash(g, 0, 0), false);
    tick(210);
    assert.ok(c.dash(g, 0, 0));
  }
});
test("one robot hit and no pushing through another or through a wall", () => {
  const { g, c, a, b, tick } = setup();
  place(b, 43.75, 12);
  c.dash(g, 0, 0);
  tick(23);
  g.action("Space");
  g.action("Digit3");
  g.action("hit");
  tick(45);
  assert.equal(a.hp, 75);
  assert.equal(b.hp, 100);
  assert.ok(a.pos.x <= b.pos.x - 1.56);
  assert.equal(g.form, 1);
  assert.equal(g.msg, "space");
  assert.equal(c.slamReady, 0);
  const u = setup();
  u.g.x = 48;
  place(u.a, 52, 12);
  u.c.dash(u.g, 0, 0);
  u.tick(50);
  assert.ok(u.a.pos.x <= 54 - 0.78);
});
test("jump buffer expires on miss or early press and is discarded on pause", () => {
  for (const cancel of [false, true]) {
    const { c, g, tick } = setup();
    c.dash(g, 0, 0);
    if (cancel) tick(15);
    g.action("Space");
    if (cancel) c.cancelInput();
    tick(26);
    assert.equal(g.y, 0);
  }
});
test("low overhead and blocked recheck preserve body, velocity, and cooldown", () => {
  const { g, c, tick } = setup();
  // Controlled low ceiling in the existing static collision list.
  const geometry = g.blocks;
  Object.defineProperty(g, "blocks", { get: () => geometry });
  const ceiling = [37, 3.2, 12, 4, 1, 4];
  geometry.push(ceiling);
  g.action("Space");
  tick(3);
  const vy = g.vy;
  g.action("Digit3");
  assert.equal(g.shift, 0);
  assert.equal(g.vy, vy);
  assert.equal(g.msg, "space");
  geometry.pop();
  g.action("Digit3");
  g.action("hit");
  tick(30);
  geometry.push(ceiling);
  tick(6);
  assert.equal(g.form, 1);
  assert.equal(g.vy, vy);
  assert.equal(c.queued, false);
  assert.equal(c.slamReady, 0);
  assert.equal(g.changes, 0);
});
test("fastest jump/shift, menu cancellation and ordinary landing have no implicit attack", () => {
  for (const queued of [false, true]) {
    const { g, c, a, tick } = setup();
    g.action("Space");
    g.action("Digit3");
    if (queued) g.action("hit");
    tick(12);
    assert.equal(c.queued, queued);
    c.cancelInput();
    tick(150);
    assert.equal(g.form, 2);
    assert.equal(g.y, 0);
    assert.equal(a.hp, 100);
    assert.equal(c.slamReady, 0);
  }
});
test("holding charge on shift drops stone without slam or throw", () => {
  const { g, r, c, tick } = setup();
  r.use(g, r.stones[0]);
  r.down(g);
  tick(15);
  g.action("Space");
  tick(4);
  g.action("Digit3");
  r.drop(g);
  r.cancel();
  r.up(g, new V(), new V(1, 0, 0));
  tick(140);
  assert.equal(r.sequence, 0);
  assert.equal(c.slamReady, 0);
  assert.equal(g.attack, 0);
  assert.equal(g.form, 2);
});

test("5/5.1/8/8.1 metre boundaries, no double hit, occlusion and elevation", () => {
  for (const [distance, damage] of [
    [5, 75],
    [5.1, 35],
    [8, 35],
    [8.1, 0],
  ]) {
    const { g, a, b, c, tick } = setup();
    place(b, 50, 17);
    place(a, g.x + distance, g.z);
    c.slammed = true;
    c.land(g);
    assert.equal(a.hp, distance <= 5 ? 25 : 100);
    tick(35);
    assert.equal(a.hp, 100 - damage);
    c.land(g);
    tick(20);
    assert.equal(a.hp, 100 - damage);
    assert.equal(c.count, damage ? 1 : 0);
    assert.equal(c.score, damage ? 200 : 0);
  }
  const { p, g, a, b, c, tick } = setup();
  p.resize(2);
  g.z = 18;
  place(a, 31, 18);
  place(b, 41, 18, 2);
  c.slammed = true;
  c.land(g);
  tick(36);
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 100);
  assert.equal(c.score, 0);
});
test("swept front catches a moving target, stun cancels warning but leaves issued projectile and disable timer", () => {
  const { p, g, a, b, c, tick } = setup();
  place(a, 44, 12);
  b.disabled = p.time + 5;
  p.shots.push({ p: new V(23, 2, 4), v: new V(2, 0, 0) });
  c.slammed = true;
  c.land(g);
  tick(17);
  a.fireAt = b.fireAt = p.time + 0.5;
  place(a, 42.8, 12);
  tick(4);
  assert.equal(a.hp, 65);
  assert.equal(a.fireAt, 0);
  assert.equal(b.hp, 100);
  assert.ok(b.fireAt > 0);
  tick(3);
  assert.equal(b.hp, 65);
  assert.equal(b.fireAt, 0);
  assert.equal(b.disabled, 7);
  assert.equal(p.shots.length, 1);
  assert.equal(c.score, 200);
});
test("slam cooldown, ground punch and one vertical hold per jump", () => {
  const { p, g, c, tick } = setup();
  g.action("Space");
  tick(8);
  g.action("Digit3");
  tick(36);
  assert.ok(c.usedHold);
  const vy = g.vy;
  g.action("Digit2");
  tick(10);
  assert.ok(g.vy < vy);
  tick(26);
  g.action("Digit3");
  tick(5);
  assert.ok(g.vy < 0 || g.y === 0);
  tick(100);
  g.action("Space");
  tick(9);
  g.action("hit");
  tick(70);
  assert.equal(g.events.filter((e) => e === "slam").length, 1);
  assert.ok(c.slamReady > p.time);
  g.action("Space");
  tick(8);
  g.action("hit");
  assert.equal(c.slammed, false);
  assert.equal(g.attack, 0);
  tick(120);
  g.action("hit");
  assert.ok(g.attack > 0);
});
test("exact connection window and simultaneous damage-before-new-score ordering", () => {
  for (const delay of [2.99, 3]) {
    const c = new Combo();
    c.credit(c.action("punch"));
    c.settle(2);
    c.credit(c.action("dash"));
    c.settle(2 + delay);
    assert.equal(c.count, delay < 3 ? 2 : 1);
    assert.equal(c.score, delay < 3 ? 200 : 150);
  }
  const { g, p, c, a, b, tick } = setup();
  p.disable(a, g);
  tick();
  const action = c.action("punch");
  p.hurt(a, 20, g, action);
  p.hurt(b, 20, g, action);
  p.hurt(a, 20, g, action);
  p.shots.push({ p: new V(g.x + 0.4, 1, g.z), v: new V(-15, 0, 0) });
  tick();
  assert.equal(p.hp, 85);
  assert.equal(c.score, 100);
  assert.equal(c.count, 1);
  assert.equal(a.hp, 80);
  p.shots.push({ p: new V(g.x + 0.4, 1, g.z), v: new V(-15, 0, 0) });
  tick();
  assert.equal(c.count, 1);
  const until = c.until;
  assert.ok(!p.disable(a, g));
  tick();
  assert.equal(c.until, until);
});
test("two kills, one punch; real vs practice scores and five alternating restarts", () => {
  const { g, p, c, a, b, r, tick } = setup();
  place(b, 42, 14);
  g.form = g.target = 2;
  g.action("hit");
  tick(40);
  assert.equal(c.score, 350);
  assert.equal(c.count, 1);
  assert.deepEqual(p.records, [0, 350]);
  r.cells = 0;
  r.regen = 1.3;
  for (let i = 0; i < 5; i++) {
    p.start(g, true, i % 2 === 1);
    assert.ok(
      !p.combo.wave && !p.combo.queued && !p.combo.score && !p.combo.count,
    );
    assert.ok(p.bots.every((b) => !b.stagger && b.hp === 100));
    assert.equal(r.cells, 0);
    assert.equal(r.regen, 1.3);
    assert.deepEqual(p.records, [0, 350]);
    p.finish("loss");
  }
});
