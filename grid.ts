import type { Game } from "./game.ts";
import { Vector3 as V } from "three";
const eps = 1e-8;
export const beams = [54.45, 52.9];
export const hatch = [49, 0, -18.45, 0.04, 0.22, 0.6];
// Flat service trenches under steel grilles, sharing the existing drain floor.
const slab = (l: number, r: number, n: number, s: number, y = 0, h = 0.22) => [
  (l + r) / 2,
  y,
  (n + s) / 2,
  r - l,
  h,
  s - n,
];
export const roofs = [
  slab(50.66, 55.5, -14.34, -13.66, 0.22, 0.055),
  slab(50.66, 51.34, -18.11, -14.34, 0.22, 0.055),
  slab(48.8, 51.46, -18.79, -18.11, 0.22, 0.055),
  ...[-14.7, -16.25].map((z) =>
    slab(51.34, 51.66, z - 0.3, z + 0.3, 0.22, 0.055),
  ),
];
export const trench = [
  ...roofs,
  slab(50.66, 55.5, -13.7, -13.66),
  slab(51.3, 55.5, -14.34, -14.3),
  slab(50.66, 50.7, -18.15, -13.7),
  slab(51.3, 51.34, -14.4, -14.3),
  slab(51.3, 51.34, -15.95, -15),
  slab(51.3, 51.34, -18.11, -16.55),
  ...[-14.7, -16.25].flatMap((z) => [
    slab(51.62, 51.66, z - 0.3, z + 0.3),
    slab(51.3, 51.62, z - 0.3, z - 0.26),
    slab(51.3, 51.62, z + 0.26, z + 0.3),
  ]),
  slab(48.8, 50.7, -18.15, -18.11),
  slab(51.3, 51.46, -18.15, -18.11),
  slab(48.8, 51.46, -18.79, -18.75),
  slab(51.42, 51.46, -18.75, -18.15),
  slab(49.6, 51.5, -19.18, -18.79, 0, 1.15),
];
export const controls = {
  weapons: new V(50.91, 0.078, -18.725),
  drive: new V(51.09, 0.078, -18.725),
  westCam: new V(51.395, 0.085, -18.55),
  eastCam: new V(51.395, 0.085, -18.35),
  hatch: new V(49.04, 0.075, -18.45),
};
type Device = keyof typeof controls;
type Circuit = "weapons" | "drive";
const cycle = (t: number, d: number) => (((t + eps) % d) + d) % d;
export function phase(t: number, index: number) {
  const f = cycle(t + index * 1.8, 3.6);
  return f < 1.6 ? "laser" : f < 3 ? "go" : "warning";
}
export function strong(t: number) {
  return cycle(t, 4.5) < 2;
}
// Intersect the swept body with the sheet, then clip that interval to the live pulse.
export function trips(
  i: number,
  start: number,
  dt: number,
  x: number,
  end: number,
  r = 0.022,
) {
  const d = end - x,
    a = beams[i] - x;
  if (!d)
    return (
      Math.abs(a) <= r &&
      (phase(start, i) === "laser" || phase(start + dt, i) === "laser")
    );
  const u = (a - r) / d,
    v = (a + r) / d;
  const lo = Math.max(0, Math.min(u, v)),
    hi = Math.min(1, Math.max(u, v));
  if (lo > hi) return false;
  const t = start + lo * dt;
  return (
    phase(t, i) === "laser" ||
    3.6 - cycle(t + 1.8 * i, 3.6) <= (hi - lo) * dt + eps
  );
}
export function sheltered(x: number, y: number, z: number) {
  return (
    y < 0.18 &&
    ((x >= 55.5 && x < 58.5 && z >= -17 && z <= -11) ||
      roofs.some(
        ([cx, , cz, w, , d]) =>
          Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2,
      ))
  );
}
export function inFan(x: number, z: number) {
  return Math.abs(x - 51) <= 0.3 && z <= -14.75 && z >= -17.85;
}
export class Grid {
  progress = 0;
  alarms = 0;
  passed = [false, false];
  open = false;
  choice?: Circuit;
  until = 0;
  watch?: "westCam" | "eastCam";
  holding?: Circuit;
  held = 0;
  camera = 0;
  rotor = 0;
  lastX = 57;
  lastZ = -6;
  get bonus() {
    return !!this.choice && !this.alarms && this.passed.every(Boolean);
  }
  active(t: number) {
    return t + eps < this.until ? this.choice : undefined;
  }
  inside(g: Game) {
    return g.form === 0 && sheltered(g.x, g.y, g.z);
  }
  wind(g: Game) {
    return this.inside(g) && inFan(g.x, g.z)
      ? strong(g.patrol.time)
        ? g.buffs.wind
        : 0.18
      : 0;
  }
  focus(g: Game) {
    if (!this.inside(g) || g.shift || this.watch) return;
    const eye = new V(g.x, g.y + 0.0693, g.z),
      dir = new V(
        -Math.sin(g.yaw) * Math.cos(g.pitch),
        -Math.sin(g.pitch),
        -Math.cos(g.yaw) * Math.cos(g.pitch),
      );
    let target: Device | undefined,
      best = 0.91;
    for (const k of Object.keys(controls) as Device[]) {
      if (k === "hatch" && (this.open || g.x <= 49.02)) continue;
      if (
        (k === "drive" || k === "weapons") &&
        (this.choice || !g.patrol.living.length)
      )
        continue;
      const v = controls[k].clone().sub(eye);
      if (v.length() > 0.25) continue;
      const dot = v.normalize().dot(dir);
      if (dot > best) {
        best = dot;
        target = k;
      }
    }
    return target;
  }
  cancel() {
    this.holding = undefined;
    this.held = 0;
    this.watch = undefined;
  }
  use(g: Game) {
    if (this.watch) {
      this.cancel();
      return true;
    }
    const k = this.focus(g);
    if (!k) return false;
    if (k === "hatch") {
      this.open = true;
      g.events.push("open");
    } else if (k === "westCam" || k === "eastCam") this.watch = k;
    else {
      this.holding = k;
      this.held = 0;
    }
    return true;
  }
  tick(g: Game, dt: number) {
    const p = g.patrol,
      t = p.time,
      prior = t - dt;
    const x = this.lastX,
      z = this.lastZ;
    this.lastX = g.x;
    this.lastZ = g.z;
    this.rotor += dt * (strong(t) ? 21 : 4);
    this.camera +=
      Math.sign(+this.inside(g) - this.camera) *
      Math.min(dt * 6, Math.abs(+this.inside(g) - this.camera));
    if (this.active(prior) && !this.active(t))
      for (const b of p.living) {
        b.replan = 0;
        b.nodes = [];
      }
    if (!this.inside(g)) {
      this.cancel();
      return;
    }
    if (g.x < 55.5)
      this.progress = Math.max(
        this.progress,
        g.z < -18.1 ? 3 : g.x < 51.7 && g.z < -14.3 ? 2 : 1,
      );
    if (
      Math.abs(g.z + 14) <= 0.3 &&
      Math.abs(z + 14) <= 0.3 &&
      Math.abs(g.x - x) < 0.1
    ) {
      for (let i = 0; i < 2; i++) {
        const b = beams[i];
        if (
          phase(prior, i) !== "warning" &&
          phase(t, i) === "warning" &&
          Math.abs(g.x - b) < 1.65
        )
          g.events.push("laserCue");
        if (trips(i, prior, dt, x, g.x)) {
          this.alarms++;
          g.x = this.lastX = b + (x < b ? -0.48 : 0.48);
          g.z = this.lastZ = -14;
          g.y = g.vy = 0;
          g.moving = false;
          this.cancel();
          g.events.push("trip");
          g.note("alarmPad");
          return;
        }
        if (x >= b - 0.022 && g.x < b - 0.022 && (!i || this.passed[0]))
          this.passed[i] = true;
      }
    }
    if (this.holding) {
      if (this.holding !== this.focus(g)) {
        this.cancel();
        return;
      }
      this.held += dt;
      if (this.held + eps >= 0.6) {
        this.choice = this.holding;
        this.until = t + 15;
        this.progress = 4;
        if (this.choice === "weapons") for (const b of p.living) b.fireAt = 0;
        this.cancel();
        g.events.push("cut");
      }
    }
  }
}
