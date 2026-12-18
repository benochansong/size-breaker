import * as T from "three";
import {
  floor,
  scene,
  box,
  group,
  mesh,
  label,
  ink,
  steel,
  white,
  cyan,
  orange,
} from "./world.ts";
import { roofs } from "./grid.ts";
import { buildings, District, entry } from "./district.ts";
import type { Game } from "./game.ts";
const blue = 0x299aff,
  yellow = 0xffcf39,
  red = 0xff3945;
const port = group(scene),
  consoleRoot = group(scene, entry[0], 0, entry[2]);
box(consoleRoot, steel, 0, 0.75, 0, 1, 1.5, 0.75);
for (const s of [-1, 1]) {
  box(consoleRoot, blue, 0, 1.14, s * 0.38, 0.84, 0.5, 0.04, true);
  label(
    consoleRoot,
    "07 +",
    0,
    2.12,
    s * 0.4,
    2.2,
    0.86,
    "#74d8ff",
  ).rotation.y = s > 0 ? 0 : Math.PI;
}
const model = new District();
const ground = floor.clone();
ground.geometry = new T.PlaneGeometry(60, 48);
ground.position.set(54, 0, -25);
port.add(ground);
for (const [i, [x, y, z, w, h, d]] of buildings.entries()) {
  const solid = box(port, i < 4 ? 0x364959 : steel, x, y + h / 2, z, w, h, d);
  if (roofs.includes(buildings[i])) {
    solid.material.transparent = true;
    solid.material.opacity = 0.23;
    solid.material.depthWrite = false;
  }
  if (i < 4) box(port, blue, x, y + h - 0.5, z, w + 0.1, 0.14, d + 0.1, true);
  if (i >= 8 && i <= 10) {
    for (const y of [1.25, 2.5, 3.75])
      box(port, ink, x, y, z, w + 0.03, 0.09, d + 0.16);
    for (let j = -3.7; j < 4; j += 0.6)
      box(port, ink, x + j, 2.5, z, 0.08, 5, d + 0.12);
  }
}
for (const x of [33, 54, 75]) {
  label(port, "07", x, 9, -48.9, 9, 6, "#adc3d9");
  for (let i = 0; i < 3; i++)
    box(port, blue, x - 2 + i * 2, 2, -48.88, 1.6, 0.22, 0.1, true);
  const crane = group(port, x, 0, -58);
  for (const s of [-1, 1]) {
    box(crane, steel, s * 3, 12, 0, 1, 24, 1).rotation.z = s * 0.17;
    box(crane, ink, s * 7, 21, 0, 0.11, 8, 0.11);
  }
  box(crane, steel, 0, 25, 0, 21, 1.4, 1.6);
  box(crane, yellow, 1, 27, 0, 4, 2, 2);
  box(crane, ink, 0, 17, 0, 16, 0.6, 0.6);
  batch(crane);
}
for (const x of [46.5, 61.5])
  for (let i = 0; i < 12; i++)
    box(port, white, x, 0.012, -3 - i * 4, 0.17, 0.02, 2.8);
for (const z of [-9, -19, -31, -38])
  for (const s of [-1, 1]) {
    box(port, blue, 54 + s * 0.62, 0.025, z, 0.44, 0.025, 2, true).rotation.y =
      s * 0.76;
    box(port, blue, 54 + s * 7.4, 0.03, z, 0.27, 0.02, 1, true);
  }
for (const i of [2.4, 3])
  mesh(
    port,
    new T.RingGeometry(i - 0.18, i, 64),
    blue,
    54,
    0.035,
    -44,
    true,
  ).rotation.x = -Math.PI / 2;
