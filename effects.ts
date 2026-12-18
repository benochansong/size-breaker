import * as T from "three";
import {
  mesh,
  box,
  group,
  cam,
  scene,
  wave,
  marker,
  arms,
  cyan,
  ink,
  white,
  orange,
} from "./world.ts";
import { graphics, palette, batch } from "./look.ts";
import type { Game } from "./game.ts";
import type { Range } from "./range.ts";
import { barrier } from "./patrol.ts";
import { tuning } from "./combo.ts";

const V = T.Vector3;
const motes = new T.InstancedMesh(
  new T.IcosahedronGeometry(1, 0),
  new T.MeshBasicMaterial(),
  128,
);
motes.frustumCulled = false;
motes.count = 0;
scene.add(motes);
const pool = Array.from({ length: 96 }, () => ({
  start: -10,
  life: 0,
  origin: new V(),
  v: new V(),
  r: 0,
  color: 0,
}));
const proxy = new T.Object3D(),
  color = new T.Color();
function dot(x: number, y: number, z: number, r: number, c: number) {
  if (motes.count >= 128) return;
  proxy.position.set(x, y, z);
  proxy.scale.setScalar(r);
  proxy.updateMatrix();
  motes.setMatrixAt(motes.count, proxy.matrix);
  motes.setColorAt(motes.count++, color.setHex(c));
}
const ring = mesh(
  scene,
  new T.TorusGeometry(1, 0.022, 6, 48),
  cyan,
  0,
  0,
  0,
  true,
);
ring.rotation.x = Math.PI / 2;
const cross = group(scene);
for (const i of [-1, 1])
  box(cross, 0xff6937, 0, 0, 0, 0.028, 0.22, 0.02, true).rotation.z = i * 0.78;
const gauge = group(arms[0], -0.118, -0.5, 0);
const bars = [0, 1, 2].map((i) =>
  box(gauge, cyan, 0, 0.09 - i * 0.052, 0, 0.032, 0.038, 0.19, true),
);
for (const arm of arms) {
  mesh(arm, new T.CylinderGeometry(0.135, 0.135, 0.065, 12), ink, 0, -0.27, 0);
  box(arm, 0xbfcbd4, 0, -0.435, 0.132, 0.157, 0.17, 0.035);
}
const cable = Array.from({ length: 18 }, (_, i) => {
  const u = i / 17;
  return box(
    scene,
    cyan,
    9 - u * 4.8,
    0.06,
    -4 + u * 2.84,
    0.086,
    0.071,
    0.298,
    true,
  );
});
for (const m of cable) m.rotation.y = -1.037;
const rayLight = new T.PointLight(0xffb152, 0, 18);
rayLight.position.set(0, 4, 1);
scene.add(rayLight);
const fissures = group(scene);
for (let i = 0; i < 12; i++)
  for (let j = 0; j < 3; j++) {
    const a = i * 2.4 + 0.11 * (j % 2);
    box(
      fissures,
      ink,
      Math.cos(a) * (j + 0.8),
      0,
      Math.sin(a) * (j + 0.8),
      0.05,
      0.025,
      1.32,
      true,
    ).rotation.y = Math.PI / 2 - a + 0.23 * (j % 2 ? 1 : -1);
  }
batch(fissures);
let active: Game | undefined,
  off = -10,
  broken = -10,
  cursor = 0,
  lastImpact = -1,
  lastSlam = -1,
  lastKneel = -1,
  wrong = -5;
