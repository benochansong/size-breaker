import test from "node:test";
import assert from "node:assert/strict";
import { Game, dt } from "../game.ts";
import { Range, sweep } from "../range.ts";
import { armor, hoop } from "../lane.ts";
import { Vector3 as V } from "three";
function launch() {
  const g = new Game(),
    r = new Range();
  g.x = (-261 * 5.5) / 120;
  g.z = 16 + (131 * 5.5) / 120;
  g.pitch = -0.353;
  r.glove(g, "KeyQ", true);
  r.use(g, r.stones[0]);
  r.charge = 0.85;
  const look = new V(0, -Math.sin(g.pitch), -Math.cos(g.pitch));
  const origin = new V(g.x + 0.59, 1.593, g.z).addScaledVector(look, -1.848);
  r.up(g, origin, look);
  return { g, r, s: r.stones[0], origin, look };
}
test("only latest serial before 1.00 and before contact", () => {
  const { g, r, s, origin, look } = launch();
  g.time = 0.99;
  assert.equal(r.current(g), s);
  g.time = 1;
  assert.equal(r.current(g), undefined);
  r.use(g, r.stones[1]);
  r.up(g, origin, look);
  assert.equal(r.current(g), undefined);
  r.down(g);
  r.up(g, origin, look);
  assert.equal(r.current(g).id, 1);
  assert.equal(r.current(g).serial, 2);
  r.stones[1].thrown = null;
  g.time = 0.5;
  assert.equal(r.current(g), undefined);
  r.home(r.stones[1], g);
  r.use(g, r.stones[1]);
  r.down(g);
  r.up(g, origin, look);
  assert.equal(r.current(g).serial, 3);
});
test("air priority, space denial and invariant position/velocity", () => {
  const { r, g, s } = launch();
  r.glove(g, "KeyF", true);
  assert.equal(g.level, 1);
  assert.equal(s.r, 0.1);
  assert.equal(r.cells, 1);
  for (let i = 0; i < 60; i++) {
    g.tick();
    r.tick(g);
  }
  const p = s.p.clone(),
    v = s.v.clone();
  r.glove(g, "KeyF", true);
  assert.equal(s.r, 1.2);
  assert.equal(r.cells, 0);
  assert.ok(p.equals(s.p) && v.equals(s.v));
  assert.equal(r.current(g), undefined);
  for (let i = 0; i < 60; i++) {
    g.tick();
    r.tick(g);
  }
  assert.equal(r.cells, 0);
  assert.equal(s.r, 0.1);
  assert.equal(s.thrown, null);
  assert.equal(g.hits, 0);
  assert.equal(g.stage, 0);
});
test("sequential recharge, crate support and overlap", () => {
  const r = new Range(),
    g = new Game();
  const go = (n) => {
    while (n--) {
      g.tick();
      r.tick(g);
    }
  };
  g.x = hoop.x;
  g.z = 18;
  g.y = 3;
  r.glove(g, "KeyQ", true);
  assert.equal(r.cells, 2);
  g.z = 22;
  g.y = 0;
  r.glove(g, "KeyQ", true);
  go(120);
  g.z = 19.3;
  r.glove(g, "KeyF", true);
  assert.equal(r.cells, 1);
  assert.equal(g.level, 1);
  g.z = 22;
  r.glove(g, "KeyF", true);
  go(239);
  assert.equal(r.cells, 0);
  go(1);
  assert.equal(r.cells, 1);
  go(359);
  assert.equal(r.cells, 1);
  go(1);
  assert.equal(r.cells, 2);
  const a = new V(hoop.x, 2, 22),
    b = new V(hoop.x, 2, 16);
  assert.equal(sweep(a, b, 0.1, g.blocks).object, g.crate);
  r.glove(g, "KeyQ", true);
  assert.equal(sweep(a, b, 0.1, g.blocks), null);
});
for (const fps of [30, 60])
  test("ring timing at " + fps + " fps", () => {
    for (const trigger of [24, Infinity, 60]) {
      const { r, g, s } = launch(),
        clear = [];
      const frame = 120 / fps;
      for (let i = 0; i < 120 && !r.first; i += frame) {
        if (i === trigger) r.glove(g, "KeyF", false);
        for (let n = 0; n < frame && !r.first; n++) {
          if (s.through && r.current(g) && r.clearSpace(g, s.p))
            clear.push(i + n);
          g.tick();
          r.tick(g);
        }
      }
      assert.equal(r.first.object, trigger === 24 ? "hoop" : armor);
      assert.equal(g.broken, trigger === 60);
      if (!Number.isFinite(trigger)) {
        assert.equal(g.msg, "late");
        assert.ok(clear.every((v, i) => v === clear[0] + i));
        const span = (clear.at(-1) - clear[0]) * dt;
        console.log("valid", clear[0] * dt, clear.at(-1) * dt, "span", span);
        assert.ok(span >= 0.3);
      }
    }
  });
