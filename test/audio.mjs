import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem("audio", "off");
    const base = window.AudioContext;
    window.created = 0;
    window.AudioContext = class extends base {
      constructor() {
        super();
        window.created++;
        this.suspend();
      }
      resume() {
        return window.blocked
          ? Promise.reject(new Error("autoplay"))
          : super.resume();
      }
    };
    window.blocked = true;
  });
  await p.goto("http://127.0.0.1:5173");
  const read = () =>
    p.evaluate(async () => {
      const path = performance
        .getEntriesByType("resource")
        .find((x) => x.name.includes("/main.ts")).name;
      window.audio = (await import(path)).audio;
      return [
        created,
        audio.ctx?.state,
        audio.settings.enabled,
        ...audio.settings.levels,
        audio.settings.small,
      ];
    });
  assert.equal((await read())[0], 0);
  await p.click("#settings");
  await p.click("#mixer");
  await p.locator("#volume2").fill("37");
  await p.click("#small");
  await p.screenshot({ path: ".qa/mixer.jpg" });
  await p.click("#closePanel");
  await p.click("#play");
  await p.waitForFunction(() => document.pointerLockElement);
  await p.waitForTimeout(200);
  assert.deepEqual((await read()).slice(0, 3), [1, "suspended", false]);
  await p.evaluate(() => (window.blocked = false));
  await p.keyboard.press("w");
  await p.waitForFunction(() => audio.ctx.state === "running");
  assert.equal(await p.evaluate(() => audio.director.mix.master.gain.value), 0);
  await p.keyboard.press("Escape");
  await p.waitForFunction(
    () => !document.pointerLockElement && audio.ctx.state === "suspended",
  );
  await p.click("#settings");
  await p.click("#mixer");
  await p.click("#audio");
  await p.click("#closePanel");
  await p.click("#play");
  await p.waitForFunction(() => document.pointerLockElement);
  for (let i = 0; i < 3; i++) await p.keyboard.press("r");
  await p.waitForTimeout(280);
  assert.deepEqual(await read(), [
    1,
    "running",
    true,
    80,
    52,
    37,
    85,
    85,
    true,
  ]);
  await p.reload();
  assert.deepEqual((await read()).slice(3), [80, 52, 37, 85, 85, true]);
  console.log(
    "autoplay retry, saved mute, pause, sliders, restart and reload OK",
  );
  const metrics = await p.evaluate(async () => {
    const { Mixer, defaults } = await import("/mixer.ts");
    async function render(levels, enabled = true, storm = false) {
      const c = new OfflineAudioContext(2, 96000, 48000);
      const b = new Mixer(c, { levels, small: false, enabled });
      b.music("atlas_07", 2);
      b.sustain("furnace", "furnace", 0.53);
      b.sustain("charging", "charge", 0.35, 1.57, undefined, false, 3);
      b.play("titan", "slam", undefined, 0.75);
      b.play("collapse", "collapse", undefined, 0.84);
      b.play("shatter", "wall", undefined, 0.6);
      if (storm)
        for (let i = 0; i < 48; i++)
          b.play(
            "hit",
            "scrap" + i,
            { x: 5 + i, y: 0, z: 3 },
            0.23,
            "steel",
            false,
            0,
          );
      for (let i = 0; i < 4; i++)
        b.play(
          ["alarm", "ready", "warning", "clock"][i],
          "cue" + i,
          undefined,
          0.37,
          "steel",
          true,
        );
      const alerts = [...b.voices].filter(
        (o) => o.bus === 3 && !o.src.loop,
      ).length;
      const out = await c.startRendering();
      let peak = 0,
        clipped = 0;
      for (let ch = 0; ch < 2; ch++)
        for (const v of out.getChannelData(ch)) {
          peak = Math.max(peak, Math.abs(v));
          if (Math.abs(v) >= 1) clipped++;
        }
      return {
        peak,
        clipped,
        db: peak ? 20 * Math.log10(peak) : null,
        voices: b.peak,
        alerts,
      };
    }
    return [
      await render(defaults),
      await render(defaults, true, true),
      await render([80, 0, 0, 0, 0]),
      await render([0, 100, 100, 100, 100]),
      await render(defaults, false),
    ];
  });
  console.log("offline", metrics);
  for (const sample of metrics.slice(0, 2))
    assert.ok(sample.db <= -1 && sample.peak > 0.01 && sample.clipped === 0);
  assert.equal(metrics[1].voices, 24);
  assert.equal(metrics[1].alerts, 4);
  for (const sample of metrics.slice(2)) assert.equal(sample.peak, 0);

  const simulate = async (fps) =>
    p.evaluate(async (fps) => {
      const { Mixer, defaults } = await import("/mixer.ts"),
        { Director } = await import("/sound.ts"),
        { Game, dt } = await import("/game.ts"),
        { Range } = await import("/range.ts"),
        { Mission } = await import("/mission.ts");
      const c = new OfflineAudioContext(2, 48000, 48000),
        mix = new Mixer(c, { levels: defaults, enabled: true, small: false }),
        s = new Director(mix);
      let g,
        r,
        log = [];
      const play = mix.play.bind(mix);
      mix.play = (...args) => {
        log.push(args[1] === "foot" ? args[0] : (args[1] ?? args[0]));
        return play(...args);
      };
      function reset() {
        g = new Game();
        r = new Range();
        s.reset();
      }
      function tick(n = 1, w = 0) {
        for (let i = 0; i < n; i++) {
          g.tick(0, w);
          r.tick(g);
          g.patrol.tick(g, dt);
          g.mission?.tick(g, dt);
          s.tick(g, r);
          g.contacts.length = g.events.length = g.chain.events.length = 0;
          if ((i + 1) % (120 / fps) === 0 || i === n - 1)
            s.frame(g, r, dt, true);
        }
      }
      function check(v, msg) {
        if (!v) throw Error(msg + " " + log);
      }
      for (const form of [0, 1, 2]) {
        reset();
        Object.assign(g, { form, target: form, x: 11, z: 12 });
        tick(120, 1);
        const last = log.length;
        tick(60);
        check(log.length === last, "idle");
      }
      reset();
      g.action("hit");
      tick(72);
      check(!log.some((k) => k?.startsWith("contact")), "miss");
      g.z = 2;
      g.action("hit");
      tick(72);
      reset();
      g.target = g.form = 2;
      g.action("Space");
      tick(160);
      for (const big of [false, true]) {
        reset();
        g.x = -6.6;
        g.z = 16;
        r.use(g, r.stones[1]);
        r.charge = 0.85;
        const v = r.stones[0].v.clone();
        r.up(g, v.clone().set(g.x, 1.6, 16), v.set(0, 0.31, -1).normalize());
        tick(30);
        if (big) r.glove(g, "KeyF", false);
        tick(200);
        check(r.lastImpact?.large === big, "throw");
      }
      reset();
      g.patrol.start(g);
      g.patrol.burst.unlocked = true;
      g.patrol.time = 3;
      Object.assign(g, { x: 42, z: 12, form: 0, target: 0 });
      g.action("KeyG");
      tick(4);
      check(mix.loops.has("prepare"), "prepare");
      g.action("KeyG");
      tick(4);
      check(!mix.loops.has("prepare") && !log.includes("burst"), "cancel");
      reset();
      g.chain.mode = "flat";
      g.chain.speed = 4;
      s.frame(g, r, dt, true);
      check(mix.loops.has("yard/drum"), "drum");
      g.chain.speed = 0;
      s.frame(g, r, dt, true);
      check(!mix.loops.has("yard/drum"), "halt");
      reset();
      g.stage = 2;
      g.patrol.enter(g);
      g.patrol.grid.choice = "weapons";
      g.patrol.grid.until = 15;
      s.tick(g, r);
      s.frame(g, r, dt, true);
      check(!mix.loops.has("bot/gun0"), "off");
      g.patrol.time = 15;
      s.tick(g, r);
      s.frame(g, r, dt, true);
      check(mix.loops.has("bot/gun0"), "restore");
      reset();
      new Mission("atlas_07").enter(g, r);
      const a = g.mission.atlas;
      tick(380);
      check(mix.loops.has("cannon"), "charge");
      a.kneel(g, "q");
      tick(4);
      check(!mix.loops.has("cannon"), "kneel");
      a.set("inside");
      a.cooling = 10;
      g.form = g.target = 0;
      g.x = 400;
      g.z = 0;
      tick(20);
      a.cooling -= 3;
      tick(4);
      check(log.filter((k) => k === "clock").length === 2, "skip seconds");
      a.cooling = 0.01;
      tick(4);
      check(a.mode === "vent", "expire");
      a.set("entry");
      g.z = 3.6;
      tick(8);
      check(a.mode === "inside" && a.cooling > 44, "reenter");
      a.set("core", 0.01);
      tick(4);
      check(a.mode === "shield", "shield");
      tick(484);
      check(a.mode === "core", "retry");
      a.struck = true;
      tick(1);
      s.reset();
      check(!mix.voices.size, "skip");
      return log;
    }, fps);
  const seq = await simulate(30);
  assert.deepEqual(seq, await simulate(60));
  console.log("identical 30/60", seq);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
