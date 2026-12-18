import assert from "node:assert/strict";
export async function runAtlas(
  { p, run, walk, press, click, punch, read },
  button,
) {
  if (button === "#continue")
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
  await p.locator(button).click({ force: true });
  await p.waitForFunction(
    () =>
      !!document.pointerLockElement && document.querySelector("main").hidden,
    null,
    { polling: 50, timeout: 5000 },
  );
  await run(4);
  const state = () =>
    p.evaluate(() => {
      const a = g.mission.atlas;
      return {
        x: g.x - 400,
        z: g.z,
        y: g.y,
        t: g.time,
        f: g.form,
        mode: a.mode,
        left: a.left,
        hp: g.patrol.hp,
        selected: a.selected,
        laser: a.laser,
        cooling: a.cooling,
        seals: a.seals,
        pitch: g.pitch,
        plates: a.plates,
        cells: r.cells,
        cp: a.cp,
        move: a.move,
        held: r.held?.id,
      };
    });
  const check = async (fn) => {
    const s = await state();
    if (!fn(s)) throw Error(JSON.stringify(s) + " " + (await read()));
  };
  const shot = async (name) => {
    if (process.env.SCREEN)
      await p.screenshot({ path: ".qa/atlas" + name + ".jpg" });
  };
  const go = async (k, n) => {
    const s = await state(),
      d = n - s[k];
    await walk(
      k === "x" ? (d > 0 ? "d" : "a") : d > 0 ? "s" : "w",
      Math.round((Math.abs(d) * 120) / [1.3, 5.5, 10][s.f]),
    );
  };
  const x = (n) => go("x", n),
    z = (n) => go("z", n);
  const turn = async (pitch, yaw = 0) =>
    p.evaluate(
      ([pitch, yaw]) =>
        document.dispatchEvent(
          new MouseEvent("mousemove", {
            movementY: Math.round((pitch - g.pitch) / 0.0024),
            movementX: Math.round((g.yaw - yaw) / 0.0024),
          }),
        ),
      [pitch, yaw],
    );
  const aim = async (name) => {
    await p.mouse.down({ button: "right" });
    await run(48);
    await shot(name);
    await check((s) => s.selected);
    await press("q");
    await p.mouse.up({ button: "right" });
  };
  const checkpoint = async (cp) => {
    await press("Escape");
    await p.locator("#cpRestart").click({ force: true });
    await p.waitForFunction(() => document.pointerLockElement, null, {
      polling: 50,
    });
    await run(5);
    await check(
      (s) => s.cp === cp && s.hp === 100 && s.cells === 2 && s.f === cp - 1,
    );
  };
  await shot("Start");
  if (process.env.ROCK) {
    await z(16);
    await x(8);
    await z(19.4);
    await x(5);
    await turn(-0.35);
    await press("e", 14);
    await check((s) => s.held !== undefined);
    await p.mouse.down();
    await run(110);
    await p.mouse.up();
    await run(50);
    await press("f", 185);
    await check((s) => s.mode === "armor");
    await x(8);
    await z(15);
    await x(-1);
    await press("3", 45);
    await z(8.45);
    await punch();
    await check((s) => s.plates === 1);
    await press("2", 45);
    await z(15);
    await x(-6);
    await z(19);
    await turn(-0.255);
    await run(Math.ceil(((await state()).left + 1.5) * 120));
    await check((s) => s.move === "charge");
  } else await run(375);
  await aim("Gun");
  await check((s) => s.mode === "kneel");
  await z(14);
  await x(-1);
  await press("3", 40);
  await z(8.45);
  await run(30);
  await shot("Armor");
  await check((s) => s.f === 2 && s.mode === "armor");
  if (!process.env.ROCK) await punch();
  await check((s) => s.plates === 1);
  await punch();
  await run(182);
  await check((s) => s.mode === "entry");
  if (process.env.CHECKPOINT) await checkpoint(1);
  else await press("1", 40);
  await turn(0.09);
  await x(0);
  await shot("Ramp");
  await z(3.3);
  await check((s) => s.mode === "inside");
  await press("2", 40);
  await press("3", 40);
  await check((s) => s.f === 0);
  await press("Escape");
  const pause = await state();
  await run(125);
  assert.deepEqual(await state(), pause);
  await click();
  await z(0);
  await shot("Junction");
  const green = async () => {
    for (let i = 0; i < 40 && (await state()).laser !== "go"; i++)
      await run(12);
  };
  await x(-1.32);
  await green();
  await x(-3);
  const release = async () => await walk("e", 76);
  await release();
  await check((s) => s.seals[0]);
  await x(-1.96);
  await green();
  await x(0);
  await x(3);
  await x(3);
  await release();
  await check((s) => s.mode === "exit");
  console.log("locks", await state());
  await x(0);
  await z(7.65);
  await check((s) => s.mode === "shrink");
  if (process.env.CHECKPOINT) await checkpoint(2);
  await press("2", 40);
  await z(11.7);
  await run(880);
  await check((s) => s.mode === "pad");
  await turn(0.01, Math.PI + 0.05);
  await aim("Device");
  await check((s) => s.mode === "return");
  await turn(0.1);
  await run(1020);
  await check((s) => s.mode === "core");
  console.log("core left", (await state()).left);
  await press("3", 45);
  await z(8.5);
  await x(-1.5);
  await shot("Core");
  await punch();
  await check((s) => s.mode === "won");
  console.log("Atlas win", await state());
  if (!process.env.SKIP) {
    await run(400);
    await shot("Win");
    await run(400);
    await shot("Dock");
  }
  if (process.env.TRACE)
    (await import("node:fs")).writeFileSync(
      ".qa/inputs.json",
      JSON.stringify(await p.evaluate(() => window.trace)),
    );
  assert.equal(await p.evaluate(() => g.cores.completed.size), 5);
  assert.equal(await p.evaluate(() => g.cores.repaired), 3);
  assert.equal(await p.evaluate(() => g.cores.earned.size), 1);
  for (let i = 0; i < 3; i++) {
    if (!i) await click();
    else await press("r", 2);
    await check(
      (s) => s.plates === 2 && s.mode === "fight" && s.hp === 100 && s.t < 0.1,
    );
    assert.equal(await p.evaluate(() => window.persistentSounds.size), 1);
  }
}
