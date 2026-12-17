import assert from "node:assert/strict";
export async function runLab({ p, press, run, walk, click, read }) {
  const stored = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("size-breaker.cores")));
  const btn = (id) =>
    p.locator('[data-op="' + id + '"]').click({ force: true });
  const open = () => p.locator("#labOpen").click({ force: true });
  const shot = async (id) => {
    assert.ok(
      await p.evaluate(
        () =>
          document.querySelector(".labPanel").getBoundingClientRect().bottom <=
          innerHeight,
      ),
    );
    if (process.env.SCREEN) await p.screenshot({ path: ".qa/" + id + ".jpg" });
  };
  console.log("earned in Chrome", await stored());
  assert.equal((await stored()).earned.length, 9);
  await press("Escape");
  await open();
  assert.equal(await p.locator('[data-op="A1"]').isDisabled(), true);
  await btn("cancel");
  await click();
  await walk("d", 83);
  await walk("w", 14);

  await press("e");
  await p.waitForFunction(() => !document.querySelector("#lab").hidden, null, {
    polling: 50,
  });
  await btn("A2");
  assert.match(await read(), /1단계/);
  await btn("A1");
  await btn("A2");
  await shot("labDock");
  await btn("apply");
  await p.waitForFunction(
    () => document.pointerLockElement && document.querySelector("main").hidden,
    null,
    { polling: 50 },
  );
  await run(2);
  assert.deepEqual(
    await p.evaluate(() => [r.cells, r.capacity, r.interval, g.attack]),
    [2, 3, 2, 0],
  );
  await press("r", 2);
  assert.equal(await p.evaluate(() => r.cells), 3);
  await p.reload();
  await run(1);
  assert.deepEqual((await stored()).bought, ["A1", "A2"]);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.locator("#en").click({ force: true });
  await open();
  await shot("labSmall");
  await btn("goals");
  await shot("objectives");
  await btn("tree");
  await btn("reset");
  await p.keyboard.press("Escape");
  assert.deepEqual((await stored()).bought, ["A1", "A2"]);
  await open();
  await btn("reset");
  for (const id of ["A1", "B1", "C1"]) await btn(id);
  await btn("apply");
  assert.deepEqual((await stored()).bought, ["A1", "B1", "C1"]);
  await click();
  await walk("w", 87);
  await walk("d", 524);
  await press("e", 260);
  await walk("w", 95);
  await press("1", 45);
  await press("g", 2);
  assert.match(await read(), /✓ 3/);
  await press("Escape");
  await run(130);
  await click();
  assert.match(await read(), /✓ 3/);
  await press("3", 45);
  assert.match(await read(), /Used/);
}
