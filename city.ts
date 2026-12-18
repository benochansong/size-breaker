import { fortress } from "./fortress.ts";
import { graphics, batch } from "./look.ts";
import * as T from "three";
import {
  scene,
  box,
  mesh,
  cube,
  group,
  label,
  arms,
  cam,
  sky,
  cyan,
  ink,
  steel,
  white,
  orange,
} from "./world.ts";
import { X, Mission, pipeGlass, pipeGate, labGate } from "./mission.ts";
import { strong } from "./grid.ts";
import type { Game } from "./game.ts";
import { stages } from "./cores.ts";
const yellow = 0xffcc45,
  blue = 0x24baff;
type G = T.Group;
const block = (root: G, c: number, [x, y, z, w, h, d]: number[], lit = false) =>
  box(root, c, x, y + h / 2, z, w, h, d, lit);
function glass(m: ReturnType<typeof box>, opacity = 0.22) {
  m.renderOrder = 1;
  if (m.material instanceof T.MeshStandardMaterial) {
    m.material.roughness = 0.15;
    m.material.metalness = 0.18;
    m.material.color.setHex(0x75cee0);
  }
  m.material.transparent = true;
  m.material.opacity = opacity;
  m.material.depthWrite = false;
}
function marker(root: G, x: number, z: number, text: string, c = cyan) {
  const o = group(root, x, 0.02, z);
  const ring = mesh(o, new T.RingGeometry(1.7, 1.86, 48), c, 0, 0, 0, true);
  ring.rotation.x = -Math.PI / 2;
  label(o, text, 0, 0.02, 0, 2.5, 0.86).rotation.x = -Math.PI / 2;
  return o;
}
function cargo(root: G) {
  const o = group(root);
  box(o, 0x1c4354, 0, 0.5, 0, 1, 1, 1);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1])
      box(o, yellow, i * 0.475, 0.5, j * 0.475, 0.056, 1, 0.056, true);
    for (const y of [0.04, 0.96])
      box(o, yellow, 0, y, i * 0.505, 1, 0.062, 0.024, true);
    for (const j of [-1, 1])
      box(o, steel, 0, 0.5, i * 0.51, 0.08, 1.25, 0.03).rotation.z = j * 0.78;
  }
  label(o, "Q ↔ F", 0, 0.52, 0.54, 0.88, 0.26);
  return o;
}
function city(root: G, n: number) {
  const o = group(root);
  box(o, ink, 0, 0.2, 0, 10, 0.4, 8);
  for (let i = 0; i < 4; i++) {
    const x = ((i % 2) - 0.5) * 4.6,
      z = i < 2 ? -1.85 : 1.85;
    const h = n === 1 ? 3 + (i % 3) : n === 2 ? 3 : 9 + i * 2;
    box(o, n === 1 ? 0xaec2bc : steel, x, h / 2 + 0.4, z, 3.3, h, 2.9);
    for (let j = 1; j < h; j += 1.25)
      box(o, n === 3 ? cyan : yellow, x, 0.38 + j, z, 3.36, 0.27, 2.94, true);
    if (n === 2) {
      mesh(o, new T.CylinderGeometry(0.5, 0.85, 5, 12), steel, x, 5.6, z);
      box(o, orange, x, 8.15, z, 1, 0.25, 1, true);
    }
  }
  if (n === 3)
    for (const y of [6, 9]) box(o, blue, 0, y, 1.85, 5, 0.7, 1.5, true);
  return o;
}
function panorama(root: G, g: Game) {
  const dock = group(root, 400, 0, -120);
  box(dock, 0x235273, 0, -0.5, 0, 170, 0.7, 100);
  box(dock, ink, 0, 0, 0, 55, 0.3, 13);
  for (let i = -13; i <= 13; i++) {
    box(dock, steel, 2 * i, -0.04, 6.52, 0.36, 0.54, 0.23);
    box(dock, i % 2 ? cyan : yellow, 2 * i, 0.23, 6.52, 0.29, 0.09, 0.18, true);
    box(dock, 0x41849c, 2 * i, -0.135, 10 + ((i * 17) % 7), 1.4, 0.01, 0.09);
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 3.6 - 36,
      h = 3 + ((i * 13) % 17);
    box(dock, steel, x, h / 2, -20, 3.4, h, 4);
    for (let j = 1; j < h; j += 1.7)
      box(
        dock,
        (j + i) % 4 < 2 ? 0x87dce6 : 0xffb145,
        x,
        j,
        -17.9,
        2.6,
        0.16,
        0.1,
        true,
      );
  }
  const blocks = [1, 2, 3].map((i) => {
    const o = city(dock, i);
    o.position.x = (i - 2) * 12;
    o.visible = g.cores.completed.has(stages[i]);
    return o;
  });
  const machine = group(dock, 13, 10, -12);
  box(machine, ink, 0, 4, 0, 8, 10, 6);
  for (const s of [-1, 1])
    box(machine, steel, 5 * s, 2, 0, 3, 10, 6).rotation.z = s * 0.18;
  const eye = box(machine, 0xff3327, 0, 6, 3.1, 6, 0.66, 0.25, true);
  machine.visible = g.cores.repaired === 3;
  let age = 0;
  return (dt: number) => {
    age += dt;
    const i = stages.indexOf(g.mission!.id) - 1;
    const t = Math.min(1, age / 1.6);
    blocks[i].scale.setScalar(Math.max(0.001, t * t * (3 - 2 * t)));
    eye.visible = age > 1.55 && Math.sin(age * 7) > 0;
    if (blocks[1].visible)
      blocks[1].children.forEach((o) => {
        if (o.position.y > 8) o.visible = Math.sin(age * 4) > -0.45;
      });
    cam.position.set(392, 14, -85);
    cam.lookAt(389, 5, -120);
    cam.fov = 55;
    cam.near = 0.05;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    sky.position.copy(cam.position);
  };
}
function build(root: G, g: Game, m: Mission) {
  const accent = m.lab ? cyan : m.iron ? orange : blue;
  const floor = (z: number, w: number, d: number) => {
    const deck = box(
      root,
      m.lab ? 0xc8dde2 : m.iron ? 0x344454 : 0x445566,
      X,
      -0.35,
      z,
      w,
      0.7,
      d,
    );
    if (deck.material instanceof T.MeshStandardMaterial) {
      deck.material.roughness = m.lab ? 0.24 : 0.6;
      deck.material.metalness = m.lab ? 0.13 : 0.33;
    }
    for (let i = -w / 2 + 1; i < w / 2; i += 3)
      box(root, steel, X + i, 0.001, z, 0.022, 0.002, d);
    for (let i = -d / 2 + 1; i < d / 2; i += 3)
      box(root, steel, X, 0.002, z + i, w, 0.002, 0.022);
    for (const side of [-1, 1])
      box(
        root,
        accent,
        X + side * (w / 2 - 0.45),
        0.01,
        z,
        0.15,
        0.02,
        d,
        true,
      );
  };
  if (m.lab) {
    floor(-1, 18, 36);
    for (const s of [-1, 1]) {
      for (let z = -16; z <= 16; z += 4) {
        box(root, 0x498390, X + s * 8.93, 2.5, z, 0.08, 5, 0.1);
        box(root, white, X + s * 8.95, 2.9, z, 0.08, 0.095, 4, true);
        box(root, steel, X + s * 8.95, 0.2, z, 0.09, 0.4, 4);
      }
      for (let j = 0; j < 12; j++)
        box(
          root,
          cyan,
          X + s * 0.33,
          0.016,
          3.5 + j * 0.27,
          0.075,
          0.01,
          0.032,
          true,
        );
    }
    for (let i = 0; i < 5; i++) {
      const pane = box(
        root,
        cyan,
        X + 3.6,
        2.1,
        5.11 + i * 0.004,
        1.4,
        0.025,
        0.04,
        true,
      );
      pane.position.y = 1.7 + i * 0.05;
    }
  }
  if (m.iron) {
    floor(13.5, 32, 9);
    floor(-27, 32, 38);
  }
  if (m.sky) {
    floor(10.5, 36, 13);
    floor(-29, 36, 42);
  }
  m.fixed.forEach((b, i) => {
    const [x, y, z, w, h, d] = b;
    const obj = block(root, m.lab ? 0xd3edf2 : i < 4 ? ink : steel, b);
    if (
      pipeGlass.includes(b) ||
      (m.sky && (i < 4 || z === -8.7)) ||
      (m.lab && ((z === 5 && d === 0.16) || z === 3.45))
    )
      glass(obj, m.sky ? 0.14 : 0.27);
    if (i < 4) {
      box(root, accent, x, y + h - 0.1, z, w + 0.05, 0.09, d + 0.05, true);
      if (w < 2)
        for (let j = z - d / 2 + 1; j < z + d / 2; j += 4)
          box(root, steel, x, y + h / 2, j, 1.12, h, 0.16);
    }
  });
  const crate = cargo(root),
    first = cargo(root);
  crate.visible = !m.iron;
  first.visible = false;
  const pickup = city(root, stages.indexOf(m.id));
  const [cx, , cz] = m.stand;
  const mini = new T.Vector3(cx, m.stand[4] + 0.08, cz);
  box(root, cyan, cx, m.stand[4], cz, 1.04, 0.052, 1.04, true);
  label(root, "E", cx, 0.6, cz + 0.52, 0.6, 0.58);
  const [ex, , ez] = m.exit;
  const gate = group(root, ex, 0, ez);
  for (const s of [-1, 1])
    box(gate, blue, 2 * s, 1.85, 0, 0.24, 3.7, 0.3, true);
  box(gate, blue, 0, 3.7, 0, 4.25, 0.2, 0.3, true);
  label(gate, "↑", 0, 3.15, 0, 0.72, 0.78);
  const locked = box(gate, orange, 0, 1.48, 0, 3.8, 2.9, 0.07, true);
  glass(locked, 0.48);
  marker(root, ex, ez, "↑", blue);
  const update: ((g: Game) => void)[] = [];
  if (m.lab) {
    const shutter = block(root, orange, labGate, true);
    label(
      root,
      "01     /     5 M     × TITAN",
      X,
      4.1,
      5.2,
      6,
      0.51,
      "#24445a",
    );
    label(root, "MICRO    ↓", X, 0.116, 6.82, 0.68, 0.075, "#ff8441");
    label(root, "E", X + 2, 1.69, 1, 1, 0.6, "#124058");
    marker(root, X + 2, 1, "ON");
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++)
        box(root, cyan, X + 5 * s, 4.94, 15 - i * 4, 0.3, 0.06, 3.2, true);
      for (const z of [5, -7])
        box(root, ink, X + 7 * s, 1.4, z, 0.55, 2.8, 0.69);
    }
    const beams = [0, 1, 2].map((i) => {
      const { y, z } = m.beam(g, i);
      const beam = box(root, 0xb0fffa, X, y, z, 1, 0.051, 0.051, true);
      const glow = box(beam, cyan, 0, 0, 0, 1, 3.2, 3.2, true);
      glass(glow, 0.18);
      glow.renderOrder = 2;
      const spot = mesh(
        beam,
        new T.SphereGeometry(0.11, 12, 8),
        cyan,
        0.5,
        0,
        0,
        true,
      );
      spot.scale.set(1, 20, 20);
      const led = box(root, cyan, X + 6.69, y, z, 0.1, 0.33, 0.46, true);
      if (i) {
        box(root, ink, X + 7, y, z + 0.4, 1.61, 0.7, 0.045);
        label(
          root,
          i === 1 ? "A ●" : "B ○",
          X + 7,
          y,
          z + 0.43,
          1.39,
          0.51,
        ).renderOrder = 3;
      }
      for (const s of [-1, 1])
        box(root, 0x158c99, X + 3.5 * s, 0.011, z + 0.47, 7, 0.018, 0.04, true);
      return { beam, led, glow, spot };
    });
    const pulses = Array.from({ length: 10 }, () =>
      box(root, cyan, 0, 0.024, 0, 0.24, 0.012, 0.08, true),
    );
    update.push((g) => {
      shutter.visible = !m.shutter;
      const idle = m.checkpoint ? m.first : m.second;
      first.visible = true;
      first.position.set(idle[0], idle[1], idle[2]);
      first.scale.setScalar(idle[3]);
      beams.forEach(({ beam, led, glow, spot }, i) => {
        const { end } = m.beam(g, i);
        beam.position.x = (X - 7 + end) / 2;
        beam.scale.x = end - X + 7;
        glow.visible = graphics.level > 0 && !graphics.reduced;
        spot.visible = m.blocked(g, i);
        spot.scale.x = 0.16 / beam.scale.x;
        led.material.color.setHex(m.blocked(g, i) ? ink : cyan);
      });
      pulses.forEach((o, i) =>
        o.position.set(X + 1, 0.024, 13 - ((i * 2.6 + g.time * 2) % 26)),
      );
    });
  } else if (m.iron) {
    for (const i of [-1, 1]) {
      box(root, 0xff570f, X, -4, 0, 40, 0.3, 20, true);
      for (let j = 0; j < 6; j++) {
        const z = 14 - j * 10;
        box(root, ink, X + 15 * i, 6, z, 0.6, 12, 0.75);
        box(root, orange, X + 15 * i, 6, z + 0.4, 0.22, 9, 0.02, true);
        box(root, ink, X, 12, z, 31, 0.5, 0.8);
        mesh(
          root,
          new T.CylinderGeometry(3, 4, 10, 12),
          0x693828,
          X + 20 * i,
          4,
          z,
        );
        mesh(
          root,
          new T.CylinderGeometry(3.45, 3.45, 0.66, 12),
          orange,
          X + 20 * i,
          7,
          z,
          true,
        );
      }
    }
    const heat = group(root);
    for (const s of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const strip = box(
          heat,
          0xffcf80,
          X + s * (18 + i * 0.49),
          8,
          5,
          0.095,
          3,
          0.08,
          true,
        );
        glass(strip, 0.22);
      }
    update.push((g) => {
      heat.visible = graphics.level === 2 && !graphics.reduced;
      if (heat.visible)
        heat.children.forEach((o, i) => {
          o.rotation.z = Math.sin(i + g.time * 3) * 0.09;
          o.position.y = 8 + Math.sin(g.time * 2 + i) * 0.5;
        });
    });
    const plate = m.plate.map((b) => block(root, 0x485462, b));
    for (const slab of plate.slice(0, 2)) {
      for (let j = 0; j < 6; j++) {
        box(slab, ink, 0, j * 0.16 - 0.41, 0.52, 1, 0.008, 0.12);
        for (const side of [-1, 1])
          box(
            slab,
            steel,
            side * 0.42,
            j * 0.16 - 0.38,
            0.53,
            0.023,
            0.021,
            0.21,
          );
      }
      for (const side of [-1, 1])
        box(slab, 0x758394, side * 0.37, 0, 0.52, 0.035, 0.99, 0.18);
    }
    for (const slab of plate) batch(slab);
    for (let j = -4; j <= 4; j++)
      box(
        root,
        j ? yellow : cyan,
        X + j * 0.48,
        0.91,
        9.2,
        0.13,
        0.035,
        0.15,
        true,
      );

    const guide = group(root, X, 0, 5.25);
    for (const s of [-1, 1]) {
      box(guide, yellow, s * 0.94, 2.8, 0, 0.08, 2.1, 0.06, true);
      box(guide, yellow, 0, 2.8 + s * 1.04, 0, 1.94, 0.08, 0.06, true);
    }
    const arrow = label(guide, "➜", 0, 4.71, 0, 1.85, 0.78);
    box(root, cyan, X, 0.018, 10, 0.08, 0.02, 2, true);
    box(root, orange, X, 0.016, 12, 5, 0.02, 0.08, true);
    label(guide, "F", 0, 1.3, 0.04, 0.7, 0.65);
    label(root, "03   /   IRONWORKS", X, 3.75, 8.6, 4, 0.55);

    const lock = block(root, orange, m.lock);
    label(lock, "✦", 0, 0, 0.56, 0.5, 0.6);
    const bridge = group(root, X + 8, 0, 9);
    box(bridge, steel, 0, -0.19, -8.5, 4, 0.38, 17);
    for (const s of [-1, 1])
      box(bridge, yellow, s * 1.9, 0.01, -8.5, 0.12, 0.02, 17, true);
    marker(root, X + 8, -11, "CP");
    const clamps = m.clamps.map((b) => {
      const a = block(root, yellow, b);
      label(a, "×", 0, 0, 0.51, 0.75, 0.4, "#352705");
      return a;
    });
    const truck = group(root);
    box(truck, ink, 0, 0.58, 0, 4, 0.65, 2.4);
    box(truck, 0x098999, 0.64, 1.66, 0, 2.72, 1.86, 2.35);
    box(truck, yellow, -1.34, 1.6, 0, 1.25, 2, 2.3);
    box(truck, ink, -1.39, 1.88, 0, 1.3, 0.65, 2.39);
    for (const i of [-1, 1])
      for (const s of [-1, 1])
        mesh(
          truck,
          new T.CylinderGeometry(0.5, 0.5, 0.18, 12),
          ink,
          s * 1.34,
          0.5,
          i * 1.16,
        ).rotation.x = Math.PI / 2;
    const carrier = block(root, steel, m.carrier);
    for (const i of [-1, 1])
      box(root, yellow, X + i * 3.3, 3, -29, 0.25, 6, 0.25);
    update.push((g) => {
      guide.visible = lock.visible = !m.unlocked;
      guide.position.x = m.plate[2][0];
      arrow.rotation.z = Math.cos((g.time * 2 * Math.PI) / 5) > 0 ? 0 : Math.PI;
      plate.forEach((p, i) => {
        p.visible = !m.unlocked;
        p.position.x = m.plate[i][0];
      });
      bridge.rotation.x = ((1 - m.bridge) * Math.PI) / 2;
      clamps.forEach((o, i) => (o.visible = !!m.health[i]));
      carrier.position.y = m.carrier[1] + 0.25;
      const b = m.truck.box;
      truck.position.set(b[0], b[1], b[2]);
      truck.rotation.x = -m.truck.v.y * 0.05;
    });
  } else {
    const skyline = group(root);
    for (let i = 0; i < 30; i++) {
      const x = X + (i % 2 ? 1 : -1) * (24 + (i % 4) * 5),
        z = 24 - i * 3,
        h = 30 + ((i * 17) % 47);
      box(skyline, 0x2b405e, x, h / 2 - 55, z, 7, h, 7);
      for (let j = 2; j < h; j += 5)
        box(
          skyline,
          j % 2 ? 0xffb052 : 0x63a7d0,
          x,
          j - 55,
          z,
          7.05,
          0.32,
          7.05,
          true,
        );
    }
    for (let j = 0; j < 28; j++) {
      const h = 15 + ((j * 31) % 44);
      box(skyline, 0x596684, X + j * 4 - 56, h / 2 - 28, -71, 3.9, h, 4);
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 38; j++) {
        const z = 4.4 - j * 0.35;
        box(skyline, steel, X + s * 0.395, 0.023, z, 0.08, 0.023, 0.044);
        box(skyline, ink, X, 0.003, z, 0.83, 0.006, 0.009);
      }
    for (const z of [0, -4.5]) {
      box(skyline, 0xffb543, X + 0.6, 0.01, z, 0.33, 0.009, 0.9, true);
      label(root, "→", X + 0.28, 0.02, z, 0.16, 0.12).rotation.x = -Math.PI / 2;
    }
    batch(skyline);
    for (const z of [-8, 4]) {
      box(root, ink, X, -25, z + (z > 0 ? 6 : -6), 36, 49, 12);
      for (let i = 0; i < 16; i++)
        box(root, steel, X, -2 - i * 3, z, 36, 0.48, 0.25);
    }
    box(root, ink, X, -52, -2, 115, 1, 90);
    const cars = Array.from({ length: 18 }, (_, i) =>
      box(
        root,
        i % 2 ? orange : white,
        X,
        -51,
        -5 + (i % 6),
        0.95,
        0.21,
        0.26,
        true,
      ),
    );
    for (const z of [3, -7]) box(root, steel, X - 7, -0.15, z, 3, 0.25, 2);
    box(root, steel, X, -0.09, -2, 0.84, 0.18, 12);
    for (const s of [-1, 1])
      glass(box(root, cyan, X + s * 0.66, -0.09, -2, 0.48, 0.18, 12), 0.38);
    const cable = box(root, cyan, X, 0.007, -2, 0.025, 0.002, 14, true);
    const door = block(root, orange, pipeGate, true);
    const shutters = box(root, orange, X, 2, -19.8, 36, 4, 0.15);
    for (const i of [-1, 1]) {
      box(root, blue, X + i * 0.58, 0.028, 7, 0.095, 0.03, 4, true);
      for (let z = -48; z < 16; z += 3)
        box(root, steel, X + i * 17.95, 0.65, z, 0.1, 1.3, 0.13);
      for (let row = 0; row < 11; row++)
        for (let col = 0; col < 6; col++) {
          const x = X + i * (col * 2.6 + 2);
          if ((row + col) % 3 === 0)
            box(
              root,
              row % 2 ? blue : yellow,
              x,
              -row * 3.2 - 1.55,
              -7.98,
              1.86,
              1.15,
              0.04,
              true,
            );
        }
    }
    label(root, "MICRO   →   B", X, 0.11, 5.04, 0.74, 0.085);
    const tower = group(root, X, 0, -43);
    for (const s of [-1, 1])
      box(tower, steel, s * 1.6, 9, 0, 0.45, 18, 0.5).rotation.z = s * 0.12;
    for (let i = 0; i < 4; i++)
      mesh(
        tower,
        new T.TorusGeometry(1.65, 0.11, 8, 32),
        blue,
        0,
        14 + i,
        0,
        true,
      ).rotation.x = Math.PI / 2;
    label(root, "B   /   04", X, 3, -8.44, 4, 1);
    label(root, "E", X + 1.5, 1.75, 7, 1, 0.66);
    marker(root, X, -13, "CP");
    box(root, yellow, X, 0.02, -21, 36, 0.02, 0.12, true);
    const ribbons = Array.from({ length: 10 }, (_, i) =>
      box(
        root,
        white,
        X,
        0.072,
        (i % 5) * 0.24 + (i < 5 ? 1.6 : -2.8),
        0.2,
        0.006,
        0.009,
        true,
      ),
    );
    update.push((g) => {
      cable.visible = m.powered;
      door.visible = !m.powered;
      shutters.visible = m.combat;
      cars.forEach(
        (o, i) =>
          (o.position.x = X - 50 + ((i * 17 + g.time * (i % 2 ? 9 : 6)) % 100)),
      );
      ribbons.forEach((o, i) => {
        o.position.x = X + Math.sin(g.time * 9 + i) * 0.18;
        o.scale.x = strong(g.time) ? 0.29 : 0.085;
      });
    });
  }
  return () => {
    for (const fn of update) fn(g);
    if (!m.iron) {
      crate.position.set(g.crate[0], g.crate[1], g.crate[2]);
      crate.scale.setScalar(g.crate[3]);
    }
    locked.visible = !m.collected;
    pickup.visible = !m.collected || m.collecting > 0;
    const t = m.collected ? 1 - m.collecting : 0;
    pickup.position.copy(mini);
    if (m.iron && !m.lowered) pickup.position.set(X, m.carrier[1] + 0.28, -29);
    if (t)
      pickup.position.lerp(arms[1].localToWorld(new T.Vector3(0, -0.62, 0)), t);
    pickup.scale.setScalar(0.087 * (1 - t));
  };
}
let current: Mission | undefined,
  root: G | undefined,
  result = false,
  paint: ((dt: number) => void) | undefined;
export function drawCity(g: Game, dt: number) {
  const m = g.mission;
  if (m !== current || result !== (!!m && g.stage === 3)) {
    if (root) {
      scene.remove(root);
      root.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (o.geometry !== cube) o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    }
    current = m;
    result = !!m && g.stage === 3;
    root = undefined;
    paint = undefined;
    if (m) {
      root = group(scene);
      paint = m.atlas
        ? fortress(root, g, m.atlas, city)
        : result
          ? panorama(root, g)
          : build(root, g, m);
    }
  }
  paint?.(dt);
}