function sync(g: Game) {
  if (active === g) return;
  active = g;
  cursor = 0;
  off = broken = wrong = -10;
  lastImpact = lastSlam = lastKneel = -1;
  for (const p of pool) p.life = 0;
}
function spray(g: Game, at: T.Vector3, n: T.Vector3, scale: number, c: number) {
  const count = graphics.reduced ? 3 : [5, 16, 26][graphics.level];
  for (let i = 0; i < count; i++) {
    const p = pool[cursor++ % pool.length];
    p.start = g.time;
    p.life = 0.35 + (i % 5) * 0.07;
    p.origin.copy(at);
    p.v
      .set(Math.sin(2.4 * i), 0.3 + (i % 5) * 0.29, Math.cos(2.4 * i))
      .addScaledVector(n, 1.45)
      .multiplyScalar(scale);
    p.r = (0.04 + 0.025 * (i % 4)) * scale;
    p.color = c;
  }
}
export function signal(g: Game, r: Range, e: string) {
  sync(g);
  if (e === "open" && !g.mission && g.stage === 1) off = g.time;
  if (e === "break") broken = g.time;
  if (e === "step" && g.form === 2 && !g.y && !g.vy) {
    const s = Math.floor(g.stride / Math.PI) % 2 ? 1 : -1;
    spray(
      g,
      new V(g.x + s * Math.cos(g.face), 0.04, g.z - s * Math.sin(g.face)),
      new V(0, 0.08, 0),
      1.35,
      g.mission ? 0xb0a398 : 0x89bcd8,
    );
  }
  const b = r.lastImpact;
  if (e === "impact" && b && b.serial !== lastImpact) {
    lastImpact = b.serial;
    spray(g, b.point, b.normal, b.radius, 0xffc16a);
  }
  const w = g.patrol.combo.wave;
  if (e === "slam" && w && lastSlam !== w.attack.id) {
    lastSlam = w.attack.id;
    spray(g, w.origin, new V(0, 1, 0), 2, 0xd6af82);
  }
}
export function blocked(g: Game) {
  sync(g);
  wrong = g.time;
  const h = g.form === 0 ? 0.16 : 1.75;
  let closest = Infinity;
  cross.position
    .set(g.x, g.y + h, g.z)
    .addScaledVector(new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw)), h * 0.56);
  for (const [x, y, z, w, H, d] of g.blocks) {
    const q = new V(
      T.MathUtils.clamp(g.x, x - w / 2, x + w / 2),
      T.MathUtils.clamp(g.y + h * 0.52, y, y + H),
      T.MathUtils.clamp(g.z, z - d / 2, z + d / 2),
    );
    const dist = q.distanceTo(new V(g.x, g.y + h * 0.52, g.z));
    if (dist < closest) {
      closest = dist;
      cross.position.copy(q);
      cross.position.lerp(new V(g.x, g.y + h * 0.52, g.z), 0.18);
    }
  }
  cross.scale.setScalar(h * 0.68);
}
export function paintEffects(g: Game, r: Range) {
  sync(g);
  for (const m of [wave, marker]) if (m.visible) trimWave(m, g, m.scale.x);
  const t = g.time,
    a = g.mission?.atlas,
    b = g.patrol.burst,
    c = g.patrol.combo;
  const low = graphics.level === 0,
    simple = graphics.reduced || low;
  const glow = palette(g.mission?.id ?? "gate_07").glow;
  const end = g.stage === 3;
  const stone = r.current(g),
    ready = !!stone && stone.through && r.cells > 0 && r.clearSpace(g, stone.p);
  bars.forEach((m, i) => {
    m.visible = i < r.capacity;
    m.material.color.setHex(i >= r.cells ? ink : ready ? white : cyan);
  });
  document.getElementById("glove")!.classList.toggle("charged", ready);
  rayLight.intensity =
    !simple && !end && t - broken < 1.3
      ? 90 * (1 - (t - broken) / 1.3) * glow
      : 0;
  rayLight.visible = rayLight.intensity > 0;
  cable.forEach((m, i) => {
    m.visible = !g.mission;
    m.material.color.setHex(!g.stage || t - off < i * 0.043 ? cyan : ink);
  });
  ring.visible = !!g.shift && !end;
  if (ring.visible) {
    ring.position.set(g.x, g.y + (g.body.h * g.shift) / 0.3, g.z);
    ring.scale.setScalar(g.body.r * 1.42);
  }
  cross.visible = t - wrong < 0.55 && !end && !g.shift;
  cross.quaternion.copy(cam.quaternion);
  fissures.visible =
    g.patrol.active &&
    g.patrol.time - c.impactTime < 0.62 &&
    !simple &&
    !!lastSlam &&
    lastSlam > 0;
  if (c.wave) {
    fissures.position.copy(c.wave.origin);
    fissures.position.y += 0.04;
  }
  motes.count = 0;
  if (end) {
    fissures.visible = false;
    return;
  }
  if (a?.mode === "armor" && lastKneel !== a.methods.length) {
    lastKneel = a.methods.length;
    spray(g, new V(405, 0.18, 3.2), new V(0, 1, 0), 1.55, 0xc9a884);
  }
  for (const p of pool) {
    const u = t - p.start;
    if (u < 0 || u >= p.life) continue;
    dot(
      p.origin.x + p.v.x * u,
      p.origin.y + Math.max(0, p.v.y * u - 3 * u * u),
      p.origin.z + p.v.z * u,
      p.r * (1 - u / p.life),
      p.color,
    );
  }
  if (!simple) {
    if (g.shift || c.dashLeft)
      for (const arm of arms) {
        const q = arm.localToWorld(new V(0, -0.58, 0));
        for (let i = 1; i < 8; i++)
          dot(
            q.x + Math.sin(g.face) * i * 0.08,
            q.y - i * g.body.h * 0.019,
            q.z + Math.cos(g.face) * i * 0.08,
            0.026 * g.body.h * (1 - i / 9),
            cyan,
          );
      }
    if (
      b.until &&
      !g.shift &&
      g.fits(g.x, g.y, g.z, { r: 2.1, h: 10.8, d: 16 })
    ) {
      for (let i = 0; i < 28; i++) {
        const r = 1 - ((i * 0.26 + t * 1.5) % 1);
        dot(
          g.x + Math.cos(i * 5) * r,
          0.018 + 0.04 * r,
          g.z + Math.sin(i * 5) * r,
          0.005,
          cyan,
        );
      }
    }
    if (a && (a.mode === "grow" || a.mode === "shrink")) {
      const k = a.mode === "grow" ? a.age / 1.6 : 1 - a.age / 1.6;
      for (let i = 0; i < 56; i++)
        dot(
          a.x + Math.cos(i * 2.4) * 8 * k,
          (2 + (i % 22)) * k,
          a.z + Math.sin(i * 2.4) * 7 * k,
          0.05 + 0.08 * k,
          cyan,
        );
    }
    if (g.form === 0 && !g.shift && g.y < 0.01 && graphics.level === 2) {
      for (let i = 0; i < 16; i++) {
        const x = Math.floor(g.x) + Math.sin(i * 41),
          z = Math.floor(g.z) + Math.cos(i * 17);
        if (Math.hypot(x - g.x, z - g.z) > 0.16)
          dot(x, 0.002 + Math.sin(i + t) * 0.0006, z, 0.0015, 0x949694);
      }
    }
  }
  motes.instanceMatrix.needsUpdate = true;
  if (motes.instanceColor) motes.instanceColor.needsUpdate = true;
}
// Remove sectors behind actual collision cover. Rings remain visual only.
export function trimWave(m: T.Mesh, g: Game, r: number) {
  const geo = m.geometry as T.RingGeometry;
  const idx = geo.index!,
    n = geo.parameters.thetaSegments;
  const start = m.position.clone().setY(m.position.y + tuning.slam.rayHeight);
  const cover = g.patrol.cover;
  let count = 0;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / n;
    const end = start.clone().add(new V(Math.cos(a) * r, 0, -Math.sin(a) * r));
    if (
      barrier(start, end, cover) !== Infinity ||
      (g.mission && !g.mission.supported(end.x, end.z))
    )
      continue;
    const j = i + n + 1;
    idx.setXYZ(count, i, j, i + 1);
    idx.setXYZ(count + 3, j, j + 1, i + 1);
    count += 6;
  }
  geo.setDrawRange(0, count);
  idx.needsUpdate = true;
}
