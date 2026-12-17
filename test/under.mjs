import assert from "node:assert/strict";
export async function infiltrate({
  p,
  walk,
  run,
  press,
  turn,
  click,
  punch,
  read,
}) {
  const s = () =>
    p.evaluate(() => {
      const b = g.patrol,
        d = b.district,
        u = b.grid;
      return {
        x: g.x,
        z: g.z,
        t: b.time,
        bot: b.bots[0].pos,
        form: g.form,
        focus: u.focus(g),
        open: u.open,
        watch: u.watch,
        remaining: u.until - b.time,
        passed: u.passed,
        bonus: u.bonus,
        alarms: u.alarms,
        kills: d.kills,
        phase: d.awning.phase,
      };
    });
  const snap = async (k) => {
    console.log(k, await s());
    if (process.env.SCREEN) await p.screenshot({ path: ".qa/" + k + ".jpg" });
  };
  await p.evaluate(() => (window.chunk = 10));
  await turn(655);
  const go = async (axis, n, speed = 1.3) => {
    const diff = n - (await s())[axis],
      count = Math.round((Math.abs(diff) * 120) / speed);
    if (count)
      await walk(
        axis === "x" ? (diff > 0 ? "d" : "a") : diff > 0 ? "s" : "w",
        count,
      );
  };
  const wait = async (period, target) => {
    const t = (await s()).t;
    await run(Math.round(((target - (t % period) + period) % period) * 120));
  };
  await go("z", -19.5, 10);
  await press("1", 40);
  await go("z", -14);
  await turn(-655);
  await walk("w", 194);
  await press("3");
  await press("2");
  assert.equal((await s()).form, 0);
  await snap("laser");
  await wait(3.6, 1.8);
  await walk("w", 129);
  await wait(3.6, 0.05);
  await walk("w", 231);
  await snap("turn");
  assert.deepEqual((await s()).passed, [true, true]);
  await turn(655);
  await go("z", -14.8);
  await wait(4.5, 2.03);
  await walk("w", 161);
  await go("x", 51.47);
  await wait(4.5, 1.74);
  await go("x", 51.08);
  await go("z", -18.54, 1.13);
  await snap("room");
  await go("z", -18.55);
  await go("x", 51.21);
  await turn(655);
  await press("e");
  await snap("monitor");
  assert.equal((await s()).watch, "westCam");
  for (let i = 0; i < 85; i++) {
    const { bot } = await s();
    if (bot.x > 38.7 && bot.x < 44 && bot.z > -31 && bot.z < -23) break;
    await run(60);
  }
  await snap("observe");
  await press("e");
  await turn(-655);
  await go("x", 51.09);
  assert.equal((await s()).focus, "drive");
  await p.keyboard.down("e");
  await run(72);
  await p.keyboard.up("e");
  const cut = await s();
  assert.ok(cut.bonus, JSON.stringify(cut));
  await press("Escape");
  await run(30);
  await p.locator("#ko").click({ force: true });
  await click();
  await go("z", -18.45);
  await turn(-655);
  await walk("w", 174);
  await press("e");
  assert.ok((await s()).open);
  await walk("w", 55);
  console.log("exit time", (await s()).t - cut.t);
  await turn(655);
  await go("x", 48.12);
  await go("z", -22.12);
  await press("3", 40);
  await snap("outside");
  assert.equal((await s()).form, 2, await read());
  await go("z", -30, 10);
  await turn(-655);
  await punch();
  await run(43);
  await snap("startFall");
  await run(97);
  await snap("relayWin");
  assert.equal((await s()).kills[1]?.source, "awning");
}
