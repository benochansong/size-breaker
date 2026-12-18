import * as T from "three";
import type { Game } from "./game.ts";
import type { Range } from "./range.ts";
import {
  barrier,
  containers,
  halfFov,
  pipe,
  ranges,
  controls,
} from "./patrol.ts";
import {
  scene,
  group,
  mesh,
  box,
  label,
  cam,
  ink,
  steel,
  orange,
  cyan,
  white,
} from "./world.ts";
const V = T.Vector3;
const yard = group(scene),
  yellow = 0xffbf38,
  red = 0xff4737;
// White chevrons lead from the main yard to the activation station.
for (let i = 0; i < 10; i++) {
  for (const s of [-1, 1])
    box(
      yard,
      cyan,
      5 + i * 1.8,
      0.013,
      12 + s * 0.17,
      0.47,
      0.018,
      0.065,
      true,
    ).rotation.y = s * 0.72;
}
box(yard, yellow, 22, 0.016, 14.5, 0.15, 0.02, 27, true);
for (let j = 0; j < 26; j++)
  box(yard, ink, 22, 0.029, 1.4 + j, 0.2, 0.015, 0.42);
for (let j = 0; j < 16; j++) {
  box(yard, ink, 53.9, 8, 2 + 1.68 * j, 0.24, 16, 0.18);
  box(yard, yellow, 53.71, 3, 2 + 1.68 * j, 0.12, 0.08, 1.12, true);
  for (const z of [1.08, 27.92])
    box(yard, ink, 23 + j * 2, 8, z, 0.12, 16, 0.2);
}
const east = group(yard, 53.68, 7.4, 14);
east.rotation.y = -Math.PI / 2;
label(east, "SENTINEL", 0, 0, 0, 19, 4.5);
label(east, "PATROL   /   05", 0, -2.36, 0, 11, 1.5, "#ffbb33");
label(yard, "05   PATROL  →", 17, 1.67, 19.6, 7, 1.6, "#77ffeb");
const intro = group(yard, 24, 2.6, 10.5);
intro.rotation.y = -Math.PI / 2;
label(intro, "05  /  PATROL", 0, 0, 0, 2.8, 0.77, "#60ffee");
box(yard, ink, 24, 0.775, 10.5, controls[3], 1.55, 0.72);
box(yard, cyan, 24, 1.18, 10.875, 0.71, 0.51, 0.06, true);
label(yard, "E", 24, 1.19, 10.92, 0.82, 0.53, "#061928");
label(yard, "05", 24, 2.15, 10.65, 2, 1.34, "#6effed");
for (const [x, , z, w, h, d] of containers) {
  box(yard, 0x286070, x, h / 2, z, w, h, d);
  for (const k of [-1, 1]) {
    for (let i = -w / 2 + 0.2; i < w / 2; i += 0.41)
      box(yard, steel, x + i, h / 2, z + (k * d) / 2, 0.12, h, 0.095);
    for (let i = -d / 2 + 0.2; i < d / 2; i += 0.41)
      box(yard, steel, x + (k * w) / 2, h / 2, z + i, 0.095, h, 0.12);
    box(yard, ink, x, h / 2 + k * (h / 2 - 0.1), z, w + 0.09, 0.21, d + 0.09);
  }
}
for (const [x, y, z, w, h, d] of pipe)
  box(yard, steel, x, y + h / 2, z, w, h, d);