for (const s of [-1, 1]) {
  box(port, blue, 54 + 3.3 * s, 2, -45, 0.25, 4, 0.25, true);
  label(
    port,
    "MICRO",
    57,
    0.86,
    -14 + s * 3.02,
    2.6,
    0.8,
    "#71ffeb",
  ).rotation.y = s > 0 ? 0 : Math.PI;
}
label(port, "↑  07", 54, 3, -46, 5, 1.6, "#70eaff");
label(port, "A", 33, 9, -19.98, 4, 4);
label(port, "A", 36.6, 10, -27, 5, 5).rotation.y = Math.PI / 2;
label(port, "B", 78, 3, -34.9, 4, 3);
import { batch } from "./look.ts";
batch(port);
const pieces = model.parts.map(({ box: [x, y, z, w, h, d] }, i) => {
  const root = group(port, x, y, z);
  box(root, steel, 0, h / 2, 0, w, h, d);
  for (const s of [-1, 1]) {
    const side = group(root);
    side.rotation.y = s > 0 ? 0 : Math.PI;
    for (let j = 0; j < h - 0.2; j += 0.85)
      box(
        side,
        orange,
        0,
        j + 0.4,
        d / 2 + 0.015,
        w * 0.81,
        0.32,
        0.04,
      ).rotation.z = 0.32;
    if (i)
      for (let j = 0; j < h - 0.2; j += 0.84)
        box(
          side,
          orange,
          w / 2 + 0.01,
          j + 0.43,
          0,
          0.04,
          0.32,
          d * 0.84,
        ).rotation.x = 0.4;
  }
  const stud = box(
    root,
    yellow,
    0,
    h - 0.24,
    0,
    w + 0.12,
    0.28,
    d + 0.12,
    true,
  );
  const crack = box(root, ink, 0, h * 0.58, 0, w + 0.1, 0.12, d + 0.12);
  crack.rotation.z = -0.45;
  return { root, stud, crack };
});
const awning = group(port, 41, 5, -27);
const roof = box(awning, 0x5988a5, 0, 0.275, 0, 8, 0.55, 10);
roof.material.transparent = true;
for (let i = -4; i <= 4; i++) box(awning, ink, 0, 0.26, i, 8.1, 0.59, 0.12);
label(awning, "A   /   01", 4.1, 0.28, 0, 3.2, 0.5).rotation.y = Math.PI / 2;
const mast = group(port, 70, 0, -25);
box(mast, steel, 0, 6, 0, 1.45, 12, 1.45);
for (let j = 0; j < 6; j++)
  box(mast, j === 5 ? red : ink, 0, j * 2 + 1.6, 0, 1.6, 0.4, 1.6, true);
label(mast, "B", 0, 9, 0.74, 1.25, 1.4);
label(mast, "B", -0.74, 9, 0, 1.25, 1.4).rotation.y = -Math.PI / 2;
const trucks = model.trucks.map(() => {
  const t = group(port);
  box(t, ink, 0, 0.66, 0, 4, 0.54, 2.4);
  box(t, 0x107c91, 0.58, 1.66, 0, 2.8, 1.84, 2.25);
  box(t, yellow, -1.35, 1.55, 0, 1.28, 1.95, 2.32);
  box(t, ink, -1.38, 1.87, 0, 1.3, 0.74, 2.34);
  for (const s of [-1, 1]) {
    for (const x of [-1.25, 1.25])
      mesh(
        t,
        new T.CylinderGeometry(0.47, 0.47, 0.24, 16),
        ink,
        x,
        0.47,
        s * 1.11,
      ).rotation.x = Math.PI / 2;
    box(t, cyan, -2, 0.95, s * 0.85, 0.07, 0.19, 0.4, true);
    for (let i = -2; i <= 2; i++)
      box(t, orange, 2, 1.53, i * 0.41, 0.04, 1, 0.2).rotation.x = 0.32;
    label(t, "AUTO", 0.55, 1.74, s * 1.14, 2, 0.65).rotation.y =
      s > 0 ? 0 : Math.PI;
  }
  return t;
});
function zone(x: number, z: number, w: number, d: number, dir = 0) {
  const root = group(port, x, 0.055, z);
  for (let j = 0; j < d; j++)
    box(
      root,
      red,
      0,
      0,
      j - d / 2 + 0.5,
      w - 0.06,
      0.02,
      0.23,
      true,
    ).rotation.y = 0.33 / w;
  for (const s of [-1, 1]) {
    box(root, red, (s * w) / 2, 0, 0, 0.08, 0.03, d, true);
    if (dir)
      box(
        root,
        yellow,
        s * 0.38,
        0.025,
        dir * 4,
        0.3,
        0.02,
        1.6,
        true,
      ).rotation.y = -s * 0.66 * dir;
  }
  for (const s of [-1, 1])
    box(
      root,
      red,
      0,
      0.084,
      0,
      0.14,
      0.02,
      Math.min(w, d) * 0.88,
      true,
    ).rotation.y = s * 0.78;
  if (dir) {
    const fan = mesh(
      root,
      new T.RingGeometry(0.1, 11.9, 24, 1, Math.PI / 2 - 0.062, 0.124),
      red,
      0,
      -0.014,
      -dir * 6,
      true,
    );
    fan.rotation.x = (dir * Math.PI) / 2;
    fan.material.side = T.DoubleSide;
    fan.material.transparent = true;
    fan.material.opacity = 0.32;
  }
  return root;
}
import { graphics } from "./look.ts";
const skid = model.trucks.map(() =>
  [-1, 1].map(() => box(port, 0x252a30, 0, 0.016, 0, 0.21, 0.011, 0.1)),
);
const zones = [
  zone(41, -27, 8, 10),
  zone(70, -31, 1.6, 12, -1),
  zone(70, -19, 1.6, 12, 1),
];
const rubble = [group(port, 41, 0, -27), group(port, 70, 0, -25)];
for (let i = 0; i < 10; i++) {
  box(
    rubble[0],
    steel,
    i % 2 ? 2 : -2,
    0.09,
    Math.floor(i / 2) * 2 - 4,
    3.6,
    0.17,
    1.65,
  ).rotation.y = 0.1 * Math.sin(i);
  box(
    rubble[1],
    steel,
    0.25 * Math.sin(i),
    0.15,
    i * 1.2 + 0.6,
    1.32,
    0.3,
    1.09,
  ).rotation.y = 0.2 * Math.cos(i);
}
const arrow = group(port),
  line = box(arrow, cyan, 0, 0, 0, 0.12, 0.07, 1, true),
  end = group(arrow);
