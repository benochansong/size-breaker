import { chromium, firefox } from "playwright";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const build = JSON.parse(
  readFileSync(".qa/current-build.json", "utf8").replace(/^\uFEFF/, ""),
);
const root = build.folder + "/unpacked/game/";
const sha = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex").toUpperCase();
assert.equal(sha(build.folder + "/game.zip"), build.sha256);
for (const file of build.files)
  assert.equal(sha(root + file), sha(build.folder + "/site/" + file));
const path = "/nested/arcade/game/",
  errors = [],
  seen = new Set();
const server = createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  if (req.url === "/host") {
    res.setHeader("Content-Type", "text/html");
    return res.end(
      '<style>*{margin:0;border:0}iframe{width:100%;height:100%}button{position:absolute;right:0;padding:5px}</style><button onclick="document.querySelector(\'iframe\').requestFullscreen()">Full</button><iframe src="' +
        path +
        '" sandbox="allow-pointer-lock allow-same-origin allow-scripts" allow="autoplay; fullscreen"></iframe>',
    );
  }
  const file = req.url.slice(path.length) || "index.html";
  if (!req.url.startsWith(path) || !build.files.includes(file)) {
    errors.push(req.url);
    res.writeHead(404);
    return res.end();
  }
  seen.add(file);
  res.setHeader(
    "Content-Type",
    {
      html: "text/html",
      js: "text/javascript",
      css: "text/css",
      jpg: "image/jpeg",
    }[file.split(".").pop()] ?? "text/plain",
  );
  res.end(readFileSync(root + file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
const wait = (f, fn) =>
  f.waitForFunction(fn, null, { polling: 40, timeout: 6000 });
const lock = (f) =>
  wait(
    f,
    () => document.pointerLockElement && document.querySelector("main").hidden,
  );
const unlocked = (f) => wait(f, () => !document.pointerLockElement);
const lang = (f) => f.evaluate(() => document.documentElement.lang);
const click = (f, id) =>
  f.locator("#" + id).click({ force: true, timeout: 3500 });
const frame = (p) => p.frames().find((f) => f.url().endsWith(path));
async function open(b, embed, locale, manual = false, seed = null) {
  const p = await b.newPage({ locale, viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(base) && !r.url().startsWith("data:"))
      errors.push(r.url().slice(0, 100));
  });
  p.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("[i18n]"))
      errors.push(m.text());
  });
  await p.addInitScript(
    ({ manual, seed, path }) => {
      if (location.pathname !== path && (manual || seed)) return;
      if (seed === "denied")
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new Error("storage denied");
          },
        });
      else if (seed && !sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "yes");
        if (seed === "skills")
          localStorage.setItem(
            "size-breaker.cores",
            JSON.stringify({
              version: 1,
              earned: ["target_sweep", "through_ring", "chain_reaction"],
              bought: ["A1", "A2"],
              completed: [],
            }),
          );
        else localStorage.setItem("lang", seed);
      }
      window.contexts = [];
      window.AudioContext = class extends AudioContext {
        constructor(...args) {
          super(...args);
          contexts.push(this);
        }
      };
      if (!manual) return;
      let now, next;
      const clock = performance.now.bind(performance);
      performance.now = () => now ?? clock();
      window.requestAnimationFrame = (cb) => {
        next = cb;
        return 1;
      };
      window.advance = (n, chunk) => {
        now ??= performance.now();
        while (n > 0) {
          const ticks = Math.min(chunk, n);
          now += (ticks * 1000) / 120;
          next(now);
          n -= ticks;
        }
      };
    },
    { manual, seed, path },
  );
  await p.goto(base + (embed ? "/host" : path));
  const f = frame(p);
  await wait(f, () => !document.querySelector("#boot"));
  return { p, f };
}
async function run(b, embed) {
  const { p, f } = await open(
    b,
    embed,
    embed ? "ko-KR" : "en-US",
    true,
    embed ? null : "skills",
  );
  assert.equal(await lang(f), "en");
  const commands = JSON.parse(readFileSync("test/campaign-input.json"));
  let i = 0;
  try {
    for (const [type, n, x, y] of commands) {
      i++;
      if (type === "click") {
        await unlocked(f);
        await click(f, n);
        if (n === "play" || n === "nextStage") await lock(f);
        continue;
      }
      await f.evaluate(
        ([type, n, x, y]) => {
          if (type === "frame") advance(n, x);
          else if (type.startsWith("key"))
            window.dispatchEvent(
              new KeyboardEvent(type, { code: n, bubbles: true }),
            );
          else
            document
              .querySelector("canvas")
              .dispatchEvent(
                new MouseEvent(type, {
                  button: n,
                  bubbles: true,
                  movementX: x,
                  movementY: y,
                }),
              );
        },
        [type, n, x, y],
      );
    }
    const result = await f.locator("#result").innerText();
    const record = await f.evaluate(() =>
      JSON.parse(localStorage.getItem("size-breaker.cores")),
    );
    console.log(embed ? "iframe" : "direct", result, record);
    assert.match(result, /3\/3/);
    assert.match(result, /5\/5/);
    assert.equal(record.completed.length, 5);
    assert.equal(record.earned.length, embed ? 1 : 4);
    assert.equal(record.bought.length, embed ? 0 : 2);
    await p.reload();
    const fresh = frame(p);
    await fresh.evaluate(() => advance(2, 10));
    await click(fresh, "campaign");
    for (const btn of await fresh.locator("[data-stage]").all()) {
      await btn.click({ force: true });
      await fresh.locator("#scene").evaluate((img) => img.decode());
    }
  } catch (e) {
    console.log("step", i, await frame(p).locator("body").innerText(), errors);
    throw e;
  } finally {
    await p.close();
  }
}
async function smoke(b, embed) {
  const { p, f } = await open(b, embed, embed ? "ko-KR" : "en-US");
  assert.equal(await lang(f), "en");
  if (embed) {
    await p.click("button");
    await wait(p, () => document.fullscreenElement);
    await p.evaluate(() => document.exitFullscreen());
    await p.setViewportSize({ width: 800, height: 450 });
    await p.setViewportSize({ width: 1366, height: 768 });
  }
  await click(f, "play");
  await lock(f);
  await wait(f, () => contexts.length === 1 && contexts[0].state === "running");
  await p.mouse.down({ button: "right" });
  await p.mouse.up({ button: "right" });
  await wait(
    f,
    () => document.getElementById("objective").innerText.length > 0,
  );
  assert.doesNotMatch(await f.innerText("#objective"), /[가-힣]/);
  await p.keyboard.press("Escape");
  await unlocked(f);
  await click(f, "ko");
  await click(f, "play");
  await lock(f);
  await p.keyboard.press("r");
  await wait(f, () =>
    /[가-힣]/.test(document.getElementById("objective").innerText),
  );
  await p.reload();
  const g = frame(p);
  assert.equal(await lang(g), "ko");
  await click(g, "play");
  await lock(g);
  await p.keyboard.press("r");
  await p.keyboard.press("Escape");
  await unlocked(g);
  await click(g, "settings");
  await click(g, "prefEn");
  await p.keyboard.press("Escape");
  await click(g, "play");
  await lock(g);
  await wait(g, () =>
    /[a-z]/.test(document.getElementById("objective").innerText),
  );
  await p.reload();
  assert.equal(await lang(frame(p)), "en");
  await p.close();
  console.log(
    "language, audio context, pointer lock, reload",
    embed ? "iframe + fullscreen" : "direct",
  );
}
async function faults(b) {
  for (const seed of ["ko-KR", "en-GB", "zz", "denied"]) {
    const { p, f } = await open(b, true, "ko-KR", false, seed);
    assert.equal(await lang(f), seed === "ko-KR" ? "ko" : "en");
    if (seed === "denied") {
      await click(f, "ko");
      assert.match(await f.innerText("#session"), /기록/);
      await click(f, "play");
      await lock(f);
    } else if (seed !== "zz")
      assert.equal(await f.evaluate(() => localStorage.lang), await lang(f));
    await p.close();
  }
  const p = await b.newPage();
  await p.addInitScript(() => {
    localStorage.lang = "ko";
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : get.call(this, type, ...args);
    };
  });
  await p.goto(base + path);
  await p.waitForSelector("#boot button");
  assert.match(await p.innerText("#boot"), /다시 시도/);
  await p.close();
  console.log("storage and WebGL error recovery text OK");
}
try {
  for (const name of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ["chrome", "msedge", "firefox"]) {
    const b =
      name === "firefox"
        ? await firefox.launch({
            firefoxUserPrefs: { "webgl.force-enabled": true },
          })
        : await chromium.launch({
            channel: name,
            args: ["--enable-unsafe-swiftshader"],
          });
    console.log(name, b.version(), build.sha256);
    try {
      if (name !== "firefox") await run(b, name === "chrome");
      await smoke(b, false);
      await smoke(b, true);
      if (name === "chrome") await faults(b);
      assert.deepEqual(errors, []);
      console.log("files loaded", seen);
    } finally {
      await b.close();
    }
  }
} finally {
  console.log("errors", errors.slice(0, 6));
  server.close();
}