for (const s of [-1, 1]) {
  const side = group(yard, 28 + s * 1.51, 0, 17);
  side.rotation.y = (s * Math.PI) / 2;
  label(side, "MICRO", 0, 1.45, 0, 2.54, 0.83, "#66fff4");
  box(side, cyan, 0, 0.206, 0, 2.7, 0.05, 0.04, true);
  box(yard, cyan, 28, 0.007, 17 + s * 0.74, 5, 0.012, 0.055, true);
  for (const x of [26.7, 29.3])
    box(yard, orange, x, 1.36, 17 + 1.51 * s, 0.18, 2.3, 0.05);
  mesh(
    yard,
    new T.CylinderGeometry(0.49, 0.49, 3, 24),
    steel,
    28,
    2.69,
    17 + s * 0.66,
  ).rotation.z = Math.PI / 2;
}
function robot() {
  const root = group(scene),
    base = group(root),
    head = group(root, 0, 1.96, 0);
  const wheels: T.Group[] = [];
  for (const k of [-1, 1]) {
    box(base, ink, k * 0.57, 0.39, 0, 0.38, 0.68, 1.51);
    for (let i = -1; i <= 1; i++) {
      const hub = group(base, k * 0.77, 0.39, i * 0.48);
      wheels.push(hub);
      mesh(
        hub,
        new T.CylinderGeometry(0.218, 0.218, 0.09, 12),
        steel,
        0,
        0,
        0,
      ).rotation.z = Math.PI / 2;
      box(hub, yellow, k * 0.052, 0, 0, 0.02, 0.31, 0.066);
    }
    box(base, 0xd04722, k * 0.61, 0.85, 0, 0.42, 0.29, 1.52);
    box(base, white, k * 0.61, 0.86, 0.74, 0.27, 0.072, 0.065, true);
    box(head, steel, k * 0.566, 0, 0, 0.18, 0.55, 0.72);
  }
  box(base, steel, 0, 0.91, 0, 0.95, 1, 1);
  box(base, ink, 0, 1.24, 0, 1.29, 0.42, 1.1);
  for (let i = -2; i <= 2; i++)
    box(base, yellow, 0.14 * i, 1.23, 0.565, 0.064, 0.24, 0.026);
  mesh(base, new T.CylinderGeometry(0.42, 0.42, 0.24, 16), ink, 0, 1.5, 0);
  box(head, 0xe46029, 0, 0, 0, 1.12, 0.81, 1.15);
  box(head, ink, 0, 0.166, 0.58, 1.02, 0.28, 0.055);
  const eye = box(head, cyan, 0, 0.16, 0.62, 0.77, 0.114, 0.044, true);
  const gun = group(head, 0, 0, 0.56);
  box(gun, ink, 0, 0, 0.55, 0.33, 0.31, 1.1);
  for (const z of [0.11, 0.82]) box(gun, yellow, 0, 0, z, 0.41, 0.37, 0.11);
  const tip = box(gun, red, 0, 0, 1.09, 0.37, 0.32, 0.12, true);
  const beam = box(scene, red, 0, 0, 0, 0.023, 0.023, 1, true);
  const geo = new T.BufferGeometry(),
    fanPoints = new T.BufferAttribute(new Float32Array(34 * 3), 3);
  geo.setAttribute("position", fanPoints);
  geo.setIndex(Array.from({ length: 32 }, (_, i) => [0, i + 1, i + 2]).flat());
  const fan = mesh(scene, geo, cyan, 0, 0, 0, true);
  fan.material.transparent = true;
  fan.material.opacity = 0.115;
  fan.material.side = T.DoubleSide;
  fan.material.depthWrite = false;
  fan.frustumCulled = false;
  const status = document.createElement("div");
  status.className = "bot";
  document.getElementById("hud")!.append(status);
  return {
    root,
    base,
    wheels,
    head,
    eye,
    gun,
    tip,
    beam,
    fan,
    fanPoints,
    status,
  };
}
const units = [robot(), robot()];
const bolts = Array.from({ length: 12 }, () =>
  mesh(scene, new T.SphereGeometry(0.1, 10, 8), 0xff5825, 0, 0, 0, true),
);
import { graphics } from "./look.ts";
export function drawPatrol(g: Game, r: Range) {
  const p = g.patrol;
  yard.visible = true;
  bolts.forEach((m, i) => {
    m.visible = !!p.shots[i];
    if (m.visible) m.position.copy(p.shots[i].p);
  });
  units.forEach((u, i) => {
    const b = p.bots[i];
    u.root.visible = !!b?.hp;
    u.status.hidden = true;
    u.beam.visible = u.fan.visible = false;
    if (!b?.hp) return;
    u.root.position.copy(b.pos);
    u.base.rotation.y = b.facing;
    const stagger = Math.max(0, b.stagger - p.time);
    u.root.rotation.z = stagger * 0.14 * Math.sin(stagger * 23);
    u.head.rotation.set(-b.pitch + stagger * 0.42, b.yaw, 0, "YXZ");
    for (const w of u.wheels) w.rotation.x = b.drive / 0.23;
    const remaining = b.disabled - p.time;
    const lit = p.time < p.warmup || (remaining > 0 && remaining < 1);
    const color = p.circuit
      ? steel
      : lit
        ? graphics.reduced || Math.floor(p.time * 3) % 2
          ? yellow
          : ink
        : b.fireAt
          ? red
          : b.state === "ALERT"
            ? yellow
            : b.state === "SEARCH"
              ? 0x4baaff
              : cyan;
    u.eye.material.color.setHex(color);
    u.gun.scale.z = b.disabled ? 0.2 : 1;
    u.tip.material.color.setHex(
      p.circuit === "weapons"
        ? ink
        : r.barrel === b
          ? cyan
          : b.disabled
            ? steel
            : b.fireAt
              ? white
              : orange,
    );
    if (!p.active || p.outside || p.time < p.warmup) return;
    const origin = b.muzzle;
    if (b.fireAt) {
      u.beam.visible = true;
      u.beam.position.lerpVectors(origin, b.aim, 0.5);
      u.beam.scale.z = origin.distanceTo(b.aim);
      u.beam.lookAt(b.aim);
      u.beam.material.color.setHex(b.fireAt - p.time < 0.3 ? red : yellow);
    }
    if (b.state !== "TRACK" && !stagger && !p.practice) {
      u.fan.visible = true;
      u.fan.material.color.setHex(color);
      const start = b.sensor;
      u.fanPoints.setXYZ(0, b.pos.x, 0.036, b.pos.z);
      const range = ranges[g.shift && g.target < g.form ? g.target : g.form];
      for (let k = 0; k <= 32; k++) {
        const a = b.yaw + halfFov * (k / 16 - 1);
        const dir = new V(Math.sin(a), 0, Math.cos(a));
        const end = start
          .clone()
          .addScaledVector(dir, range)
          .setY(g.body.h * 0.58);
        const d = Math.min(
          range,
          (barrier(start, end, p.cover) * range) / start.distanceTo(end),
        );
        const v = b.pos.clone().addScaledVector(dir, d);
        u.fanPoints.setXYZ(
          k + 1,
          Math.max(p.area[0], Math.min(p.area[1], v.x)),
          0.037,
          Math.max(p.area[2], Math.min(p.area[3], v.z)),
        );
      }
      u.fanPoints.needsUpdate = true;
    }
    if (
      barrier(
        cam.position,
        b.sensor,
        g.blocks.filter((o) => o !== b.hull),
      ) !== Infinity
    )
      return;
    const pin = b.sensor.add(new V(0, 1, 0)).project(cam);
    if (
      Math.abs(pin.x) > 0.95 ||
      pin.y > 0.94 ||
      pin.y < -0.65 ||
      Math.abs(pin.z) > 1
    )
      return;
    u.status.hidden = false;
    u.status.style.left = 50 + pin.x * 50 + "%";
    u.status.style.top = 50 - pin.y * 50 + "%";
    const icon = stagger
      ? "✦ " + stagger.toFixed(1) + "s"
      : b.disabled
        ? "Q  " + remaining.toFixed(1) + "s"
        : b.fireAt
          ? "◎  " + (b.fireAt - p.time).toFixed(1)
          : b.state === "PATROL"
            ? "●"
            : b.state === "SEARCH"
              ? "🔍"
              : b.state === "ALERT"
                ? "! " + Math.round(100 * b.meter) + "%"
                : "⌖";
    u.status.textContent =
      (p.circuit === "drive"
        ? "⚙ ×  "
        : p.circuit === "weapons"
          ? "⊕ ×  "
          : "") +
      icon +
      "  |  " +
      b.hp;
    u.status.style.borderColor = "#" + u.eye.material.color.getHexString();
  });
}
