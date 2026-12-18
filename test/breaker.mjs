import assert from "node:assert/strict";
export async function runCombo({ p, run, press, walk, click, read, punch }) {
  const fps = Number(process.env.RANGE);
  const turn = (movementX, movementY) =>
    p.evaluate((a) => document.dispatchEvent(new MouseEvent("mousemove", a)), {
      movementX,
      movementY,
    });
  const inspect = () =>
    p.evaluate(() => {
      const p = g.patrol,
        c = p.combo;
      return {
        x: g.x,
        y: g.y,
        time: p.time,
        mode: p.mode,
        hp: p.bots.map((b) => b.hp),
        pos: p.bots.map((b) => [b.pos.x, b.pos.z]),
        score: c.score,
        count: c.count,
        best: c.best,
        records: p.records,
        won: p.won,
        queued: c.queued,
        shift: g.shift,
        wave: !!c.wave,
        practice: p.practice,
      };
    });
  const snap = async (id) => {
    if (process.env.SCREEN) await p.screenshot({ path: ".qa/" + id + ".jpg" });
  };
  await p.setViewportSize({
    width: fps === 30 ? 1280 : 1920,
    height: fps === 30 ? 720 : 1080,
  });
  if (fps === 30) {
    await press("Escape");
    await p.locator("#en").click({ force: true });
    await click();
  }
  await walk("w", 87);
  await walk("d", 524);
  await press("c", 8);
  assert.equal((await inspect()).practice, true, await read());
  await p.evaluate((f) => (window.chunk = 120 / f), fps);
  const aim = async () => {
    await p.mouse.down({ button: "right" });
    await turn(-72, -68);
    await run(48);
    await snap("combo" + fps);
    await press("q", 4);
    await p.mouse.up({ button: "right" });
    await turn(72, 68);
    assert.equal((await inspect()).score, 50, await read());
  };
  const launch = async () => {
    await press("Shift", 16);
    await press("Space", 8);
    const contact = await inspect();
    assert.deepEqual(contact.hp, [75, 100]);
    assert.ok(contact.y > 0);
    await press("3", 16);
    await p.mouse.down();
    await run(4);
    await p.mouse.up();
    const shift = await inspect();
    assert.equal(shift.queued, true);
    assert.ok(shift.shift > 0);
    assert.ok(Math.abs(shift.pos[0][0] - shift.x - 4) < 0.001);
  };
  await aim();
  await launch();
  await run(44);
  const landed = await inspect();
  console.log("landed", fps, landed);
  assert.equal(landed.wave, true);
  await snap("wave" + fps);
  await run(40);
  const hit = await inspect();
  assert.deepEqual(hit.hp, [0, 65]);
  assert.equal(hit.score, 700);
  await turn(655, 103);
  await walk("w", 12);
  await punch();
  const result = await inspect();
  console.log("combo", fps, result, await read());
  assert.equal(result.mode, "win");
  assert.equal(result.won, false);
  assert.deepEqual(result.records, [0, 1175]);
  assert.equal(result.count, 4);
  assert.equal(result.score, 1175);
  assert.match(await read(), /1175/);
  await snap("score" + fps);
  await click();
  if (fps === 30) {
    await run(370);
    await aim();
    await press("Shift", 8);
    await press("Escape");
    await p.waitForFunction(() => !document.pointerLockElement, null, {
      polling: 50,
    });
    const stopped = await inspect();
    await run(280);
    assert.deepEqual(await inspect(), stopped);
    await click();
    await press("Space", 16);
    const jump = await inspect();
    assert.ok(jump.y > 0, JSON.stringify(jump));
    await press("3", 18);
    await p.mouse.down();
    await p.mouse.up();
    await run(3);
    assert.equal(
      (await inspect()).queued,
      true,
      JSON.stringify(await inspect()),
    );
    await press("Escape");
    assert.equal((await inspect()).queued, false);
    await click();
    await run(152);
    assert.deepEqual((await inspect()).hp, [75, 100]);
    await press("c", 390);
    await aim();
    await launch();
    await run(44);
    assert.equal((await inspect()).wave, true);
    await press("c");
    const clean = await inspect();
    assert.equal(clean.wave, false);
    assert.equal(clean.score, 0);
    assert.deepEqual(clean.hp, [100, 100]);
    await press("Escape");
    await p.locator("#ko").click({ force: true });
    await click();
  }
  await press("r");
  await p.evaluate(() => (window.chunk = 10));
  await p.setViewportSize({ width: 1920, height: 1080 });
}
