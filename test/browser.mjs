import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on("console", (msg) => {
    if (
      msg.text().startsWith("[i18n]") ||
      msg.text().startsWith("VFX") ||
      msg.type() === "error"
    )
      errors.push(msg.text());
  });
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await p.addInitScript(() => {
    window.persistentSounds = new Set();
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.persistentSounds.add(this);
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      window.persistentSounds.delete(this);
      return stop.apply(this, args);
    };
    let next, now;
    // Pointer-lock resume and synthetic rAF must share one clock even on slow GPUs.
    const wallClock = performance.now.bind(performance);
    performance.now = () => now ?? wallClock();
    window.requestAnimationFrame = (cb) => {
      next = cb;
      return 1;
    };
    window.advance = (n) => {
      window.trace?.push(["frame", n, window.chunk ?? 10]);
      now ??= performance.now();
      while (n > 0) {
        const ticks = Math.min(window.chunk ?? 10, n);
        now += (ticks * 1000) / 120;
        next(now);
        n -= ticks;
      }
    };
  });
  if (process.env.TRACE)
    await p.addInitScript(() => {
      window.trace = [];
      const record = (...e) => window.trace.push(e);
      window.addEventListener(
        "click",
        (e) => {
          if (!e.isTrusted) return;
          const id = e.target.closest("button")?.id;
          if (id && ["play", "nextStage", "en", "ko"].includes(id))
            record("click", id);
        },
        true,
      );
      for (const type of [
        "keydown",
        "keyup",
        "mousedown",
        "mouseup",
        "mousemove",
      ])
        window.addEventListener(
          type,
          (e) => {
            if (!document.querySelector("main")?.hidden) return;
            if (type === "mousemove" && e.isTrusted) return;
            record(type, e.code ?? e.button, e.movementX, e.movementY);
          },
          true,
        );
    });
  await p.goto("http://127.0.0.1:5173");
  const run = (n) => p.evaluate((n) => window.advance(n), n);
  const press = async (k, n = 1) => {
    await p.keyboard.press(k);
    await run(n);
  };
  const walk = async (k, n) => {
    await p.keyboard.down(k);
    await run(n);
    await p.keyboard.up(k);
  };
  const click = async () => {
    await p.locator("#play").click({ force: true });
    await p.waitForFunction(
      () =>
        !!document.pointerLockElement && document.querySelector("main").hidden,
      null,
      {
        polling: 50,
      },
    );
    await run(2);
  };
  const punch = async () => {
    await p.mouse.down();
    await p.mouse.up();
    await run(80);
  };
  const read = () => p.locator("body").innerText();
  await run(1);
  if (process.env.PRESET) {
    await p.locator("#settings").click({ force: true });
    const [tier, reduce] = process.env.PRESET.split("+");
    for (let i = 0; i < { low: 2, medium: 0, high: 1 }[tier]; i++)
      await p.locator("#quality").click({ force: true });
    if (reduce) await p.locator("#reduced").click({ force: true });
    await p.keyboard.press("Escape");
    await run(1);
  }
  if (process.env.ATLAS) {
    await p.evaluate(() =>
      localStorage.setItem(
        "size-breaker.cores",
        JSON.stringify({
          version: 1,
          earned: ["gate_escape"],
          bought: [],
          completed: ["gate_07", "prism_lab", "ironworks", "skyline_link"],
        }),
      ),
    );
    await p.reload();
    await run(1);
    if (process.env.KO) await p.locator("#ko").click({ force: true });
    const { runAtlas } = await import("./atlas.mjs");
    await runAtlas({ p, run, walk, press, click, punch, read }, "#continue");
  } else {
    if (process.env.CITY) {
      await p.locator("#campaign").click({ force: true });
      assert.equal(await p.locator(".route button").count(), 5);
      await p.locator('[data-stage="atlas_07"]').click({ force: true });
      assert.equal(await p.locator("#launch").isDisabled(), true);
      await press("Escape");
    }
    await click();
    await press("3", 40);
    await walk("w", 140);
    await punch();
    assert.match(await read(), /Locked/);
    await press("Escape");
    await p.locator("#ko").click({ force: true });
    await click();
    for (let i = 0; i < 3; i++) await press("r");
    if (process.env.RANGE) {
      await p.setViewportSize({ width: 1920, height: 1080 });
      await p.evaluate(async () => {
        const source = (name) =>
          performance
            .getEntriesByType("resource")
            .find((e) => e.name.includes("/" + name + ".ts")).name;
        const { Range } = await import(source("range"));
        const render = await import(source("training"));
        const tick = Range.prototype.tick;
        Range.prototype.tick = function (g) {
          window.r = this;
          window.g = g;
          tick.call(this, g);
        };
        window.predict = () => render.prediction;
      });
      if (process.env.COMBO) {
        const { runCombo } = await import("./breaker.mjs");
        await runCombo({ p, run, press, walk, click, read, punch });
      }
      if (process.env.PATROL) {
        const { runPatrol } = await import("./combat.mjs");
        await runPatrol({ p, run, press, walk, click, read, punch });
        {
          console.log("combat errors", errors);
          assert.deepEqual(errors, []);
        }
      }
      if (process.env.CHAIN) {
        const { runChain } = await import("./yard.mjs");
        await runChain({ p, run, press, walk, click, read });
      }
      if (process.env.RING) {
        const right = { button: "right" };
        const aim = (movementY) =>
          p.evaluate(
            (movementY) =>
              document.dispatchEvent(
                new MouseEvent("mousemove", { movementY }),
              ),
            movementY,
          );
        const inspect = () =>
          p.evaluate(() => ({
            level: g.level,
            cells: r.cells,
            held: r.held?.id,
            broken: g.broken,
            hit: r.first,
            stones: r.stones.length,
          }));
        if (process.env.RANGE === "30") {
          await press("Escape");
          await p.locator("#en").click({ force: true });
          await click();
        }
        await walk("s", 131);
        await walk("a", 261);
        await p.mouse.down(right);
        await run(65);
        await p.keyboard.down("q");
        await p.keyboard.down("q");
        await run(4);
        await p.keyboard.up("q");
        assert.equal((await inspect()).level, 1, await read());
        await p.mouse.up(right);
        await walk("d", 99);
        await walk("w", 109);
        await press("e");
        assert.notEqual((await inspect()).held, undefined);
        await walk("s", 109);
        await walk("a", 99);
        await aim(-120);
        await p.mouse.down(right);
        await p.mouse.down();
        await run(112);
        if (process.env.SCREEN) await p.screenshot({ path: ".qa/ring.jpg" });
        await p.mouse.up();
        await p.mouse.up(right);
        await p.evaluate(
          (fps) => (window.chunk = 120 / fps),
          Number(process.env.RANGE),
        );
        await run(58);
        console.log(await read());
        const beforePause = await p.evaluate(() => [
          g.time,
          r.regen,
          r.current(g).age,
        ]);
        await press("Escape");
        await run(400);
        assert.deepEqual(
          await p.evaluate(() => [g.time, r.regen, r.current(g).age]),
          beforePause,
        );
        await click();
        assert.ok(
          Math.abs((await p.evaluate(() => r.current(g).age)) - 0.5) < 0.01,
        );
        await press("f");
        await run(72);
        console.log("ring", await inspect());
        assert.equal((await inspect()).broken, true);
        await p.evaluate(() => (window.chunk = 10));
        if (process.env.RANGE === "30") {
          await press("Escape");
          await p.locator("#ko").click({ force: true });
          await click();
        }
        if (process.env.RANGE === "60") {
          await aim(120);
          await walk("d", 261);
          await walk("w", 131);
          await run(650);
        } else
          for (let i = 0; i < 3; i++) {
            await press("r");
            assert.deepEqual(await inspect(), {
              cells: 2,
              level: 2,
              held: undefined,
              broken: false,
              hit: null,
              stones: 3,
            });
          }
      }
      await walk("s", 22);
      await walk("a", 162);
      if (process.env.RANGE === "30") {
        // Try a blocked release at the gate, then shrink while charging.
        await press("e");
        await walk("d", 162);
        await walk("w", 365);
        await p.mouse.down();
        await run(30);
        await p.mouse.up();
        await run(2);
        assert.match(await read(), /앞 공간이 좁습니다/);
        await p.mouse.down();
        await run(18);
        await press("1", 42);
        await p.mouse.up();
        assert.ok(
          await p.evaluate(
            () =>
              !r.held &&
              !r.airborne.length &&
              r.charge === null &&
              g.form === 0,
          ),
        );
        await press("r");
        await walk("s", 22);
        await walk("a", 162);
        // Three quick misses, one return timer per stone.
        for (let i = 0; i < 3; i++) {
          await press("e");
          await p.mouse.down();
          await p.mouse.up();
          await run(4);
        }
        assert.equal(await p.evaluate(() => r.sequence), 3);
        await run(1050);
        assert.ok(
          await p.evaluate(() => r.stones.every((s) => s.state === "ready")),
        );
      }
      await press("e");
      await p.mouse.down();
      await run(48);
      await press("Escape");
      await click();
      assert.equal(
        await p.evaluate(() => !!window.r.held && window.r.charge === null),
        true,
      );
      await press("e");
      await press("e");
      let x = 0,
        y = 0;
      for (const [mx, my, id] of [
        [-35, -52, -1],
        [-245, -12, 0],
        [80, -46, 1],
        [-35, -88, 2],
      ]) {
        if (!(await p.evaluate(() => !!window.r.held))) await press("e");
        await p.evaluate(
          ([movementX, movementY]) =>
            document.dispatchEvent(
              new MouseEvent("mousemove", { movementX, movementY }),
            ),
          [mx - x, my - y],
        );
        x = mx;
        y = my;
        await p.mouse.down({ button: "right" });
        await p.mouse.down();
        await run(112);
        const predicted = await p.evaluate(() => window.predict());

        assert.equal(predicted?.id, id);
        if (id === -1) assert.ok(Math.abs(predicted.p.z - 5.715) < 0.01);
        if (id === 2 && process.env.SCREEN)
          await p.screenshot({ path: ".qa/aim.jpg" });
        await p.mouse.up();
        await p.mouse.up({ button: "right" });

        await p.evaluate(
          (fps) => (window.chunk = 120 / fps),
          Number(process.env.RANGE),
        );
        await run(120);
        await p.evaluate(() => (window.chunk = 10));
        const actual = await p.evaluate(() => window.r.first);
        const error = Math.hypot(
          ...["x", "y", "z"].map((k) => predicted.p[k] - actual.p[k]),
        );
        console.log("hit", actual.id, "error", error);
        assert.equal(actual.id, id);
        assert.ok(error <= 0.1);
        if (id === -1) await run(780);
      }
      assert.match(await read(), /3\/3/);
      await p.evaluate(
        ([movementX, movementY]) =>
          document.dispatchEvent(
            new MouseEvent("mousemove", { movementX, movementY }),
          ),
        [-x, -y],
      );
      await walk("d", 162);
      await walk("w", 22);
    }
    await walk("d", 196);
    await walk("w", 340);
    await press("1", 41);
    await walk("w", 126);
    for (const key of ["2", "3"]) {
      await press(key);
      assert.match(await read(), /더 넓은/);
    }
    await walk("w", 226);
    await press("2", 43);
    await press("e");
    assert.match(await read(), /0\/2/);
    await walk("a", 196);
    await walk("w", 70);
    await press("3", 41);
    await p.evaluate(() =>
      document.dispatchEvent(new MouseEvent("mousemove", { movementX: 1309 })),
    );
    await punch();
    assert.match(await read(), /1\/2/);
    await punch();
    if (process.env.DISTRICT && process.env.RANGE) {
      const { runDistrict } = await import("./district.mjs");
      await runDistrict({ p, walk, run, press, read, punch, click });
    } else await walk("w", 326);
    if (process.env.RING && process.env.RANGE === "60")
      assert.match(await read(), /고리 너머 · 성공/);
    if (process.env.CHAIN && process.env.RANGE === "60")
      assert.match(await read(), /연쇄 파괴 · 성공/);
    if (process.env.PATROL && process.env.RANGE === "60")
      assert.match(await read(), /경비 구역 · 성공/);
    assert.match(await read(), /탈출 성공/);
    console.log(await read());
    if (process.env.CITY) {
      const { runCity } = await import("./city.mjs");
      await runCity({ p, press, run, walk, punch, click, read });
    } else {
      await click();
      assert.match(await read(), /정비구/);
      if (process.env.CHAIN && process.env.RANGE)
        assert.equal(await p.evaluate(() => g.chain.won), false);
      assert.equal(await p.evaluate(() => window.persistentSounds.size), 4);
      if (process.env.LAB && process.env.GRID && process.env.RANGE === "60") {
        const { runLab } = await import("./lab.mjs");
        await runLab({ p, press, run, walk, click, read });
      }
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
