import assert from "node:assert/strict";
export async function runCity({ p, press, run, walk, punch, click, read }) {
  await p.evaluate(async () => {
    const { Range } = await import(
      performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/range.ts")).name
    );
    const tick = Range.prototype.tick;
    Range.prototype.tick = function (g) {
      window.g = g;
      window.r = this;
      tick.call(this, g);
    };
  });
  const shot = async (name) => {
    if (process.env.SCREEN)
      await p.screenshot({ path: ".qa/" + name + ".jpg" });
  };
  const state = () =>
    p.evaluate(() => ({
      x: g.x,
      z: g.z,
      y: g.y,
      f: g.form,
      t: g.time,
      yaw: g.yaw,
      level: g.level,
      cp: g.mission?.checkpoint,
      msg: g.msg,
      goal: g.mission?.goal(g),
      bots: g.patrol.living.map((b) => b.pos.toArray()),
      held: r.held?.id,
      hp: g.mission?.health,
      done: g.cores.repaired,
      stage: g.stage,
    }));
  const check = async (fn) => {
    let s = await state();
    if (!fn(s)) throw Error(JSON.stringify(s) + " " + (await read()));
  };
  const go = async (axis, target) => {
    const s = await state(),
      d = target - s[axis];
    await walk(
      axis === "x" ? (d > 0 ? "d" : "a") : d > 0 ? "s" : "w",
      Math.round((Math.abs(d) * 120) / [1.3, 5.5, 10][s.f]),
    );
  };
  const x = (n) => go("x", 400 + n),
    z = (n) => go("z", n);
  const next = async (selector = "#nextStage") => {
    await p.locator(selector).click({ force: true });
    if (selector.startsWith("[data-stage")) {
      assert.equal(await p.locator("#launch").isEnabled(), true);
      await p.locator("#launch").click({ force: true });
      if (await p.locator("#confirm").isVisible())
        await p.locator("#leave").click({ force: true });
    }
    await p.waitForFunction(
      () =>
        document.pointerLockElement && document.querySelector("main").hidden,
      null,
      { polling: 50, timeout: 4000 },
    );
    await run(4);
  };
  const resize = async (k) => {
    await p.mouse.down({ button: "right" });
    await run(48);
    await press(k, 4);
    await p.mouse.up({ button: "right" });
    await run(20);
  };
  const win = async (n) => {
    await check((s) => s.stage === 3 && s.done === n);
    console.log("Stage", n + 1, (await state()).t);
  };
  if (process.env.CITY === "60") {
    await p.setViewportSize({ width: 1920, height: 1080 });
    await p.locator("#en").click({ force: true });
  }
  await next();
  await shot("prism");
  await resize("f");
  await check((s) => s.level === 2);
  await z(7.4);
  await press("1", 40);
  await z(2.7);
  await press("2", 40);
  await z(1);
  await x(1);
  await press("e");
  await check((s) => s.cp);
  await x(0);
  await resize("q");
  await check((s) => s.level === 1);
  await z(-2);
  await x(4);
  await z(-8.6);
  await press("e", 130);
  await check((s) => s.goal === "liftExit");
  await x(0);
  await z(-16);
  await win(1);
  await next();
  await shot("iron");
  await p.evaluate(
    (n) => (window.chunk = n),
    process.env.CITY === "60" ? 2 : 4,
  );
  await press("Escape");
  const paused = await state();
  await run(120);
  assert.deepEqual(await state(), paused);
  await click();
  await press("e", 10);
  await check((s) => s.held !== undefined);
  await p.mouse.down();
  await run(Math.round((2.1 - (await state()).t) * 120));
  await p.mouse.up();
  await run(60);
  await press("f", 210);
  await check((s) => s.goal === "crossBridge");
  await p.evaluate(() => (window.chunk = 10));
  await x(8);
  await z(-14);
  await check((s) => s.cp);
  await press("3", 40);
  await x(-6);
  await z(-16);
  await punch();
  await run(65);
  await check((s) => !s.hp[0]);
  await x(6);
  await z(-24);
  await punch();
  await press("2", 320);
  await check((s) => s.goal === "collect");
  await x(0);
  await z(-25);
  await press("e", 130);
  await x(4);
  await z(-42);
  await x(0);
  await win(2);
  await next();
  await shot("skyline");
  await z(7);
  await press("e");
  await press("1", 40);
  await z(4.4);
  await p.keyboard.down("a");
  await walk("w", 1880);
  await p.keyboard.up("a");
  await check((s) => s.cp);
  await x(0);
  await press("2", 40);
  await z(-24);
  await check((s) => s.bots.length === 2);
  await shot("rooftop");
  if (process.env.RETRY) {
    await run(3600);
    assert.match(await read(), /체크포인트에서 재시도|Retry from Checkpoint/);
    await click();
    await check((s) => s.cp && s.z === -13 && s.f === 1);
    await z(-24);
  }
  await press("3", 40);
  const turn = async (angle) =>
    p.evaluate(
      (dx) =>
        document.dispatchEvent(new MouseEvent("mousemove", { movementX: dx })),
      Math.round(((await state()).yaw - angle) / 0.0024),
    );
  for (let i = 0; i < 15; i++) {
    let s = await state();
    if (!s.bots.length) break;
    let [bx, , bz] = s.bots[0];
    await turn(Math.atan2(s.x - bx, s.z - bz));
    await walk(
      "w",
      Math.max(0, Math.round((Math.hypot(s.x - bx, s.z - bz) - 3) * 12)),
    );
    await punch();
  }
  await check((s) => s.goal === "collect");
  await turn(0);
  await press("2", 40);
  await x(0);
  await z(-41.6);
  await press("e", 130);
  await x(9);
  await z(-46);
  await win(3);
  assert.equal(await p.locator("#nextStage").isVisible(), true);
  await run(180);
  await shot("restored");
  if (process.env.FINALE) {
    const { runAtlas } = await import("./atlas.mjs");
    await runAtlas({ p, run, walk, press, click, punch, read }, "#nextStage");
  }
  assert.deepEqual(await p.evaluate(() => g.cores.earned.size), 1);
  await p.reload();
  await run(1);
  await p.locator("#campaign").click({ force: true });
  assert.equal(await p.locator(".route button:enabled").count(), 5);
  await p.locator("#scene").evaluate((img) => img.decode());
  await shot("routes");
  for (const id of [
    "ironworks",
    "prism_lab",
    "skyline_link",
    "gate_07",
    "ironworks",
  ]) {
    await next('[data-stage="' + id + '"]');
    if (id === "ironworks") {
      await walk("d", 175);
      await walk("w", 130);
      assert.match(await read(), /재도전|TRY AGAIN/);
      await click();
      await press("r");
      assert.match(await read(), /틈 통과|slot/);
    }
    await press("Escape");
    assert.equal(
      await p.evaluate(() => window.persistentSounds.size),
      { ironworks: 3, prism_lab: 2, skyline_link: 2, gate_07: 4 }[id],
    );
    await p.locator("#campaign").click({ force: true });
  }
}