for (const s of [-1, 1])
  box(end, cyan, 0.35 * s, 0, -0.38, 0.15, 0.08, 1.2, true).rotation.y =
    -s * 0.76;
mesh(
  end,
  new T.RingGeometry(0.75, 0.86, 32),
  yellow,
  0,
  0,
  0,
  true,
).rotation.x = -Math.PI / 2;
export function drawDistrict(g: Game) {
  consoleRoot.visible = g.stage === 2 && !g.patrol.district;
  const d = g.patrol.district;
  port.visible = !!d;
  if (!d) return;
  const { parts, awning: a, tower: b } = d;
  const blink = graphics.reduced || Math.sin(g.time * 5) > 0;
  pieces.forEach(({ root, stud, crack }, i) => {
    const p = parts[i];
    root.visible = !!p.hp;
    crack.visible = p.stage === "bent";
    root.rotation.z = crack.visible ? 0.04 : 0;
    stud.visible = (i !== 1 && i !== 2) || !!parts[3 - i].hp || blink;
  });
  awning.visible = a.phase !== "down";
  // Show the patrol crossing beneath the roof from the high Titan camera.
  const overhead = g.body.h > 6 && (!parts[1].hp || !parts[2].hp);
  roof.material.opacity = overhead ? 0.26 : 1;
  roof.material.depthWrite = !overhead;
  awning.position.y = a.boxes[0]?.[1] ?? 0;
  awning.rotation.x =
    a.phase === "up" ? (!parts[1].hp ? 0.06 : !parts[2].hp ? -0.06 : 0) : 0;
  mast.visible = b.phase !== "down";
  mast.rotation.x = b.dir * (b.phase === "warn" ? 0.04 : b.angle);
  rubble[0].visible = !awning.visible;
  rubble[1].visible = !mast.visible;
  rubble[1].scale.z = b.dir || 1;
  zones.forEach((o, i) => {
    const f = i ? b : a;
    o.visible =
      g.patrol.time < 3 ||
      ((f.phase === "warn" || f.phase === "fall") &&
        (!i || f.dir === (i === 1 ? -1 : 1)));
    o.position.y = blink ? 0.06 : 0.04;
  });
  trucks.forEach((o, i) => {
    const t = d.trucks[i];
    const [x, , z] = model.trucks[i].box,
      dx = t.box[0] - x,
      dz = t.box[2] - z;
    skid[i].forEach((o, k) => {
      o.scale.z = Math.hypot(dx, dz);
      o.visible = o.scale.z > 0.3;
      o.rotation.y = Math.atan2(dx, dz);
      o.position.set(
        x + dx * 0.5 + (k ? 1 : -1) * Math.cos(o.rotation.y),
        0.016,
        z + dz * 0.5 - (k ? 1 : -1) * Math.sin(o.rotation.y),
      );
    });
    o.position.set(t.box[0], t.box[1], t.box[2]);
    o.rotation.z = t.v.y * 0.045;
  });
  const aim = g.form === 2 && d.preview(g);
  arrow.visible = !!aim;
  if (aim) {
    arrow.position.copy(aim.a).setY(2.72);
    arrow.rotation.y = Math.atan2(aim.dir.x, aim.dir.z);
    line.scale.z = aim.d;
    line.position.z = aim.d / 2;
    end.position.z = aim.d;
  }
}
