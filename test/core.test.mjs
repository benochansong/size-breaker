import assert from "node:assert/strict";
import test from "node:test";
import { Cores, skills, goals, issue, stats } from "../cores.ts";
import { Game, dt } from "../game.ts";
import { Range } from "../range.ts";
import { Vector3 as V } from "three";

function memory(raw = null) {
  return {
    raw,
    getItem() {
      return this.raw;
    },
    setItem(k, v) {
      this.raw = v;
    },
  };
}
function setup(n = 3, enhanced = false) {
  const c = new Cores();
  c.earned = new Set(goals.slice(0, n));
  if (enhanced) c.apply(new Set(skills));
  const g = new Game(c),
    r = new Range(),
    p = g.patrol;
  r.configure(g, true);
  p.start(g, true);
  p.time = 3;
  g.form = g.target = 0;
  g.x = 37;
  g.z = 12;
  const [a, b] = p.bots;
  const tick = (n = 1) => {
    while (n--) {
      g.tick();
      r.tick(g);
      p.tick(g, dt);
      c.record(g, r);
    }
  };
  return { g, p, a, b, r, c, tick };
}
function place(b, x, z) {
  b.pos.set(x, 0, z);
  b.hull[0] = x;
  b.hull[2] = z;
  b.stagger = 50;
}
test("unique awards, concurrent goals, permanent unlock, all nine skills budget", () => {
  const m = memory(),
    c = new Cores(m),
    g = new Game(c),
    r = new Range();
  assert.equal(c.balance, 0);
  g.broken = true;
  for (let i = 0; i < 3; i++) c.record(g, r);
  assert.equal(c.balance, 1);
  assert.equal(c.unlocked, false);
  r.scored = new Set([0, 1, 2]);
  g.chain.won = true;
  assert.equal(c.record(g, r).length, 2);
  assert.ok(c.unlocked);
  for (const purchase of [["A1", "A2"], ["A1", "B1", "C1"], []]) {
    const ids = new Set(purchase);
    assert.ok(c.apply(ids));
    assert.ok(c.apply(ids));
    assert.equal(c.balance, ids.size ? 0 : 3);
    assert.ok(new Cores(m).unlocked);
    assert.deepEqual(
      [stats(ids).capacity, stats(ids).interval],
      [ids.size ? 3 : 2, ids.has("A2") ? 2 : 3],
    );
  }
  assert.equal(issue(new Set(["A2"]), 3), "requires");
  assert.equal(issue(new Set(skills), 3), "shortage");
  c.earned = new Set(goals);
  assert.ok(c.apply(new Set(skills)));
  assert.equal(new Cores(m).balance, 0);
});
test("preserve damaged or future storage; recover invalid purchases and blocked storage", () => {
  for (const raw of [
    "{",
    "null",
    '{"version":9}',
    '{"version":1,"earned":"bad"}',
  ]) {
    const m = memory(raw),
      c = new Cores(m);
    c.save();
    assert.ok(c.session);
    assert.equal(m.raw, raw);
  }
  for (const bought of [["C2"], ["A1", "A2"], ["X"]]) {
    const c = new Cores(
      memory(
        JSON.stringify({
          version: 1,
          earned: [goals[1], goals[1], "xxx"],
          bought,
        }),
      ),
    );
    assert.equal(c.balance, 1);
    assert.equal(c.bought.size, 0);
  }
  const m = memory();
  m.setItem = () => {
    throw Error();
  };
  const c = new Cores(m);
  c.earned.add(goals[1]);
  c.save();
  assert.ok(c.session);
  assert.equal(c.balance, 1);
  m.getItem = () => {
    throw Error();
  };
  assert.ok(new Cores(m).session);
});
test("no free cells from purchase and respec, preserve progress", () => {
  const { r, g, tick } = setup();
  g.buffs = stats(new Set(["A1"]));
  r.configure(g);
  assert.equal(r.cells, 2);
  tick(180);
  g.buffs = stats(new Set(["A1", "A2"]));
  r.configure(g);
  assert.ok(Math.abs(r.regen - 1) < 1e-6);
  tick(119);
  assert.equal(r.cells, 2);
  tick();
  assert.equal(r.cells, 3);
  g.buffs = stats(new Set());
  r.configure(g);
  assert.equal(r.cells, 2);
});
for (const upgraded of [false, true])
  test("measured skills " + upgraded, () => {
    const { a, b, g, p, tick } = setup(9, upgraded);
    place(a, 37, 10);
    place(b, 50, 20);
    a.yaw = 0;
    a.stagger = 0;
    let frames = 0;
    while (a.state !== "TRACK" && frames < 160) {
      tick();
      frames++;
    }
    assert.equal(frames, upgraded ? 144 : 96);
    place(a, 37, 8);
    g.form = g.target = 2;
    g.y = 1;
    const start = p.time;
    g.action("hit");
    tick(15);
    assert.equal(+(p.combo.slamReady - start).toFixed(2), upgraded ? 3 : 4);
    assert.equal(
      +(p.combo.recover - p.combo.impactTime).toFixed(2),
      upgraded ? 0.2 : 0.35,
    );
    p.finish("left");
    p.leave(g);
    g.stage = 2;
    p.enter(g);
    g.x = 51;
    g.z = -15.3;
    g.form = g.target = 0;
    p.time = 9;
    for (let i = 0; i < 120; i++) {
      g.tick(0, 1);
      p.tick(g, dt);
    }
    console.log("measured", frames / 120, g.z + 15.3, g.buffs);
    assert.equal(+(g.z + 15.3).toFixed(2), upgraded ? 0.02 : 0.35);
  });
