import * as T from "three";
import { Chain, rig, ids } from "./chain.ts";
import {
  scene,
  mesh,
  box,
  group,
  label,
  ink,
  steel,
  cyan,
  orange,
  white,
} from "./world.ts";
const { x, y, z, radius } = rig,
  gold = 0xffbd22;
const fixed = group(scene);
const labelAt = (
  s: string,
  X: number,
  Y: number,
  Z: number,
  w: number,
  h: number,
  c?: string,
) => label(fixed, s, X, Y, Z, w, h, c);
labelAt("CHAIN   /   04", -32, 9, 1.04, 13, 3.4, "#ffb62d");
labelAt("←  CHAIN  04", -17, 1.55, 10.65, 7, 1.44, "#ffc24b");
labelAt("04   /   CHAIN", -31.76, 0.016, 19.55, 4, 0.82, "#ffc24b").rotation.x =
  -Math.PI / 2;
for (let i = 0; i < 16; i++) {
  box(fixed, gold, -15 - i, 0.01, 15, 0.62, 0.015, 0.095, true);
  if (i % 4 === 0)
    for (const s of [-1, 1])
      box(
        fixed,
        gold,
        -15 - i,
        0.012,
        15 + s * 0.13,
        0.45,
        0.016,
        0.08,
        true,
      ).rotation.y = -s * 0.65;
}
for (let i = 0; i < 4; i++)
  box(fixed, gold, -31.76, 0.01, 16 + i, 0.08, 0.016, 0.46, true);
box(fixed, gold, -31.76, 0.01, 20.49, 2.75, 0.016, 0.08, true);
box(fixed, cyan, -31.76, 0.014, 20.49, 0.095, 0.018, 0.58, true);
for (let i = 0; i < 10; i++) {
  box(fixed, ink, -41 + 2 * i, 8, 1.01, 0.13, 16, 0.12);
  box(fixed, gold, -41 + 2 * i, 4.4, 1.12, 1.4, 0.065, 0.03, true);
}
for (const [cx, , cz, w, h, d] of [rig.rail, rig.side]) {
  const side = d > w,
    len = side ? d : w;
  for (const Y of [0.29, h - 0.05])
    box(fixed, Y > 0.5 ? gold : ink, cx, Y, cz, w, 0.08, d, true);
  for (let i = -len / 2; i <= len / 2; i += 1.65)
    box(
      fixed,
      ink,
      cx + (side ? 0 : i),
      h / 2,
      cz + (side ? i : 0),
      0.105,
      h,
      0.105,
    );
}
for (const s of [-1, 1]) {
  box(fixed, steel, x, 1.45, z + s * 0.86, 0.48, 2.9, 0.28);
  box(fixed, gold, x, 0.24, z + s * 0.86, 1.3, 0.48, 0.6);
  for (let i = 0; i < 19; i++)
    box(
      fixed,
      gold,
      x + i * 0.75,
      0.014,
      z + s * 1.57,
      0.5,
      0.018,
      0.087,
      true,
    );
}
function cylinder(
  parent: T.Object3D,
  c: number,
  X: number,
  Y: number,
  Z: number,
  r: number,
  len: number,
) {
  const m = mesh(parent, new T.CylinderGeometry(r, r, len, 32), c, X, Y, Z);
  m.rotation.x = Math.PI / 2;
  return m;
}
const deck = group(scene, x, y, z);
box(deck, gold, 3.5, -0.12, 0, 7, 0.24, 2);
box(deck, ink, 3.5, -0.22, 1.01, 6.92, 0.053, 0.035);
for (let i = 0; i < 10; i++)
  box(deck, ink, 0.44 + i * 0.68, -0.095, 1.02, 0.082, 0.21, 0.03).rotation.z =
    0.46;
cylinder(fixed, steel, x, y, z, 0.38, 2.35);
cylinder(fixed, gold, x, y, z + 1.21, 0.21, 0.11);
for (let i = 0; i < 4; i++)
  for (const s of [-1, 1])
    box(deck, ink, 2.9 + i, 0.015, s * 0.17, 0.53, 0.024, 0.11).rotation.y =
      s * 0.7;
