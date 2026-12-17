import assert from "node:assert/strict";
export async function runChain({ p, run, press, walk, click, read }) {
  const fps = Number(process.env.RANGE);
  await p.setViewportSize({ width: 1280, height: 720 });
  const turn = (movementX, movementY) =>
    p.evaluate(
      (args) => document.dispatchEvent(new MouseEvent("mousemove", args)),
      { movementX, movementY },
    );
  const state = () =>
    p.evaluate(() => {
      const { chain: c } = g;
      return {
        pos: [g.x, g.z],
        stage: g.stage,
        hit: r.lastImpact?.id,
        speed: r.lastImpact?.speed,
        energy: r.lastImpact?.energy,
        sequence: r.sequence,
        score: c.progress,
        won: c.won,
        phase: c.mode,
        attempt: c.attempt,
        drum: c.drum.toArray(),
        history: c.history.map((h) => [h.id, h.speed, h.energy]),
        fragments: c.debris.filter((f) => f.age < f.life).length,
        blocks: c.blocks.length,
        stones: r.stones.length,
        cells: r.cells,
      };
    });
  const shot = async (mx, grow) => {
    await turn(mx, -85);
    await p.mouse.down({ button: "right" });
    await p.mouse.down();
    await run(115);
    if (process.env.SCREEN && !mx)
      await p.screenshot({ path: ".qa/chain.jpg" });
    await p.mouse.up();
    await p.evaluate((f) => (window.chunk = 120 / f), fps);
    await run(30);
    assert.ok(
      Math.abs((await p.evaluate(() => r.current(g).age)) - 0.25) < 0.009,
    );
    if (grow) await press("f");
    await run(48);
    await p.mouse.up({ button: "right" });
    await turn(-mx, 85);
    await p.evaluate(() => (window.chunk = 10));
    const result = await state();
    console.log("shot", fps, mx, grow, result);
    assert.equal(result.hit, "lock");
    return result;
  };
  const approach = async () => {
    await walk("s", 22);
    await walk("a", 162);
    await press("e");
    assert.ok(await p.evaluate(() => !!r.held));
    await walk("s", 76);
    await walk("a", 531);
  };
  if (fps === 30) {
    for (const [mx, big] of [
      [0, false],
      [70, true],
    ]) {
      await approach();
      const h = await shot(mx, big);
      assert.equal(h.score, 0);
      assert.ok(h.energy < 2000);
      await press("r");
    }
  }
  await approach();
  const hit = await shot(0, true);
  assert.ok(hit.energy > 2000);
  assert.equal(hit.score, 1);
  if (fps === 30) {
    await walk("a", 38);
    assert.ok(
      await p.evaluate(
        () => g.chain.angle > 0 && g.chain.angle < Math.asin(3 / 7),
      ),
    );
    for (let i = 0; i < 10; i++) await press("e");
    const reset = await state();
    assert.equal(reset.attempt, 11);
    assert.equal(reset.score, 0);
    assert.equal(reset.stones, 3);
    assert.equal(reset.fragments, 0);
    assert.equal(reset.phase, "locked");
    assert.equal(reset.cells, 1);
    console.log("restore", reset);
    await press("r");
    await approach();
    await shot(0, true);
  }
  await p.evaluate((f) => (window.chunk = 120 / f), fps);
  await run(108);
  if (process.env.SCREEN) await p.screenshot({ path: ".qa/drum.jpg" });
  const before = await state();
  await press("Escape");
  await run(420);
  assert.deepEqual(await state(), before);
  await click();
  await run(370);
  const final = await state();
  console.log("complete", fps, final);
  assert.equal(final.won, true);
  assert.equal(final.score, 3);
  assert.deepEqual(
    final.history.map((h) => h[0]),
    ["lock", "A", "B"],
  );
  assert.ok(final.fragments <= 48);
  await p.evaluate(() => (window.chunk = 10));
  await walk("a", 38);
  await press("e");
  const restored = await state();
  assert.equal(restored.won, true);
  assert.equal(restored.score, 0);
  assert.equal(restored.fragments, 0);
  assert.equal(restored.blocks, final.blocks + 3);
  assert.equal(await p.evaluate(() => window.persistentSounds.size), 2);
  if (fps === 60) {
    await walk("d", 731);
    await walk("w", 98);
    await run(720);
    assert.equal((await state()).won, true);
  } else
    for (let i = 0; i < 3; i++) {
      await press("r");
      const s = await state();
      assert.equal(s.won, false);
      assert.equal(s.blocks, restored.blocks);
      assert.equal(s.stones, 3);
    }
  await p.setViewportSize({ width: 1920, height: 1080 });
}
