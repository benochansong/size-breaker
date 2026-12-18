import * as T from "three";
import { Game } from "./game.ts";
import { Range } from "./range.ts";
import { hoop, sizes, armor, stand } from "./lane.ts";
import {
  scene,
  mesh,
  box,
  label,
  cam,
  group,
  cyan,
  orange,
  steel,
  ink,
} from "./world.ts";
const x = hoop.x,
  yellow = 0xffbf24;
const crate = group(scene, x, 0, 18);
box(crate, 0x38556d, 0, 0.5, 0, 1, 1, 1);
for (const s of [-1, 1]) {
  for (const k of [-1, 1]) {
    box(crate, yellow, s * 0.47, 0.5, k * 0.47, 0.075, 1.01, 0.075, true);
    box(crate, yellow, 0, 0.5 + s * 0.46, k * 0.5, 0.99, 0.063, 0.018, true);
    box(crate, ink, k * 0.5, 0.5, 0, 0.02, 0.1, 1).rotation.x = s * 0.8;
  }
  const face = group(crate, 0, 0.5, s * 0.51);
  face.rotation.y = s < 0 ? Math.PI : 0;
  box(face, ink, 0, 0, 0, 0.72, 0.72, 0.02);
  box(face, yellow, 0, 0, 0.02, 0.052, 0.55, 0.015, true);
  for (const k of [-1, 1])
    for (const a of [-1, 1])
      box(
        face,
        yellow,
        k * 0.08,
        a * 0.19,
        0.02,
        0.22,
        0.052,
        0.02,
        true,
      ).rotation.z = -k * a * 0.8;
}
const eastCrate = crate.clone();
eastCrate.position.set(34, 0, 18);
eastCrate.rotation.y = -Math.PI / 2;
scene.add(eastCrate);
function edges(dashed: boolean) {
  const geo = new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1));
  const mat = dashed
    ? new T.LineDashedMaterial({ dashSize: 0.08, gapSize: 0.045 })
    : new T.LineBasicMaterial();
  mat.depthTest = false;
  mat.transparent = true;
  const m = new T.LineSegments(geo, mat);
  m.computeLineDistances();
  m.renderOrder = 7;
  scene.add(m);
  return m;
}
const active = edges(false),
  smaller = edges(true),
  bigger = edges(false);
const rim = mesh(
  scene,
  new T.TorusGeometry(1.03, 0.13, 14, 64),
  steel,
  x,
  hoop.y,
  15,
);
const guide = mesh(
  scene,
  new T.TorusGeometry(1.03, 0.032, 8, 64),
  cyan,
  x,
  hoop.y,
  15.13,
  true,
);
box(scene, steel, x, stand[4] / 2, 15, 0.16, stand[4], 0.16);
const aim = box(scene, cyan, -11.37, 4.18, 15, 0.1, 0.1, 0.04, true);
aim.rotation.z = 0.785;
box(scene, cyan, x - 0.36, 0.01, 22, 2.6, 0.012, 0.072, true);
box(scene, cyan, x - 0.36, 0.012, 22, 0.11, 0.013, 0.66, true);
label(scene, "RING", x - 0.36, 0.01, 21.2, 2.15, 0.85, "#73ffea").rotation.x =
  -Math.PI / 2;
const lights: T.Mesh<T.BufferGeometry, T.Material & { color: T.Color }>[] = [];
for (let i = 0; i < 10; i++)
  lights.push(box(scene, ink, x, 0.014, 5 + i, 0.28, 0.02, 0.38, true));
const panels = Array.from({ length: 12 }, (_, i) => {
  const a = group(scene);
  box(a, i % 2 ? steel : 0x304557, 0, 0, 0, armor[3] / 3 - 0.025, 1.22, 0.25);
  box(a, orange, 0, 0, 0.138, 0.94, 0.072, 0.024, true).rotation.z =
    ((i % 3) - 1) * 0.58;
  return a;
});
const badge = label(scene, "✓", x, 2.8, 4.3, 2.5, 2.5, "#6fffdc");
const halo = mesh(
  scene,
  new T.TorusGeometry(0.24, 0.026, 8, 32),
  cyan,
  0,
  0,
  0,
  true,
);
const blocked = group(scene);
for (const s of [-1, 1])
  box(blocked, orange, 0, 0, 0, 0.05, 0.42, 0.045, true).rotation.z = s * 0.78;
const pulse = mesh(
  scene,
  new T.TorusGeometry(1, 0.025, 8, 40),
  cyan,
  0,
  0,
  0,
  true,
);
pulse.material.transparent = true;
const trail = [1, 2, 3].map(() =>
  mesh(scene, new T.TorusGeometry(1.19, 0.018, 8, 36), cyan, 0, 0, 0, true),
);
import { graphics } from "./look.ts";
export function challenge(g: Game, r: Range, selected: boolean) {
  crate.visible = !g.mission;
  crate.scale.setScalar(g.crate[3]);
  eastCrate.scale.setScalar(g.patrol.crate[3]);
  const owner = r.arenaSelected ? g.patrol : g;
  const stone = r.current(g);
  for (const [i, line] of [smaller, active, bigger].entries()) {
    const level = owner.level + i - 1,
      d = sizes[level];
    line.visible = selected && !!d && !(i === 2 && stone);
    if (!line.visible) continue;
    line.position.set(owner.crate[0], owner.crate[1] + d / 2, owner.crate[2]);
    line.scale.setScalar(d + 0.018);
    line.material.color.setHex(
      i === 1 ? yellow : r.canResize(g, level) && r.cells ? cyan : orange,
    );
  }
  const time = r.breakAge;
  panels.forEach((m, i) => {
    m.visible = !g.broken || time < 1.5;
    const t = g.broken ? time : 0;
    m.position.set(
      x + ((i % 3) - 1) * (1.235 + t * 1.65),
      0.625 + Math.floor(i / 3) * 1.25 + t * (i % 4) - 9 * t * t,
      4 - t * (i % 5),
    );
    m.rotation.set(t * 3, t * ((i % 3) - 1) * 3, t * 2);
  });
  badge.visible = g.broken;
  const lit = g.broken || r.stones.some((s) => s.through);
  for (const m of lights) m.material.color.setHex(lit ? cyan : ink);
  guide.material.color.setHex(lit ? cyan : orange);
  rim.rotation.z = g.time * 0.25;
  halo.visible = blocked.visible = false;
  if (stone && g.form === 1 && !g.shift) {
    const marker =
      r.clearSpace(g, stone.p) &&
      (!g.mission?.iron || (stone.through && r.cells))
        ? halo
        : blocked;
    marker.visible = true;
    marker.position.copy(stone.p);
    marker.quaternion.copy(cam.quaternion);
    marker.scale.setScalar(
      Math.max(1, cam.position.distanceTo(stone.p) * 0.103),
    );
  }
  pulse.visible = r.pulseAge < (graphics.reduced ? 0.12 : 0.36);
  pulse.position.copy(r.pulse);
  pulse.quaternion.copy(cam.quaternion);
  pulse.scale.setScalar(1.2 + r.pulseAge * 6);
  pulse.material.opacity = 1 - r.pulseAge / 0.36;
  const big = r.stones.find((s) => s.r > 1);
  trail.forEach((m, i) => {
    m.visible = !!big && !graphics.reduced && graphics.level > 0;
    if (big) {
      m.position.copy(big.p).addScaledVector(big.v, -0.012 * (i + 1));
      m.quaternion.copy(cam.quaternion);
    }
  });
}