const drum = group(scene);
cylinder(drum, 0x778da1, 0, 0, 0, radius - 0.03, 1.56);
for (const s of [-1, 1]) {
  cylinder(drum, ink, 0, 0, 0.69 * s, radius, 0.14);
  cylinder(drum, steel, 0, 0, 0.792 * s, 0.61, 0.045);
}
cylinder(drum, ink, 0, 0, 0.83, 0.22, 0.07);
for (let i = 0; i < 3; i++) {
  const axis = group(drum);
  axis.rotation.z = (2 * Math.PI * i) / 3;
  box(axis, gold, 0, 0.41, 0.83, 0.11, 0.33, 0.03, true);
}
const pieces = ids.map((id) => {
  const [X, , Z, w, h, d] = rig[id],
    p = group(scene, X, 0, Z);
  if (id === "lock") {
    box(p, 0xba401e, 0, h / 2, 0, w, h, d);
    for (const k of [-1, 1]) {
      box(p, ink, 0, 1.5 + k * 1.32, 0, w + 0.06, 0.29, d + 0.05);
      box(p, orange, k * 0.72, 1.5, d / 2, 0.15, 2.88, 0.05, true);
    }
    box(p, orange, 0, 1.57, 1.063, 1.2, 2.08, 0.04, true);
    for (const r of [0.25, 0.49])
      mesh(
        p,
        new T.TorusGeometry(r, 0.046, 8, 32),
        white,
        0,
        1.77,
        1.104,
        true,
      );
  } else {
    for (let i = 0; i < 7; i++)
      box(
        p,
        i % 2 ? 0xb36b36 : 0xdf9855,
        0,
        h / 2,
        -1.2 + 0.4 * i,
        w,
        h,
        0.385,
      );
    for (const k of [-1, 1])
      box(p, 0x81411c, 0, 1.3 + k * 0.88, 0, 0.31, 0.18, d);
    for (let j = 0; j < 9; j++)
      box(
        p,
        j % 2 ? 0xbf743d : 0xe99954,
        0,
        0.15 + j * 0.29,
        1.31,
        0.56,
        0.27,
        0.26,
      );
    for (const k of [-1, 1])
      box(p, ink, k * 0.24, 1.29, 1.447, 0.05, 2.58, 0.025);
    box(p, ink, 0, 2.25, 1.49, 0.87, 0.85, 0.12);
    label(p, id === "A" ? "1" : "2", 0, 2.27, 1.56, 1.35, 0.93, "#ffc341");
  }
  return p;
});
const [bx, , bz, bw, bh, bd] = rig.stop;
box(fixed, ink, bx, bh / 2, bz, bw, bh, bd);
for (let i = 0; i < 4; i++)
  box(fixed, gold, bx, 0.25 + 0.37 * i, bz, bw + 0.04, 0.17, bd + 0.04, true);
const [rx, , rz] = rig.reset;
box(fixed, steel, rx, 0.69, rz, 0.62, 1.38, 0.62);
box(fixed, cyan, rx, 1.18, rz + 0.324, 0.5, 0.32, 0.05, true);
labelAt("E", rx, 1.19, rz + 0.36, 0.45, 0.34, "#112334");
labelAt("↻", rx, 1.7, rz, 0.96, 0.68, "#5cfff0");
const dot = box(scene, cyan, -31.172, 4.79, 8.9, 0.14, 0.14, 0.018, true);
dot.rotation.z = 0.785;
const scratch = box(scene, white, 0, 0, 0, 0.035, 0.42, 0.035);
scratch.rotation.z = -0.52;
const pool = Array.from({ length: 48 }, () =>
  box(scene, steel, 0, 0, 0, 1, 1, 1),
);
export function drawYard(c: Chain) {
  deck.rotation.z = -c.angle;
  drum.position.copy(c.drum);
  drum.rotation.z = -c.spin;
  pieces.forEach((p, i) => (p.visible = c.status[ids[i]] !== "gone"));
  dot.visible = pieces[0].visible;
  scratch.visible = dot.visible && !!c.scar;
  if (c.scar) scratch.position.copy(c.scar).addScalar(0.013);
  pool.forEach((m, i) => {
    const f = c.debris[i];
    m.visible = f.age < f.life;
    if (!m.visible) return;
    m.position.copy(f.p);
    m.rotation.set(f.age * f.spin, f.spin, f.age * 6);
    const wood = f.kind === "wood",
      spark = f.kind === "spark",
      dust = f.kind === "dust";
    m.scale.set(
      wood ? 0.78 : spark ? 0.028 : 0.19,
      spark ? 0.24 : 0.095,
      0.095,
    );
    if (dust) m.scale.setScalar(0.45 * (1 - f.age / f.life));
    m.material.color.setHex(
      wood ? 0xbf733a : spark ? 0xffbc22 : dust ? 0xb59a73 : 0xc74719,
    );
    (m.material as T.MeshStandardMaterial).emissive.setHex(
      spark ? 0xffbd23 : 0,
    );
  });
}