test("burst once, two robots, original shots, stun, score and no duplicate", () => {
  const { a, b, g, p, tick } = setup();
  place(a, 41, 12);
  place(b, 37, 18);
  a.fireAt = b.fireAt = 5;
  a.disabled = 9;
  p.shots.push({ p: new V(25, 1, 13), v: new V(1, 0, 0) });
  g.action("KeyG");
  tick(470);
  g.action("Digit3");
  g.action("Digit3");
  tick(36);
  assert.deepEqual(
    [
      a.hp,
      b.hp,
      p.combo.score,
      p.combo.count,
      a.disabled,
      a.fireAt,
      p.shots.length,
    ],
    [60, 60, 200, 1, 9, 0, 1],
  );
  assert.equal(+(a.stagger - p.burst.flash).toFixed(2), 1.5);
  assert.ok(p.burst.used);
  g.action("Digit1");
  tick(36);
  g.action("KeyG");
  assert.equal(p.burst.until, 0);
  p.finish("loss");
  p.start(g, true);
  assert.ok(p.burst.unlocked && !p.burst.used);
});
test("occlusion, out of range and no-hit consumption", () => {
  const { g, a, b, p, tick } = setup();
  g.x = 31;
  g.z = 8.8;
  place(a, 31, 2);
  place(b, 39, 9);
  g.action("KeyG");
  g.action("Digit3");
  tick(36);
  assert.deepEqual(
    [a.hp, b.hp, p.combo.count, p.combo.score, p.burst.used],
    [100, 100, 0, 0, true],
  );
});
test("ceiling, cancel, jump, timeout, failed final fit", () => {
  const { g, a, p, tick } = setup();
  g.x = 28;
  g.z = 17;
  g.action("KeyG");
  assert.equal(p.burst.until, 0);
  g.x = 30;
  g.action("KeyG");
  g.action("Digit3");
  assert.ok(p.burst.until && !g.shift);
  g.action("KeyG");
  assert.equal(p.burst.until, 0);
  g.x = 37;
  g.z = 12;
  g.action("KeyG");
  tick(480);
  assert.equal(p.burst.until, 0);
  g.action("KeyG");
  g.action("Space");
  assert.equal(p.burst.until, 0);
  tick(30);
  place(a, 42, 12);
  g.action("KeyG");
  g.action("Digit3");
  tick(30);
  place(a, 39, 12);
  tick(6);
  assert.equal(g.form, 0);
  assert.ok(!p.burst.used && p.burst.until);
});
test("mid-fight unlock only applies on new attempt, not practice", () => {
  const { p, g, c, tick } = setup(2);
  g.broken = true;
  tick();
  assert.ok(c.unlocked && !p.burst.unlocked);
  p.finish("loss");
  p.start(g, true, true);
  assert.ok(!p.burst.unlocked);
  p.finish("win");
  assert.equal(p.won, false);
  p.start(g, true, false);
  assert.ok(p.burst.unlocked);
});
test("burst kill credits both bonuses but no environmental kill; circuit and Q clocks survive", () => {
  const { g, p, a, b, c, tick } = setup();
  p.finish("left");
  p.leave(g);
  g.stage = 2;
  p.enter(g);
  p.time = 4;
  g.form = g.target = 0;
  g.x = 55;
  g.z = -36;
  const [left, right] = p.bots;
  place(left, 51, -36);
  place(right, 61, -36);
  p.grid.choice = "drive";
  p.grid.until = 19;
  left.hp = right.hp = 40;
  left.disabled = 8;
  g.action("KeyG");
  g.action("Digit3");
  tick(36);
  assert.deepEqual(
    [
      p.kills,
      p.combo.count,
      p.combo.score,
      p.district.kills.length,
      p.grid.until,
    ],
    [2, 1, 400, 0, 19],
  );
  assert.ok(!c.earned.has("environment_ko"));
});
test("upgrades keep laser bonus and override duration independent of burst", () => {
  const { g, p, tick } = setup(9, true);
  p.finish("left");
  p.leave(g);
  g.stage = 2;
  p.enter(g);
  p.time = 9;
  g.form = g.target = 0;
  g.x = 51.09;
  g.z = -18.55;
  p.grid.passed = [true, true];
  p.grid.use(g);
  tick(72);
  assert.ok(p.grid.bonus);
  assert.equal(p.grid.until - p.time, 15);
  g.action("KeyG");
  assert.equal(p.burst.until, 0);
  g.x = 55;
  g.z = -36;
  const [left, right] = p.bots;
  place(left, 51, -36);
  place(right, 61, -36);
  left.stagger = right.stagger = 0;
  p.disable(left, g);
  const until = left.disabled;
  g.action("KeyG");
  g.action("Digit3");
  tick(36);
  assert.equal(left.disabled, until);
  assert.equal(p.circuit, "drive");
  const at = left.pos.clone();
  tick(225);
  assert.ok(left.pos.equals(at));
  assert.ok(!left.stagger);
});
test("returning to dock cannot convert a district streak into the patrol award", () => {
  const { p, g, c, r } = setup(0);
  p.finish("left");
  p.leave(g);
  g.stage = 2;
  p.enter(g);
  p.combo.best = 4;
  assert.deepEqual(c.record(g, r), []);
  p.finish("left");
  p.leave(g);
  assert.deepEqual(c.record(g, r), []);
  p.start(g, true, true);
  p.combo.best = 4;
  p.finish("win");
  assert.deepEqual(c.record(g, r), ["combo_four"]);
});
