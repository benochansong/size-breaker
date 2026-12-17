import assert from "node:assert/strict";
export async function runDistrict({ p, walk, run, press, read, punch, click }) {
  const fps = Number(process.env.RANGE);
  const turn = (movementX) =>
    p.evaluate(
      (movementX) =>
        document.dispatchEvent(new MouseEvent("mousemove", { movementX })),
      movementX,
    );
  const state = () =>
    p.evaluate(() => {
      const p = g.patrol,
        d = p.district;
      return {
        x: g.x,
        z: g.z,
        yaw: g.yaw,
        hp: p.hp,
        mode: p.mode,
        form: g.form,
        units: p.living.map((b) => [b.pos.x, b.pos.z]),
        kills: d?.kills,
        first: d?.trucks[0].first,
        parts: d?.parts.map((o) => o.hp),
        count: d?.count,
        phase: d?.awning.phase,
      };
    });
  const snap = async (name) => {
    if (process.env.SCREEN)
      await p.screenshot({ path: ".qa/" + name + fps + ".jpg" });
  };
  await walk("w", 268);
  await press("2", 42);
  await walk("a", 131);
  await walk("w", 40);
  console.log("entry", await state(), await read());
  await press("e", 3);
  assert.equal((await state()).mode, "active");
  await p.evaluate((n) => {
    window.chunk = 120 / n;
    window.samples = [];
    const advance = window.advance;
    window.advance = (ticks) => {
      while (ticks > 0) {
        const step = Math.min(ticks, window.chunk);
        const start = performance.now();
        advance(step);
        window.samples.push([
          performance.now() - start,
          g.chain.debris.filter((f) => f.age < f.life).length,
        ]);
        ticks -= step;
      }
    };
  }, fps);
  await snap("street");
  if (fps === 30) {
    await press("Escape");
    await p.locator("#en").click({ force: true });
    await click();
    assert.match(await read(), /BREAKWATER DISTRICT/);
  } else await run(2);
  await press("1", 40);
  await walk("w", 1230);
  await press("3", 41);
  await walk("w", 85);
  await turn(654);
  await run(2);
  await punch();
  console.log("east", await state());
  await turn(-1309);
  await walk("a", 28);
  await snap("truck");
  await p.evaluate((n) => (window.chunk = 120 / n), fps);
  await punch();
  console.log("truck", await state());
  assert.equal((await state()).first, "A1");
  if (process.env.GRID) {
    const { infiltrate } = await import("./under.mjs");
    await infiltrate({ p, walk, run, press, turn, click, punch, read });
  } else {
    await walk("w", 87);
    await walk("d", 72);
    await run(1115);
    await punch();
    await run(56);
    await snap("fall");
    console.log("fall", await state());
    assert.equal((await state()).phase, "fall");
    await press("Escape");
    const paused = await state();
    if (fps === 30) await p.locator("#ko").click({ force: true });
    await run(50);
    assert.deepEqual(await state(), paused);
    await click();
    await run(135);
  }
  console.log("down", await state());
  assert.equal((await state()).count, 1);
  assert.deepEqual(
    (await state()).kills.map((k) => k.source),
    ["truck", "awning"],
  );
  console.log(
    "frame sample",
    fps,
    await p.evaluate(() => {
      const times = window.samples.map((a) => a[0]).sort((a, b) => a - b);
      return {
        frames: times.length,
        medianMs: times[Math.floor(times.length * 0.5)],
        p95Ms: times[Math.floor(times.length * 0.95)],
        peakDebris: Math.max(...window.samples.map((a) => a[1])),
      };
    }),
  );
  await p.evaluate(() => (window.chunk = 10));
  const steer = async (x, z) => {
    const s = await state();
    const yaw = Math.atan2(s.x - x, s.z - z);
    await turn(
      Math.round(
        Math.atan2(Math.sin(s.yaw - yaw), Math.cos(s.yaw - yaw)) / 0.0024,
      ),
    );
    return Math.hypot(s.x - x, s.z - z);
  };
  for (let i = 0; i < 7 && (await state()).mode === "active"; i++) {
    const d = await steer(54, -44);
    await walk("w", Math.max(1, Math.round(d * 12)));
  }
  console.log("exit", await state(), await read());
  assert.equal((await state()).mode, "win");
  const back = async () => {
    await p.locator("#back").click({ force: true });
    await p.waitForFunction(
      () =>
        !!document.pointerLockElement && document.querySelector("main").hidden,
      null,
      {
        polling: 50,
      },
    );
    await run(3);
  };
  await back();
  const dock = await p.evaluate(() => g.blocks.length);
  for (let i = 0; i < 4; i++) {
    await walk("w", 10);
    await press("e", 4);
    assert.equal((await state()).mode, "active");
    await press("Escape");
    await back();
    assert.deepEqual(
      await p.evaluate(() => [
        g.stage,
        g.patrol.cleared,
        g.blocks.length,
        r.stones.length,
        g.chain.debris.filter((f) => f.age < f.life).length,
      ]),
      [2, true, dock, 3, 0],
    );
  }
  // Probe the actual camera on an isolated copy without moving the live player.
  const [before, after] = await p.evaluate(async () => {
    const { camera, cam } = await import(
      performance
        .getEntriesByType("resource")
        .find((r) => r.name.includes("/world.ts")).name
    );
    const copy = new g.constructor();
    copy.stage = 2;
    copy.patrol.enter(copy);
    Object.assign(copy, { x: 33, z: -30, yaw: Math.PI });
    camera(copy);
    const before = cam.position.z;
    const d = copy.patrol.district;
    d.damage(copy, d.parts[0].box, 100, "test");
    camera(copy);
    return [before, cam.position.z];
  });
  console.log("camera z", before, after);
  assert.ok(before > -32 && after < -34);
  await walk("d", 110);
  await walk("w", 72);
}
