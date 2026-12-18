import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:5173");
  const press = (k) => p.keyboard.press(k);
  const click = (sel) => p.click(sel, { timeout: 3500 });
  const esc = () => press("Escape");
  const visible = (sel) => p.locator(sel).isVisible();
  const lock = () =>
    p.waitForFunction(() => !!document.pointerLockElement, null, {
      timeout: 3000,
    });
  const tab = async (sel) => {
    for (let n = 0; n < 22; n++) {
      if (await p.evaluate((sel) => document.activeElement.matches(sel), sel))
        return;
      await press("Tab");
    }
    throw Error("No keyboard focus " + sel);
  };
  const choose = async (sel) => {
    await tab(sel);
    await press("Enter");
  };
  await choose("#campaign");
  await press("ArrowDown");
  assert.ok(await p.locator("#launch").isDisabled());
  await esc();
  assert.equal(await p.evaluate(() => document.activeElement.id), "campaign");
  await choose("#labOpen");
  await choose('[data-op="goals"]');
  await choose('[data-op="korean"]');
  assert.equal(await p.locator(".goal").count(), 9);
  await esc();
  await choose("#settings");
  await choose("#mixer");
  await tab("#volume0");
  await press("Home");
  assert.equal(await p.inputValue("#volume0"), "0");
  await choose("#access");
  await choose("#scale");
  await esc();
  await p.evaluate(() => {
    localStorage.setItem(
      "size-breaker.cores",
      JSON.stringify({
        version: 1,
        earned: ["gate_escape", "target_sweep", "through_ring"],
        bought: [],
        completed: ["gate_07", "prism_lab", "ironworks", "skyline_link"],
      }),
    );
  });
  await p.reload();
  await choose("#labOpen");
  for (const k of ["A1", "A2", "english"])
    await choose('[data-op="' + k + '"]');
  assert.match(await p.innerText(".labNote"), /A1.*A2/);
  await choose('[data-op="apply"]');
  await p.reload();
  assert.deepEqual(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("size-breaker.cores")).bought,
    ),
    ["A1", "A2"],
  );
  await click("#labOpen");
  await click('[data-op="reset"]');
  await esc();
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("size-breaker.cores")).bought.length,
    ),
    2,
  );
  await p.evaluate(async () => {
    const path = (k) =>
      performance
        .getEntriesByType("resource")
        .find((e) => e.name.includes("/" + k + ".ts")).name;
    window.audio = (await import(path("main"))).audio;
    const { Range } = await import(path("range")),
      tick = Range.prototype.tick;
    Range.prototype.tick = function (game) {
      window.g = game;
      window.r = this;
      tick.call(this, g);
    };
    const orig = HTMLCanvasElement.prototype.requestPointerLock;
    HTMLCanvasElement.prototype.requestPointerLock = function () {
      HTMLCanvasElement.prototype.requestPointerLock = orig;
      return Promise.reject(Error("denied"));
    };
  });
  await click("#continue");
  assert.ok(await visible("#play"));
  await click("#play");
  await lock();
  await p.waitForFunction(() => window.g);
  assert.deepEqual(
    await p.evaluate(() => [r.capacity, r.interval, g.mission.id]),
    [3, 2, "atlas_07"],
  );
  const paused = async () => {
    await esc();
    await p.waitForFunction(
      () => !document.pointerLockElement && audio.ctx.state === "suspended",
    );
  };
  for (let i = 0; i < 5; i++) {
    await paused();
    const snap = () =>
      p.evaluate(() => [g.time, g.mission.atlas.left, audio.ctx.currentTime]);
    const before = await snap();
    await click("#settings");
    await click("#mixer");
    assert.equal(await p.inputValue("#volume0"), "0");
    await click("#audio");
    await esc();
    assert.deepEqual(await snap(), before);
    if (!i) {
      await click("#campaign");
      await click('[data-stage="gate_07"]');
      await click("#launch");
      assert.ok(await visible("#confirm"));
      await press("Shift+Tab");
      assert.equal(await p.evaluate(() => document.activeElement.id), "leave");
      await esc();
      assert.ok(await visible("#play"));
    }
    await click("#play");
    await lock();
    assert.equal(await p.evaluate(() => g.attack), 0);
  }
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await p.waitForFunction(() => !document.pointerLockElement);
  const bounds = async (selector) =>
    p.evaluate((selector) => {
      const boxes = [...document.querySelectorAll(selector)]
        .filter((o) => o.getClientRects().length)
        .map((o) => [o.id, o.getBoundingClientRect()]);
      const bad = boxes
        .filter(
          ([, r]) =>
            r.left < -0.1 ||
            r.top < -0.1 ||
            r.right > innerWidth + 0.1 ||
            r.bottom > innerHeight + 0.1,
        )
        .map(([id]) => id);
      for (const [i, [id, r]] of boxes.entries())
        for (const [k, w] of boxes.slice(i + 1))
          if (
            Math.min(r.right, w.right) > Math.max(r.left, w.left) + 1 &&
            Math.min(r.bottom, w.bottom) > Math.max(r.top, w.top) + 1
          )
            bad.push(id + "+" + k);
      return bad;
    }, selector);
  for (const scale of [115, 90, 100]) {
    if (scale !== 115) {
      await click("#settings");
      await click("#access");
      await click("#scale");
      await esc();
    }
    for (const [width, height] of [
      [800, 450],
      [1280, 720],
      [1366, 768],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height });
      for (const lang of ["ko", "en"]) {
        await click("#" + lang);
        if (width > 800) assert.deepEqual(await bounds("main button"), []);
        for (const sel of ["#guide", "#settings", "#labOpen", "#campaign"]) {
          await click(sel);
          if (sel === "#campaign")
            await p.locator("#scene").evaluate((img) => img.decode());
          if (width > 800) assert.deepEqual(await bounds(".layer button"), []);
          await esc();
        }
        await click("#play");
        await lock();
        for (const mode of ["fight", "inside", "pad", "core", "shield"]) {
          await p.evaluate((mode) => {
            const a = g.mission.atlas;
            a.set(
              mode,
              mode === "core"
                ? 12
                : mode === "pad"
                  ? 6
                  : mode === "shield"
                    ? 4
                    : 2,
            );
            a.move = mode === "fight" ? "charge" : undefined;
            a.cooling = 9.6;
            if (mode === "inside") {
              g.form = g.target = 0;
              g.x = 400;
              g.z = 0;
              a.seals[0] = true;
            }
          }, mode);
          await p.evaluate(
            () =>
              new Promise((r) =>
                requestAnimationFrame(() => requestAnimationFrame(() => r())),
              ),
          );
          assert.deepEqual(
            await bounds(
              "#missionInfo,#urgent,#skills,footer,#toast,#reward,#reticle",
            ),
            [],
            mode + width + lang,
          );
          if (
            width === 1280 &&
            lang === "ko" &&
            mode === "inside" &&
            scale === 115
          ) {
            await paused();
            const snap = () =>
              p.evaluate(() => [
                g.time,
                g.x,
                g.z,
                g.form,
                g.patrol.hp,
                g.mission.atlas.cooling,
                ...g.mission.atlas.seals,
                audio.ctx.currentTime,
                audio.director.mix.loops.size,
              ]);
            const prev = await snap();
            await click("#settings");
            for (let i = 0; i < 5; i++) {
              await click("#prefEn");
              await click("#prefKo");
            }
            assert.deepEqual(await snap(), prev);
            await esc();
            await click("#play");
            await lock();
          }
          if (
            width === 1280 &&
            lang === "ko" &&
            mode === "inside" &&
            scale === 115
          )
            await p.screenshot({ path: ".qa/timer115.jpg" });
        }
        await paused();
      }
      console.log("bounds EN + KO, HUD", scale, width, height);
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "keyboard, draft, save, pointer rejection, blur, five resumes OK",
  );
} finally {
  await b.close();
}
