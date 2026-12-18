import { batch, graphics } from "./look.ts";
import * as T from "three";
import {
  group,
  box,
  mesh,
  cam,
  sky,
  orange,
  white,
  ink,
  steel,
  cyan,
  label,
  gate,
  hero,
  shadow,
} from "./world.ts";
import { walls, pads, ducts, type Atlas } from "./atlas.ts";
import type { Game } from "./game.ts";
import { strong } from "./grid.ts";

const yellow = 0xffba32,
  red = 0xff4327,
  navy = 0x1d3445;
const V = T.Vector3;
function band(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  width: number,
  color: number,
  angle = 2 * Math.PI,
) {
  const m = mesh(
    parent,
    new T.RingGeometry(r - width, r, 80, 1, Math.PI / 2 - angle / 2, angle),
    color,
    x,
    y,
    z,
    true,
  );
  m.rotation.x = -Math.PI / 2;
  m.material.side = T.DoubleSide;
  return m;
}
function link(parent: T.Group, w: number, h: number, color: number) {
  const obj = box(parent, color, 0, 0, 0, w, h, 1);
  return (a: T.Vector3, b: T.Vector3) => {
    obj.position.lerpVectors(a, b, 0.5);
    obj.scale.z = a.distanceTo(b);
    obj.lookAt(b.clone().applyMatrix4(parent.matrixWorld));
  };
}
export function fortress(
  root: T.Group,
  g: Game,
  a: Atlas,
  city: (p: T.Group, n: number) => T.Group,
) {
  const base = group(root, 400, 0, 0);
  box(base, 0x16536b, 0, -3, 0, 195, 1, 195);
  mesh(base, new T.CylinderGeometry(36, 36, 3, 96), 0x546475, 0, -1.5, 0);
  band(base, 0, 0.02, 0, 36, 0.35, yellow);
  const safety = band(base, 0, 0.03, 0, 10, 0.11, red);
  const reach = band(base, 0, 0.04, 4, 5.1, 2, cyan, 1.7);
  const skyline = group(base);
  for (let i = 0; i < 48; i++) {
    const o = group(skyline);
    o.rotation.y = (i * Math.PI) / 24;
    box(o, ink, 0, 0.26, 36, 4.6, 0.52, 0.6);
    box(o, i % 3 ? white : orange, 0, 0.56, 36, 2.9, 0.09, 0.15, true);
    box(o, navy, 0, 0.007, 26, 0.032, 0.01, 18);
    box(o, white, 0, 0.018, 32, 0.21, 0.015, 1.6, true);
  }
  for (const o of [...skyline.children]) {
    o.updateMatrix();
    for (const child of [...o.children]) {
      child.applyMatrix4(o.matrix);
      skyline.add(child);
    }
    skyline.remove(o);
  }
  for (let i = 0; i < 21; i++) {
    const x = (i - 10) * 5,
      h = 6 + ((i * 17) % 24);
    box(skyline, steel, x, h / 2 - 3, -70, 4.6, h, 6);
    for (let j = 1; j < h - 3; j += 3)
      box(skyline, i % 3 ? white : yellow, x, j, -66.9, 3.9, 0.24, 0.2, true);
  }
  batch(skyline);
  const districts = [1, 2, 3].map((n) => {
    const o = city(base, n);
    batch(o);
    o.position.set((n - 2) * 17, 0, -48);
    o.scale.setScalar(1.5);
    return o;
  });
  walls.forEach(([x, b, z, w, h, d], i) => {
    const o = group(root, x, b, z);
    box(o, i < 4 ? navy : i % 2 ? 0xb94724 : 0x216482, 0, h / 2, 0, w, h, d);
    box(o, i < 4 ? yellow : cyan, 0, h, 0, w, 0.08, d, true);
    if (i >= 4 && h > 1) {
      for (let j = -3; j <= 3; j++) box(o, ink, 0, h / 2, j, w + 0.1, h, 0.1);
      label(o, "07", 0, h * 0.65, d / 2 + 0.02, 1.8, 1.3);
    } else
      for (let j = -1; j <= 1; j++)
        box(
          o,
          yellow,
          j,
          0.4,
          d / 2 + 0.02,
          0.23,
          0.63,
          0.05,
          true,
        ).rotation.z = -0.35;
    batch(o);
  });
  const padsView = pads.map(([x, z], i) => {
    const o = group(base, x, 0, z);
    band(o, 0, 0.035, 0, 1.62, 0.18, cyan);
    label(o, "0" + (i + 1), 0, 0.05, 0, 1.3, 0.72).rotation.x = -Math.PI / 2;
    const beacon = box(o, cyan, 0, 3.7, 1, 0.13, 2, 0.13, true);
    return beacon;
  });
  const body = group(base);
  const trunk = group(body);
  box(trunk, ink, 0, 0, -0.7, 8.4, 9, 5.6);
  for (const s of [-1, 1]) {
    box(trunk, steel, s * 4.7, 1, 0, 2.2, 7, 5.6);
    box(trunk, yellow, s * 5, 4, 0, 3.2, 1.3, 5);
    for (let j = 0; j < 5; j++)
      box(trunk, navy, s * 4.7, j * 0.85 - 1.2, 2.9, 1.65, 0.41, 0.38);
    box(trunk, ink, s * 2, 5.8, 0, 0.39, 4, 0.5);
    box(trunk, orange, s * 2, 7.85, 0, 0.43, 0.35, 0.54, true);
  }
  box(trunk, steel, 0, 5.45, 0.55, 5.1, 3, 4);
  box(trunk, ink, 0, 5.45, 2.5, 4.7, 1.65, 0.75);
  const sensor = box(trunk, red, 0, 5.45, 2.92, 3.8, 0.46, 0.14, true);
  label(trunk, "ATLAS   /   07", 0, 6.62, 2.6, 4, 0.49);
  const core = group(body);
  mesh(
    core,
    new T.CylinderGeometry(2.3, 2.3, 1.1, 12),
    navy,
    0,
    0,
    0,
  ).rotation.x = Math.PI / 2;
  const heart = mesh(
    core,
    new T.IcosahedronGeometry(1.52, 1),
    cyan,
    0,
    0,
    0.38,
    true,
  );
  const rings = [1.72, 2.12].map((r) =>
    mesh(core, new T.TorusGeometry(r, 0.14, 8, 40), yellow, 0, 0, 0.69, true),
  );
  const panels = [-1, 1].map((s) => {
    const panel = group(core, s * 1.98, 0, 1.02);
    box(panel, white, 0, 0, 0, 3.92, 5, 0.76);
    box(panel, steel, s * 1.73, 0, 0.41, 0.39, 5, 0.16);
    box(panel, orange, 0, -1.72, 0.41, 3.36, 0.49, 0.15, true);
    label(panel, s < 0 ? "0" : "7", 0, 0.45, 0.41, 2.7, 3.1, "#162331");
    for (const j of [-1, 1]) {
      for (const k of [-1, 1])
        mesh(
          panel,
          new T.CylinderGeometry(0.108, 0.11, 0.085, 6),
          steel,
          k * 1.45,
          j * 2.14,
          0.4,
        ).rotation.x = Math.PI / 2;
      box(panel, ink, j * 1.85, 0, 0.4, 0.06, 5, 0.11);
    }
    for (let j = -3; j <= 3; j++)
      box(panel, ink, j * 0.45, -1.72, 0.5, 0.155, 0.49, 0.05).rotation.z =
        -0.46;
    batch(panel);
    return panel;
  });
  const legs = [-1, 1].map((s) => {
    const foot = group(body, s * 5, 0, 0);
    box(foot, ink, 0, 0.96, 0, 3.6, 2, 6);
    box(foot, steel, 0, 1.56, 1.3, 3.78, 1.1, 3.7);
    for (let i = -1; i <= 1; i++)
      box(foot, yellow, i, 0.89, 3.1, 0.61, 0.31, 0.16, true);
    const shin = link(body, 2.88, 3.1, navy),
      thigh = link(body, 3.1, 3.34, steel);
    const joint = mesh(
      body,
      new T.CylinderGeometry(1.72, 1.72, 3.25, 10),
      orange,
      0,
      0,
      0,
    );
    joint.rotation.z = Math.PI / 2;
    const boom = link(body, 1.8, 2.1, yellow),
      piston = link(body, 1, 1.05, ink),
      fore = link(body, 1.78, 2, steel);
    const hinge = mesh(
      body,
      new T.CylinderGeometry(1.5, 1.5, 2.8, 10),
      ink,
      0,
      0,
      0,
    );
    hinge.rotation.z = Math.PI / 2;
    return (z: number, y: number, hand: T.Vector3) => {
      const lift = s > 0 ? a.feet[1][1] / a.scale : 0;
      foot.position.y = lift;
      const knee = new V(
        s * 5,
        (s > 0 ? 3.4 : 7) + lift - 3 * a.bend * (s < 0 ? 1 : 0),
        s > 0 ? 3.2 : -1,
      );
      joint.position.copy(knee);
      shin(new V(s * 5, 1.4 + lift, 0), knee);
      thigh(knee, new V(s * 3, y - 2, z - 1));
      const shoulder = new V(s * 5, y + 2, z),
        elbow = new V(s * (9 + a.bend), y * 0.57 + 3, z - 1);
      hinge.position.copy(elbow);
      boom(shoulder, elbow);
      piston(
        shoulder.clone().add(new V(0, -1, 0)),
        elbow.clone().add(new V(0, -1, 0)),
      );
      fore(elbow, hand);
    };
  });
  const pin = group(body, 5, 3.3, 4.7);
  box(pin, orange, 0, 0, 0, 2, 2.6, 1.4, true);
  label(pin, "×", 0, 0, 0.72, 1.7, 2, "#442711");
  const gun = group(body);
  for (let i = 0; i < 4; i++)
    mesh(
      gun,
      new T.CylinderGeometry(i === 3 ? 1.1 : 1.28, 1.24, 0.72, 12),
      i % 2 ? steel : navy,
      0,
      0,
      i * 0.74 - 1.1,
    ).rotation.x = Math.PI / 2;
  const bore = mesh(
    gun,
    new T.TorusGeometry(0.91, 0.18, 8, 32),
    cyan,
    0,
    0,
    1.56,
    true,
  );
  const claw = group(body);
  box(claw, navy, 0, 0, 0, 2.6, 1.5, 2.45);
  for (const i of [-1, 0, 1]) box(claw, yellow, i, -0.6, 0.7, 0.64, 1.4, 1.73);
  const sweep = band(base, 0, 0.05, 0, 13, 12.8, red, 2.3);
  sweep.material.transparent = true;
  sweep.material.opacity = 0.28;
  const rotor = group(base);
  box(rotor, orange, 0, 1, 7.8, 1, 0.75, 10.4, true);
  const stomp = band(base, 5, 0.06, 0, 6, 0.32, red);
  const line = box(base, red, 0, 0, 0, 0.084, 0.084, 1, true);
  const ball = mesh(
    base,
    new T.SphereGeometry(0.23, 10, 10),
    red,
    0,
    0,
    0,
    true,
  );
  const device = box(base, cyan, 0, 1.5, 0, 1, 1, 1, true);
  const deck = group(base);
  const valve = box(deck, orange, 0, 0.401, 4.11, 1.6, 0.2, 0.03, true);
  for (const [x, b, z, w, h, d] of ducts)
    box(deck, navy, x - 400, b + h / 2, z, w, h, d);
  box(deck, steel, 0, 0.147, 5.6, 1.6, 0.02, 2.82).rotation.x = 0.1067;
  box(deck, steel, 0, 0.29, 1.6, 7.8, 0.02, 5.2);
  for (const s of [-1, 1]) {
    box(deck, cyan, s * 0.44, 0.164, 5.6, 0.044, 0.012, 2.82, true).rotation.x =
      0.1067;
    box(deck, cyan, s * 0.44, 0.305, 2.2, 0.033, 0.008, 4, true);
    box(deck, cyan, s * 1.7, 0.306, 0, 3.4, 0.008, 0.038, true);
    for (let i = 0; i < 15; i++)
      box(deck, steel, s * 0.788, 0.402, 1 + i * 0.22, 0.037, 0.16, 0.027);
  }
  box(deck, steel, 2, 0.428, -0.87, 1.72, 0.14, 0.04);
  box(deck, cyan, 2, 0.435, -0.84, 1.5, 0.02, 0.012, true);
  const entry = label(deck, "MICRO    ↓", 0, 0.77, 4.22, 1.52, 0.38);
  const arrow = label(deck, "↑", 0, 0.315, 1, 0.27, 0.39);
  arrow.rotation.x = -Math.PI / 2;
  const safe = band(deck, 0, 0.024, 7.74, 1, 0.13, cyan);
  const locks = [-1, 1].map((s, i) => {
    label(deck, i ? "B" : "A", s * 0.49, 0.411, -0.888, 0.15, 0.15);
    const obj = box(deck, yellow, s * 3, 0.413, -0.61, 0.22, 0.14, 0.12, true);
    label(deck, "E", s * 3, 0.413, -0.54, 0.089, 0.091, "#1e2738");
    mesh(
      deck,
      new T.CylinderGeometry(0.105, 0.105, 0.19, 12),
      steel,
      s * 3,
      0.402,
      -0.76,
    );
    return obj;
  });
  const curtain = box(deck, red, -1.65, 0.4, 0, 0.02, 0.196, 1.74, true);
  curtain.material.transparent = true;
  curtain.material.opacity = 0.61;
  const wind = Array.from({ length: 8 }, (_, i) =>
    box(deck, white, 1.15 + i * 0.19, 0.37, 0, 0.012, 0.008, 0.27, true),
  );
  const windowRings = rings.map((_, i) =>
    mesh(
      deck,
      new T.TorusGeometry(0.065 - i * 0.024, 0.007, 6, 24),
      yellow,
      0,
      0.403,
      -0.88,
      true,
    ),
  );
  const reverse = Array.from({ length: 7 }, (_, i) =>
    mesh(
      gun,
      new T.TorusGeometry(1.275, 0.056, 6, 28),
      orange,
      0,
      0,
      i * 0.43 - 1.28,
      true,
    ),
  );
  const landing = Array.from({ length: 6 }, (_, i) =>
    box(
      deck,
      cyan,
      0,
      0.038 + i * 0.047,
      6.79 - i * 0.435,
      0.28,
      0.017,
      0.044,
      true,
    ),
  );
  const grille = group(deck);
  for (const s of [-1, 1])
    for (let i = 0; i < 25; i++) {
      const x = s * (0.13 + i * 0.14);
      box(grille, steel, x, 0.4, -0.877, 0.024, 0.19, 0.032);
      if (Math.abs(x) > 0.8)
        box(grille, steel, x, 0.4, 0.74, 0.019, 0.19, 0.026);
      box(grille, ink, x, 0.302, 0, 0.017, 0.005, 1.44);
      box(
        grille,
        i % 3 ? steel : orange,
        x,
        0.31,
        -0.64,
        0.082,
        0.008,
        0.033,
        true,
      );
    }

  const stripes = group(deck);
  for (let i = 0; i < 12; i++)
    box(
      stripes,
      0xff8834,
      -1.65,
      0.4,
      -0.81 + i * 0.14,
      0.014,
      0.19,
      0.024,
      true,
    ).rotation.x = 0.46;

  batch(grille);
  batch(stripes);
  const warning = label(deck, "X", -1.625, 0.409, 0, 0.125, 0.125);
  warning.rotation.y = Math.PI / 2;
  const danger = group(base, 5, 0.067, 0);
  for (const side of [-1, 1])
    box(danger, red, 0, 0, 0, 0.26, 0.02, 7, true).rotation.y = side * 0.79;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    box(
      danger,
      red,
      5.3 * Math.sin(a),
      0,
      5.3 * Math.cos(a),
      0.24,
      0.018,
      0.94,
      true,
    ).rotation.y = a + 0.4;
  }
  batch(danger);
  const shield = box(body, steel, 0, 8.5, 4.9, 6, 5, 0.4);
  let end = 0;

  return (dt: number) => {
    const win = a.mode === "won";
    if (win) {
      end += dt;
      shadow.visible = false;
    }
    if (end > 6) {
      gate.visible = hero.visible = true;
      hero.position.set(11, 0, 8);
      hero.rotation.y = Math.PI;
      hero.scale.setScalar(1);
      cam.position.set(11, 3.2, 15.4);
      cam.lookAt(8, 3, 4);
      cam.fov = 70;
      cam.updateProjectionMatrix();
      sky.position.copy(cam.position);
      return;
    }
    if (win) {
      hero.visible = false;
      body.rotation.x = -(Math.min(1, end / 3) ** 2) * 1.45;
      body.position.z = -end * 1.6;
      cam.position.set(393, 14, 32);
      cam.lookAt(394, 7, -8);
      cam.fov = 55;
      cam.updateProjectionMatrix();
      sky.position.copy(cam.position);
    }
    districts.forEach((o, i) => {
      for (const m of o.children)
        if (m instanceof T.Mesh && m.material instanceof T.MeshBasicMaterial)
          m.visible = !win || end > 2 + i;
    });
    body.position.x = a.x - 400;
    if (!win) body.position.z = a.z;
    body.scale.setScalar(a.scale);
    const y = 18.5 - 10 * a.bend - 4 * a.fold,
      z = a.bend;
    trunk.position.set(0, y + 1.49, z - 0.8);
    trunk.rotation.x = 0.26 * a.bend;
    core.position.set(0, y, z + 2.44);
    heart.rotation.y = graphics.reduced ? 0 : g.time * 1.6;
    heart.visible = !win && !a.plates;
    sensor.material.color.setHex(win ? ink : red);
    shield.visible = a.mode === "shield";
    panels.forEach((p, i) => {
      p.visible = i < a.plates;
      p.rotation.z = a.plates === 1 ? 0.062 : 0;
    });
    rings.forEach((m, i) => {
      m.visible = windowRings[i].visible = !a.seals[i];
    });
    pin.visible = a.mode === "fight";
    pin.position.y = a.pin[1] + 1.3;
    const firing = a.move === "charge";
    const back = a.mode === "kneel" && a.methods.at(-1) === "q";
    reverse.forEach((o, i) => {
      o.visible = firing || back;
      o.material.color.setHex(
        Math.abs(i - (back ? 6 - a.age * 6 : (2.4 - a.left) * 2.9)) < 1.2
          ? back
            ? cyan
            : yellow
          : ink,
      );
    });
    landing.forEach((o, i) => (o.visible = a.tunnel || a.fold > i / 6));
    danger.visible = a.move === "stomp";
    warning.visible = stripes.visible = a.mode === "inside" && a.laser !== "go";
    locks.forEach((o, i) => {
      o.rotation.z = a.seals[i] ? Math.PI / 4 : 0;
      o.scale.y = a.seals[i] ? 0.055 : 0.14;
    });

    const aim = a.aim.clone();
    aim.x -= 400;
    gun.position.set(-6, (a.cannon[1] + a.cannon[4] / 2) / a.scale, 6);
    gun.scale.setScalar(a.cannon[3] / a.scale / 2.5);
    gun.rotation.set(0, 0, 0);
    if (firing)
      gun.quaternion.setFromUnitVectors(
        new V(0, 0, 1),
        aim.clone().sub(gun.position).normalize(),
      );
    bore.material.color.setHex(
      a.selected || (firing && a.left < 0.5) ? red : firing ? yellow : cyan,
    );
    claw.position.set(7, 7 - 5.6 * a.fold, a.move === "sweep" ? -2 : 5);
    body.updateMatrixWorld(true);
    legs[0](z, y, gun.position);
    legs[1](z, y, claw.position);
    reach.visible = ["core", "armor"].includes(a.mode);
    safety.visible = a.mode === "return" || a.mode === "grow";
    device.visible = a.mode === "pad";
    device.position.set(a.x - 400, 1.5, a.device[2]);
    device.material.color.setHex(a.selected ? yellow : cyan);
    padsView.forEach(
      (m, i) => (m.visible = a.small && a.mode !== "return" && i === a.pad),
    );
    stomp.visible = a.move === "stomp";
    sweep.visible = a.move === "sweep";
    rotor.visible = sweep.visible && a.left <= 0;
    rotor.rotation.y = a.sweepAngle;
    line.visible = firing;
    if (firing) {
      line.position.lerpVectors(gun.position, aim, 0.5);
      line.scale.z = gun.position.distanceTo(aim);
      line.lookAt(a.aim);
      line.material.color.setHex(a.left <= 0.5 ? red : yellow);
    }
    ball.visible = !!a.shot;
    if (a.shot) {
      ball.position.copy(a.shot.p);
      ball.position.x -= 400;
    }
    deck.visible = a.tunnel || a.mode === "open";
    deck.scale.z = a.tunnel ? 1 : Math.max(0.001, a.fold);
    valve.visible = a.mode === "inside";
    entry.visible = a.mode === "entry";
    safe.visible = a.mode === "exit";
    arrow.rotation.z = a.mode === "exit" ? Math.PI : 0;
    locks.forEach((o, i) =>
      o.material.color.setHex(a.seals[i] ? cyan : yellow),
    );
    curtain.visible = a.laser !== "go" && a.mode === "inside";
    curtain.material.color.setHex(a.laser === "warning" ? yellow : red);
    wind.forEach((o, i) => {
      o.visible = a.mode === "inside";
      o.position.z =
        ((i * 0.13 + g.time * (strong(a.age) ? 2 : 0.4)) % 1.4) - 0.59;
    });
  };
}
