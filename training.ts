import * as T from "three";
import { Game, dt, cover, rack } from "./game.ts";
import { config, Range, targets, hand, step, sweep } from "./range.ts";
import {
  scene,
  mesh,
  box,
  group,
  label,
  cyan,
  steel,
  orange,
  ink,
  white,
  arms,
  cam,
} from "./world.ts";
const vec = T.Vector3;
for (const [x, y, z, w, h, d] of [cover, rack]) {
  box(scene, steel, x, y + h / 2, z, w, h, d);
  box(
    scene,
    h < 1 ? cyan : orange,
    x,
    h - 0.07,
    z,
    w + 0.01,
    0.1,
    d + 0.01,
    true,
  );
}
label(scene, "RANGE", -6.6, 0.34, 16, 1.62, 0.6, "#6effef");
label(scene, "RANGE", -8, 0.012, 18.4, 3.2, 1.25, "#6effef").rotation.x =
  -Math.PI / 2;
box(scene, cyan, -8, 0.011, 17, 4, 0.012, 0.058, true);
for (let j = 0; j < 9; j++)
  box(scene, cyan, -3.3 - j * 0.3, 0.007, 15.8, 0.16, 0.009, 0.07, true);
box(scene, ink, -4.35, 0.27, 14.3, 2, 0.54, 0.36);
box(scene, cyan, -4.35, 0.54, 14.3, 2, 0.05, 0.37, true);
label(scene, "← RANGE", -4.35, 0.27, 14.5, 1.85, 0.46, "#69ffed");
const plates = targets.map((p, i) => {
  const base = group(scene, p.x, p.y, p.z);
  box(scene, ink, p.x, 0.5, p.z, 0.12, 1, 0.12);
  mesh(
    base,
    new T.CylinderGeometry(0.7, 0.7, 0.09, 48),
    orange,
    0,
    0,
    0,
    true,
  ).rotation.x = Math.PI / 2;
  for (const r of [0.32, 0.61])
    mesh(base, new T.TorusGeometry(r, 0.033, 8, 48), white, 0, 0, 0.05, true);
  const led = box(base, ink, 0, 0.79, 0, 0.57, 0.08, 0.08, true);
  const check = group(base, 0, 0, 0.071);
  box(check, ink, -0.105, -0.055, 0, 0.075, 0.205, 0.02, true).rotation.z = 0.7;
  box(check, ink, 0.066, 0.026, 0, 0.075, 0.41, 0.02, true).rotation.z = -0.65;
  label(scene, [5, 10, 14][i] + " M", p.x, 0.46, p.z + 0.09, 1.24, 0.48);
  return { base, check, led, age: 1 };
});
const rock = new T.DodecahedronGeometry(0.102, 0);
const stones = Array.from({ length: 3 }, (_, i) => {
  const m = mesh(scene, rock, 0xa29787, 0, 0, 0);
  m.rotation.set(i, i * 0.4, i * 0.8);
  const outline = mesh(m, rock, cyan, 0, 0, 0, true);
  outline.scale.setScalar(1.17);
  outline.material.side = T.BackSide;
  return { m, outline };
});
const dots = new T.InstancedMesh(
  new T.SphereGeometry(0.027, 6, 5),
  new T.MeshBasicMaterial({ color: cyan, depthTest: false }),
  512,
);
dots.frustumCulled = false;
dots.renderOrder = 4;
scene.add(dots);
const ring = mesh(
  scene,
  new T.TorusGeometry(0.21, 0.033, 8, 40),
  cyan,
  0,
  0,
  0,
  true,
);
const cross = group(scene);
for (const sign of [-1, 1])
  box(cross, orange, 0, 0, 0, 0.056, 0.39, 0.05, true).rotation.z =
    sign * 0.785;
ring.material.depthTest = false;
ring.renderOrder = 5;
cross.children.forEach((o) => {
  if (o instanceof T.Mesh) {
    o.material.depthTest = false;
    o.renderOrder = 5;
  }
});
const sparks = Array.from({ length: 14 }, () =>
  box(scene, 0xffca5a, 0, 0, 0, 0.03, 0.085, 0.03, true),
);
let age = 1;
const sparkPos = new vec(),
  mat = new T.Matrix4();
export function impact(r: Range) {
  if (!r.first) return;
  plates[r.first.id].age = age = 0;
  sparkPos.copy(r.first.p);
}
export function clearRange() {
  age = 1;
  for (const p of plates) p.age = 1;
}
export const sight = () => cam.getWorldDirection(new vec());
export let prediction: ReturnType<typeof step> = null;
export function training(g: Game, r: Range, delta: number) {
  const look = sight(),
    picked = r.candidate(g, cam.position, look);
  age += delta;
  sparks.forEach((m, i) => {
    m.visible = age < 0.32;
    if (m.visible)
      m.position
        .set(
          Math.sin(i * 8) * age * 3,
          age * (i % 6) - age * age * 10,
          Math.cos(i * 3) * age * 3,
        )
        .add(sparkPos);
  });
  plates.forEach((p, i) => {
    p.age += delta;
    p.base.rotation.x = -0.68 * Math.sin(Math.min(p.age * 2.6, 1) * Math.PI);
    p.check.visible = r.scored.has(i);
    p.led.material.color.setHex(r.scored.size === 3 ? cyan : ink);
  });
  if (r.release) arms[1].rotation.x = (1.73 * r.release) / 0.26;
  for (const s of r.stones) {
    const { m, outline } = stones[s.id];
    outline.visible = s === picked;
    m.scale.setScalar(s.r / config.radius);
    m.position.copy(s.p);
    if (s.state === "held") {
      const start = new vec(g.x, g.y + 1.34, g.z);
      let angle = 1.06 + 1.13 * r.power;
      if (sweep(start, hand(g, angle), s.r, g.blocks)) angle = 0.18;
      arms[1].rotation.x = angle;
      const target = hand(g, angle);
      const hit = sweep(start, target, s.r, g.blocks);
      m.position.lerp(hit ? hit.p : target, Math.min(1, s.age * 9));
    }
  }
  prediction = null;
  dots.count = 0;
  cross.visible = ring.visible = false;
  if (r.held && (r.aiming || r.charge !== null)) {
    const { p, v, blocks } = r.shot(g, cam.position, look);
    let length = 1;
    for (let i = 0; i < 510; i++) {
      if (length > 0.23) {
        dots.setMatrixAt(dots.count++, mat.makeTranslation(p.x, p.y, p.z));
        length = 0;
      }
      length += v.length() * dt;
      const hit = step(p, v, config.radius, blocks, g.mission, g.time + i * dt);
      if (hit) {
        prediction = hit;
        const marker = hit.id >= 0 ? ring : cross;
        marker.visible = true;
        marker.position.copy(hit.p);
        marker.quaternion.copy(cam.quaternion);
        break;
      }
    }
    dots.instanceMatrix.needsUpdate = true;
  }
  return picked;
}
