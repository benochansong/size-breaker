import assert from "node:assert/strict";
export async function runPatrol({ p, run, press, walk, click, read, punch }) {
  await p.setViewportSize({ width: 1280, height: 720 });
  const turn = (x, y) =>
    p.evaluate(
      ([movementX, movementY]) =>
        document.dispatchEvent(
          new MouseEvent("mousemove", { movementX, movementY }),
        ),
      [x, y],
    );
  const state = () =>
    p.evaluate(() => ({
      x: g.x,
      z: g.z,
      hp: g.patrol.hp,
      time: g.patrol.time,
      mode: g.patrol.mode,
      form: g.form,
      bots: g.patrol.bots.map((b) => [
        b.state,
        b.pos.x,
        b.pos.z,
        b.hp,
        b.disabled,
      ]),
      shots: g.patrol.shots.length,
      cells: r.cells,
      held: r.held?.id,
    }));
  if (process.env.RANGE === "30") {
    await walk("s", 22);
    await walk("a", 162);
    await press("e");
    const stone = (await state()).held;
    assert.notEqual(stone, undefined);
    await walk("d", 162);
    await walk("w", 109);
    await walk("d", 524);
    await press("e", 5);
    assert.equal((await state()).held, stone);
    await walk("d", 109);
    await walk("w", 43);
    await run(155);
    console.log("before pipe", await state());
    await press("1", 40);
    assert.equal((await state()).form, 0);
    await walk("w", 180);
    await press("2", 40);
    assert.equal((await state()).form, 0);
    await walk("w", 206);
    await press("2", 42);
    console.log("pipe exit", await state());
    assert.equal((await state()).form, 1);
    assert.ok((await state()).x > 29.9);
    await press("r");
    await walk("s", 22);
    await walk("a", 162);
    await press("e");
    await walk("d", 162);
    await walk("w", 109);
    await walk("d", 524);
    await press("e", 290);
    await turn(-90, -98);
    await p.mouse.down({ button: "right" });
    await p.mouse.down();
    await run(115);
    await p.mouse.up();
    await p.mouse.up({ button: "right" });
    await run(25);
    await press("f", 68);
    console.log(
      "boulder",
      await state(),
      await p.evaluate(() => r.lastImpact?.id),
    );
    assert.equal((await state()).bots[0][3], 0);
    await press("r");
  }
  await walk("w", 87);
  await walk("d", 524);
  await press("e", 306);
  console.log("start", await state(), await read());
  assert.equal((await state()).mode, "active");
  await p.mouse.down({ button: "right" });
  await run(42);
  await turn(-93, -33);
  await run(4);
  if (process.env.SCREEN) await p.screenshot({ path: ".qa/bots.jpg" });
  console.log("aim", await read());
  await press("q");
  await p.mouse.up({ button: "right" });
  assert.equal((await state()).cells, 1);
  await press("Escape");
  const paused = await state();
  await run(420);
  assert.deepEqual(await state(), paused);
  await click();
  await run(4000);
  console.log("defeat", await state());
  assert.equal((await state()).mode, "loss");
  for (let i = 0; i < 5; i++) {
    await click();
    const a = await state();
    assert.equal(a.bots.length, 2);
    assert.equal(a.hp, 100);
    assert.equal(a.shots, 0);
    if (i < 4) {
      await walk("s", 455);
      assert.equal((await state()).mode, "left");
    }
  }
  await walk("w", 85);
  await press("3", 42);
  assert.equal((await state()).form, 2);
  for (let i = 0; i < 16; i++) {
    const s = await state();
    if (s.mode !== "active") break;
    const target = s.bots.find((b) => b[3] > 0);
    const dx = target[1] - s.x,
      dz = target[2] - s.z;
    const diff = Math.atan2(-dx, -dz) - (await p.evaluate(() => g.yaw));
    await turn(Math.round(-diff / 0.0024), 0);
    if (Math.hypot(dx, dz) < 6.5) await punch();
    else await walk("w", 26);
  }
  console.log("patrol result", await state(), await read());
  assert.equal((await state()).mode, "win");
  await p.locator("#back").click({ force: true });
  await p.waitForFunction(() => !!document.pointerLockElement, null, {
    polling: 50,
  });
  await run(3);
  await walk("w", 436);
  await turn(655, -52);
  await walk("s", 87);
  await p.setViewportSize({ width: 1920, height: 1080 });
}
