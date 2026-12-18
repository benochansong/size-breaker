import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const suite = process.env.SHOTS ?? "after";
const dir = ".qa/" + suite;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
    errors = [];
  p.on("console", (m) => {
    if (m.type() === "error" || m.text().startsWith("VFX"))
      errors.push(m.text());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let frame,
      now = 0;
    window.registrations = 0;
    window.contextCount = 0;
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (...args) {
      if (this === window || this === document) window.registrations++;
      return add.apply(this, args);
    };
    window.AudioContext = class extends AudioContext {
      constructor(...args) {
        super(...args);
        window.contextCount++;
      }
    };
    window.raf = requestAnimationFrame.bind(window);
    window.clock = performance.now.bind(performance);
    performance.now = () => now;
    window.requestAnimationFrame = (cb) => {
      frame = cb;
      return 1;
    };
    window.go = (n) => {
      while (n > 0) {
        const ticks = Math.min(10, n);
        frame((now += (ticks * 1000) / 120));
        n -= ticks;
      }
    };
  });
  await p.goto("http://127.0.0.1:5173");
  console.log(
    await p.evaluate(async () => {
      const src = (k) =>
        performance
          .getEntriesByType("resource")
          .find((e) => e.name.includes("/" + k + ".ts")).name;
      const { Range } = await import(src("range")),
        { Mission } = await import(src("mission"));
      window.Mission = Mission;
      const tick = Range.prototype.tick;
      Range.prototype.tick = function (g) {
        window.g = g;
        window.r = this;
        tick.call(this, g);
      };
      const { renderer, cam } = await import(src("world"));
      window.sound = (await import(src("main"))).audio;
      window.renderer = renderer;
      window.cam = cam;
      go(1);
      const gl = renderer.getContext();
      return [
        navigator.userAgent,
        gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        ),
      ];
    }),
  );
  await p.locator("#play").click({ force: true });
  await p.waitForFunction(() => document.pointerLockElement, null, {
    polling: 50,
  });
  if (process.env.CARDS) {
    await p.setViewportSize({ width: 800, height: 450 });
    await p.addStyleTag({
      content: "#hud,#reward,#session,.bot{display:none!important}",
    });
  }
  const shot = async (name) => {
    await p.screenshot({
      path: dir + "/" + name + ".jpg",
      quality: process.env.CARDS ? 82 : 93,
    });
    console.log(
      name,
      await p.evaluate(() => [
        cam.position.toArray(),
        renderer.info.render.calls,
      ]),
    );
  };
  const reset = async (id = "") => {
    await p.evaluate(() => {
      if (window.g) g.mission = undefined;
    });
    await p.keyboard.press("r");
    await p.evaluate((id) => {
      go(3);
      if (id) new Mission(id).enter(g, r);
      go(1);
    }, id);
  };
  await reset();
  for (const [form, x, z, yaw, pitch] of [
    [0, 13.96, 7.72, -0.65, -0.22],
    [1, 11.5, 7.8, -1.13, 0.035],
    [2, 5, 12, -0.25, 0.69],
  ]) {
    await p.evaluate(
      ([form, x, z, yaw, pitch]) => {
        Object.assign(g, { form, target: form, x, z, yaw, face: yaw, pitch });
        go(4);
      },
      [form, x, z, yaw, pitch],
    );
    await shot("lift" + form);
  }
  await reset("prism_lab");
  await p.evaluate(() => {
    r.glove(g, "KeyF", true);
    g.x = 403;
    g.yaw = g.face = 0.4;
    go(12);
  });
  await shot("lab");
  await reset("ironworks");
  await p.evaluate(() => {
    go(247);
    r.use(g, r.stones[2]);
    r.charge = 0.85;
    r.up(g, cam.position, cam.getWorldDirection(cam.position.clone()));
    go(60);
    r.glove(g, "KeyF", false);
    go(2);
  });
  await shot("iron");
  await reset("skyline_link");
  await p.evaluate(() => {
    g.mission.powered = true;
    g.form = g.target = 0;
    g.z = 3.3;
    g.pitch = 0.08;
    go(2);
  });
  await shot("sky");
  await reset("atlas_07");
  await p.evaluate(() => {
    g.mission.atlas.kneel(g, "q");
    Object.assign(g, { form: 2, target: 2, x: 399, z: 8.45 });
    go(185);
  });
  await shot("armor");
  await p.evaluate(() => {
    const a = g.mission.atlas;
    g.patrol.mode = "idle";
    a.plates = 0;
    a.set("inside");
    a.cooling = 45;
    Object.assign(g, {
      form: 0,
      target: 0,
      x: 400,
      z: 0,
      yaw: Math.PI / 2,
      face: Math.PI / 2,
      pitch: 0,
      y: 0.3,
    });
    go(5);
  });
  await shot("duct");
  if (!process.env.FAST)
    for (const name of ["dock", "canopy", "boss"]) {
      await reset(name === "boss" ? "atlas_07" : "");
      console.log(
        name,
        await p.evaluate(async (name) => {
          if (name === "canopy") {
            g.stage = 2;
            g.patrol.enter(g);
            Object.assign(g, { x: 51, z: -19, yaw: 0.86, pitch: 0.06 });
          }
          const samples = [],
            calls = [],
            parts = [];
          const start = clock();
          let last = start,
            hit = -1,
            stage = -1;
          do {
            await new Promise(raf);
            const t = (clock() - start) / 1000;
            if (name === "dock" && Math.floor(t / 1.45) !== stage) {
              stage = Math.floor(t / 1.45);
              g.action(["Digit3", "Digit1", "Digit2"][stage % 3]);
            }
            if (name === "canopy" && t > 4 && hit === -1) {
              hit = t;
              const d = g.patrol.district;
              for (const k of [1, 2])
                d.damage(g, d.parts[k].box, 100, "test" + k);
            }
            g.patrol.hp = 100;
            go(Math.max(1, Math.min(10, Math.round((clock() - last) * 0.12))));
            const now = clock();
            if (t > 2) {
              samples.push(now - last);
              calls.push(renderer.info.render.calls);
              parts.push(g.chain.debris.filter((f) => f.life > 0).length);
            }
            last = now;
          } while (clock() - start < 17500);
          const pct = (a, p) =>
            a.sort((a, b) => a - b)[Math.floor(a.length * p)];
          return {
            frames: samples.length,
            median: pct(samples, 0.5),
            p95: pct(samples, 0.95),
            calls: pct(calls, 0.5),
            maxDebris: Math.max(...parts),
            end: g.patrol.district?.awning.phase,
          };
        }, name),
      );
    }
  if (process.env.STRESS) {
    const snapshot = () =>
      p.evaluate(() => [
        g.time,
        g.mission?.atlas?.mode,
        g.patrol.hp,
        JSON.stringify([...g.cores.bought]),
        JSON.stringify(Array.from(g.cores.completed)),
      ]);
    const mem = () =>
      p.evaluate(() => [
        renderer.info.memory.geometries,
        renderer.info.memory.textures,
        renderer.info.programs.length,
        window.registrations,
        window.contextCount,
        window.sound.director.mix.loops.size,
      ]);
    const sizes = [];
    await reset("atlas_07");
    await p.keyboard.press("Escape");
    const paused = await snapshot();
    await p.locator("#settings").click({ force: true });
    for (let k = 0; k < 12; k++) {
      await p.locator("#quality").click({ force: true });
      if (k % 2 === 0) await p.locator("#reduced").click({ force: true });
      await p.evaluate(() => go(50));
      assert.deepEqual(await snapshot(), paused);
      sizes.push(await mem());
    }
    console.log("quality", sizes);
    await p.keyboard.press("Escape");
    await p.locator("#play").click({ force: true });
    await p.waitForFunction(() => document.pointerLockElement, null, {
      polling: 50,
    });
    const cycles = [];
    for (let i = 0; i < 5; i++) {
      for (const id of [
        "prism_lab",
        "ironworks",
        "skyline_link",
        "atlas_07",
        "",
      ])
        await reset(id);
      cycles.push(await mem());
    }
    console.log("round trips", cycles);
    for (const cycle of cycles.slice(2)) assert.deepEqual(cycle, cycles[1]);
    for (const level of ["medium", "high", "low"]) {
      await reset();
      const used = await p.evaluate(() => {
        g.patrol.start(g);
        g.patrol.burst.unlocked = true;
        g.patrol.time = 3;
        Object.assign(g, { x: 42, z: 12, form: 0, target: 0 });
        g.action("KeyG");
        go(4);
        g.action("Digit3");
        go(40);
        return g.patrol.burst.used;
      });
      assert(
        used,
        level +
          JSON.stringify(
            await p.evaluate(() => [g.msg, g.form, g.patrol.mode]),
          ),
      );
      await p.keyboard.press("Escape");
      await p.locator("#settings").click({ force: true });
      await p.locator("#quality").click({ force: true });
      if (level === "high") await p.locator("#reduced").click({ force: true });
      await p.keyboard.press("Escape");
      await p.locator("#play").click({ force: true });
      await p.waitForFunction(() => document.pointerLockElement, null, {
        polling: 50,
      });
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
