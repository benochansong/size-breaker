// This separate measuring build is never packaged.
import { build, preview } from "vite";
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const outDir = ".qa/performance";
const config = {
  base: "./",
  logLevel: "error",
  build: { outDir },
  preview: { host: "127.0.0.1", port: 4299, strictPort: true },
};
await build({
  ...config,
  plugins: [
    {
      name: "measure",
      enforce: "pre",
      transform(src, id) {
        if (id.endsWith("/main.ts"))
          return src + "\nObject.assign(window,{player:()=>g,reset,renderer})";
      },
    },
  ],
});
const server = await preview(config);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const report = [];
  for (const width of [1920, 1280]) {
    const p = await browser.newPage({
      viewport: { width, height: (width * 9) / 16 },
    });
    await p.addInitScript(
      (w) => localStorage.setItem("graphics", w === 1280 ? "low" : "medium"),
      width,
    );
    await p.goto("http://127.0.0.1:4299");
    await p.waitForSelector("#play");
    const first = await p.evaluate(() => {
      const gl = renderer.getContext();
      return [
        navigator.userAgent,
        gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        ),
        performance.now(),
        document.querySelector("#quality").textContent,
      ];
    });
    console.log(first);
    report.push(first);
    await p.click("#play");
    await p.waitForFunction(() => document.pointerLockElement);
    for (const scene of ["dock", "canopy", "roof", "boss", "duct"]) {
      const result = await p.evaluate(async (scene) => {
        reset(
          scene === "roof"
            ? "skyline_link"
            : scene === "boss" || scene === "duct"
              ? "atlas_07"
              : "gate_07",
        );
        const g = player();
        if (scene === "canopy") {
          g.stage = 2;
          g.patrol.enter(g);
          Object.assign(g, { x: 51, z: -19, yaw: 0.86, pitch: 0.06 });
        }
        if (scene === "roof") {
          g.mission.checkpoint = g.mission.powered = true;
          g.z = -24;
        }
        if (scene === "duct") {
          const a = g.mission.atlas;
          g.patrol.mode = "idle";
          a.plates = 0;
          a.set("inside");
          a.cooling = 45;
          Object.assign(g, {
            form: 0,
            target: 0,
            x: 400,
            z: 0,
            y: 0.3,
            pitch: 0,
            yaw: Math.PI / 2,
          });
        }
        const start = performance.now(),
          samples = [],
          calls = [];
        let last = start,
          stage = -1,
          hit = false;
        do {
          await new Promise(requestAnimationFrame);
          const now = performance.now(),
            t = (now - start) / 1000;
          if (t > 2) {
            samples.push(now - last);
            calls.push(renderer.info.render.calls);
          }
          last = now;
          g.patrol.hp = 100;
          if (scene === "dock" && Math.floor(t / 1.45) !== stage) {
            stage = Math.floor(t / 1.45);
            g.action(["Digit3", "Digit1", "Digit2"][stage % 3]);
          }
          if (scene === "canopy" && t > 4 && !hit) {
            hit = true;
            const d = g.patrol.district;
            for (const i of [1, 2])
              d.damage(g, d.parts[i].box, 100, "bench" + i);
          }
        } while (last - start < 17500);
        const pct = (a, p) =>
          +a.sort((x, y) => x - y)[Math.floor(a.length * p)].toFixed(2);
        return {
          scene,
          frames: samples.length,
          median: pct(samples, 0.5),
          p95: pct(samples, 0.95),
          calls: pct(calls, 0.5),
          ...renderer.info.memory,
          heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
          check:
            g.mission?.atlas?.mode ??
            g.patrol.district?.awning.phase ??
            g.mission?.combat ??
            g.changes,
        };
      }, scene);
      console.log(JSON.stringify(result));
      report.push(result);
      writeFileSync(
        ".qa/" + (process.argv[2] ?? "profile") + ".json",
        JSON.stringify(report, null, 2),
      );
    }
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
