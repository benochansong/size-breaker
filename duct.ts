import * as T from "three";
import type { Game } from "./game.ts";
import { beams, controls, phase, strong, roofs, hatch } from "./grid.ts";
import {
  box,
  mesh,
  group,
  label,
  scene,
  cam,
  cyan,
  ink,
  orange,
  steel,
  white,
} from "./world.ts";
const root = group(scene);
const sign = (
  s: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) => label(root, s, x, y, z, w, h, "#ffbc54");
for (const side of [-1, 1]) {
  sign("⚡ RELAY", 57, 1.45, -14 + side * 3.03, 2.4, 0.38).rotation.y =
    side === 1 ? 0 : Math.PI;
  box(root, orange, 55.58, 0.9, -14 + side * 3.04, 0.12, 1.8, 0.12);
}
for (const [x, y, z, w, , d] of roofs) {
  for (let i = -d / 2; i < d / 2; i += 0.13)
    box(root, ink, x, y - 0.002, z + i, w, 0.006, 0.012);
}
for (const z of [-13.72, -14.28]) {
  box(root, orange, 53.3, 0.045, z, 4.45, 0.014, 0.012, true);
  for (let i = 0; i < 16; i++)
    mesh(
      root,
      new T.CylinderGeometry(0.016, 0.016, 0.027, 6),
      steel,
      51.1 + i * 0.28,
      0.014,
      z,
    );
}
for (const s of ["RELAY", "제어기"]) {
  const l = sign("⚡ " + s, 56.18, 0.003, -14, 0.95, 0.31);
  l.rotation.order = "YXZ";
  l.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  l.name = s;
}
for (let j = 0; j < 5; j++)
  for (const s of [-1, 1])
    box(
      root,
      orange,
      56.9 - j * 0.31,
      0.003,
      -14 + s * 0.04,
      0.012,
      0.003,
      0.12,
      true,
    ).rotation.y = s * 0.67;
const gates = beams.map((x) => {
  const wall = box(root, 0xff3345, x, 0.109, -14, 0.006, 0.218, 0.598, true);
  wall.material.transparent = true;
  wall.material.opacity = 0.45;
  const icons = ["X", "➜", "!"].map((s, i) => {
    const a = group(root, x, 0, -14);
    for (const side of [-1, 1])
      label(a, s, side * 0.008, 0.115, 0, 0.128, 0.115).rotation.y =
        (side * Math.PI) / 2;
    for (let j = -4; j <= 4; j++)
      box(
        a,
        i === 1 ? cyan : i ? orange : 0xff3246,
        0,
        0.006,
        j * 0.066,
        0.021,
        0.008,
        i === 1 ? 0.034 : 0.067,
        true,
      );
    return a;
  });
  for (let j = -3; j <= 3; j++)
    box(
      icons[0],
      0xff4d34,
      0,
      0.107,
      j * 0.075,
      0.009,
      0.207,
      0.012,
      true,
    ).rotation.x = 0.29;
  return { wall, icons };
});
for (const x of [54.93, 53.68, 52.42]) {
  box(root, 0x15605e, x, 0.001, -14, 0.42, 0.002, 0.57);
  for (const s of [-1, 1])
    box(root, cyan, x + 0.21 * s, 0.003, -14, 0.01, 0.002, 0.57, true);
}
for (const z of [-14.7, -16.25])
  box(root, cyan, 51.46, 0.002, z, 0.3, 0.004, 0.48, true);
const grille = group(root, 50.707, 0.111, -17.8);
grille.rotation.y = Math.PI / 2;
const fan = group(grille);
for (let j = -3; j <= 3; j++)
  box(grille, ink, j * 0.029, 0, 0.009, 0.005, 0.206, 0.006);
for (let i = 0; i < 6; i++) {
  const blade = group(fan);
  blade.rotation.z = (i * Math.PI) / 3;
  box(blade, steel, 0, 0.055, 0, 0.034, 0.09, 0.01).rotation.y = 0.4;
}
const ribbons = Array.from({ length: 12 }, (_, i) =>
  box(
    root,
    cyan,
    50.76 + (i % 4) * 0.16,
    0.03 + (i % 3) * 0.057,
    0,
    0.007,
    0.003,
    0.14,
    true,
  ),
);
const devices = Object.entries(controls).map(([k, v], i) => {
  const o = group(root, v.x, v.y, v.z);
  o.rotation.y = i === 4 ? Math.PI / 2 : i >= 2 ? -Math.PI / 2 : 0;
  box(o, ink, 0, 0, -0.009, 0.138, 0.13, 0.014);
  const rim = box(o, steel, 0, 0, 0, 0.124, 0.115, 0.005, true);
  const tile = label(
    o,
    ["⊕", "⚙", "A", "B", "E"][i],
    0,
    0,
    0.004,
    0.108,
    0.067,
  );
  return { o, rim, tile, k };
});
const door = box(root, steel, hatch[0], 0.11, hatch[2], 0.04, 0.22, 0.6);
const wire = box(root, orange, 50.75, 0.281, -18.68, 3.9, 0.013, 0.018, true);
export function drawDuct(g: Game, ko: boolean) {
  const a = g.patrol.grid,
    t = g.patrol.time;
  root.visible = !!a;
  if (!a) return;
  const local = a.inside(g);
  root.getObjectByName("제어기")!.visible = ko;
  root.getObjectByName("RELAY")!.visible = !ko;
  gates.forEach(({ wall, icons }, i) => {
    const f = phase(t, i);
    wall.visible = f !== "go";
    wall.material.opacity =
      f === "warning" ? 0.16 + 0.09 * Math.sin(t * 7) : 0.38;
    wall.material.color.setHex(f === "laser" ? 0xff3345 : orange);
    icons.forEach(
      (o, j) => (o.visible = j === (f === "laser" ? 0 : f === "go" ? 1 : 2)),
    );
  });
  fan.rotation.z = a.rotor;
  ribbons.forEach((m, i) => {
    m.position.z = -17.74 + ((i * 0.77 + a.rotor * 0.09) % 2.95);
    m.scale.z = strong(t) ? 0.26 : 0.06;
  });
  const focus = a.focus(g);
  devices.forEach(({ o, rim, tile, k }, i) => {
    o.visible = i === 4 ? !a.open : k !== a.choice;
    tile.visible = i >= 2 || !a.choice;
    rim.material.color.setHex(
      k === focus ? orange : tile.visible ? 0x136577 : ink,
    );
  });
  wire.material.color.setHex(a.active(t) ? cyan : orange);
  door.visible = !a.open;
  if (local && a.watch) {
    const west = a.watch === "westCam";
    cam.position.set(west ? 48 : 61, west ? 2.3 : 6, west ? -27 : -17);
    cam.lookAt(west ? 40 : 70, 1.55, -26);
    cam.near = 0.04;
    cam.fov = west ? 96 : 85;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
