import { graphics, batch, lightStage } from "./look.ts";
import * as T from "three";
import { fistAngle } from "./atlas.ts";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { floorAt, tuning } from "./combo.ts";
import { walls, cargo, Game, clamp } from "./game.ts";
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.01, 260);
export const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
window.onresize = resize;
resize();
const V = T.Vector3;
export const cyan = 0x42ffec,
  orange = 0xff7329,
  ink = 0x122233,
  steel = 0x425971,
  white = 0xeef5f4;
const fixed = new T.Group();
scene.add(fixed);
export function group(p: T.Object3D, x = 0, y = 0, z = 0) {
  const a = new T.Group();
  a.position.set(x, y, z);
  p.add(a);
  return a;
}
export const cube = new T.BoxGeometry();
export function mesh(
  p: T.Object3D,
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  lit = false,
) {
  const m = new T.Mesh(
    geo,
    lit
      ? new T.MeshBasicMaterial({ color: c })
      : new T.MeshStandardMaterial({
          color: c,
          roughness:
            c === steel ? 0.39 : c === ink ? 0.84 : c === white ? 0.46 : 0.68,
          metalness: c === steel ? 0.48 : c === orange ? 0.25 : 0.04,
        }),
  );
  m.position.set(x, y, z);
  m.castShadow = !lit;
  m.receiveShadow = !lit;
  p.add(m);
  return m;
}
export function box(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  lit = false,
) {
  const m = mesh(p, cube, c, x, y, z, lit);
  m.scale.set(w, h, d);
  return m;
}
import { signs, translate } from "./language.ts";
const signKeys = new Map(
  Object.entries(signs).map(([id, pair]) => [pair[0], id]),
);
const repaint = new Set<() => void>();
let korean = document.documentElement.lang === "ko";
export function translateSigns(ko: boolean) {
  if (korean === ko) return;
  korean = ko;
  for (const paint of repaint) paint();
}
export function label(
  p: T.Object3D,
  str: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color = "#fff3db",
) {
  const cv = document.createElement("canvas");
  cv.width = w >= 6 ? 1024 : w >= 1.5 || str.length > 4 ? 512 : 256;
  cv.height = cv.width / 2;
  const ctx = cv.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.scale(cv.width / 1024, cv.height / 512);
  const map = new T.CanvasTexture(cv);
  const key = signKeys.get(str);
  const paint = () => {
    ctx.clearRect(0, 0, 1024, 512);
    ctx.font =
      '900 390px Arial Black, Arial,"Malgun Gothic","Noto Sans KR", sans-serif';
    ctx.fillText(key ? translate(signs, key, korean) : str, 512, 268, 988);
    map.needsUpdate = true;
  };
  paint();
  if (key) {
    repaint.add(paint);
    map.addEventListener("dispose", () => repaint.delete(paint));
  }
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
scene.fog = new T.FogExp2(0xffb184, 0.012);
export const sky = new T.Mesh(
  new T.SphereGeometry(180, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    uniforms: {
      horizon: { value: new T.Color(0xffad74) },
      source: { value: new V(0, 1, 0) },
    },
    fragmentShader: `varying vec3 v;uniform vec3 horizon;uniform vec3 source;void main(){
vec3 n=normalize(v);float d=distance(n,source);
vec3 col=mix(horizon,vec3(.055,.17,.37),smoothstep(.16,.86,n.y));
col+=vec3(1.,.48,.2)*.06/(d+.03)+vec3(1.,.8,.6)*(1.-smoothstep(.052,.055,d));
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  }),
);
scene.add(sky, new T.HemisphereLight(0xfff7ed, 0xd0defd, 2.04));
const fill = new T.DirectionalLight(0xb4ddff, 0.59);
fill.position.set(-3, 2, 6);
scene.add(fill);
const sun = new T.DirectionalLight(0xffcc96, 2.5);
sun.position.set(30, 39, -22);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -37,
  right: 37,
  top: 37,
  bottom: -37,
  far: 110,
});
sun.shadow.normalBias = 0.018;
sun.shadow.bias = -0.00025;
scene.add(sun);
const cv = document.createElement("canvas");
cv.width = cv.height = 1024;
const ctx = cv.getContext("2d")!;
ctx.fillStyle = "#536070";
ctx.fillRect(0, 0, 1024, 1024);
for (let i = 0; i < 85000; i++) {
  ctx.fillStyle = Math.random() < 0.5 ? "#18273b44" : "#f2ede22c";
  ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
}
ctx.strokeStyle = "#233440";
ctx.lineWidth = 4;
ctx.strokeRect(0, 0, 1024, 1024);
const ground = new T.CanvasTexture(cv);
ground.colorSpace = T.SRGBColorSpace;
ground.wrapS = ground.wrapT = T.RepeatWrapping;
ground.repeat.set(11, 14);
ground.anisotropy = 8;
export const floor = mesh(scene, new T.PlaneGeometry(44, 56), white, 0, 0, 0);
floor.rotation.x = -Math.PI / 2;
(floor.material as T.MeshStandardMaterial).map = ground;
const annex = floor.clone();
annex.geometry = new T.PlaneGeometry(20, 28);
annex.position.set(-32, 0, 14);
scene.add(annex);
const east = floor.clone();
east.geometry = new T.PlaneGeometry(32, 28);
east.position.set(38, 0, 14);
scene.add(east);
for (const [i, [x, y, z, w, h, d]] of walls.entries()) {
  box(fixed, i >= 5 ? 0x36485a : steel, x, y + h / 2, z, w, h, d);
}
for (const s of [-1, 1]) {
  for (let i = -26; i <= 26; i += 4) {
    if (i < 0) box(fixed, ink, 21.85 * s, 8, i, 0.4, 16, 0.35);
    if (i < 0) box(fixed, steel, 21.63 * s, 4, i, 0.08, 7, 0.27);
    if (Math.abs(i) < 22) box(fixed, ink, i, 8, 27.85 * s, 0.34, 16, 0.4);
  }
  for (let x = -21; x <= 21; x += 1.5)
    if (Math.abs(x) > 6) {
      box(fixed, 0x304157, x, 8.5, 1.02 * s, 0.075, 15, 0.075);
      for (const y of [3, 10, 15])
        box(fixed, ink, x, y, 1.04 * s, 1.5, 0.13, 0.1);
    }
  for (const k of [-1, 1]) {
    box(fixed, ink, k * 6.45, 8, s * 1.1, 0.89, 16, 0.48);
    box(fixed, orange, k * 6.45, 8, s * 1.36, 0.32, 15.8, 0.06);
    for (let y = 1; y < 16; y += 3)
      box(fixed, 0xffd49b, k * 6.45, y, s * 1.41, 0.14, 1, 0.05, true);
    box(fixed, 0xe9b458, k * 5.6, 0.005, s * 13, 0.11, 0.009, 24);
    for (let z = 2; z < 26; z += 2)
      box(fixed, 0xfff1ca, k * 5.3, 0.006, s * z, 0.14, 0.01, 0.72);
  }
  const side = group(fixed);
  side.rotation.y = s === 1 ? 0 : Math.PI;
  label(side, "G A T E", 0, 14.96, 1.35, 5, 1.4);
  label(side, "SECTOR  07", -14, 7, 1.13, 10, 2.8, "#9babb6");
  for (let x = -20; x <= 20; x += 4) {
    box(fixed, ink, x, 16.55, s, 0.09, 1.1, 0.09);
    box(fixed, ink, x, 17.05, s, 4, 0.09, 0.09);
    if (x % 8 === 0) box(fixed, 0xff5222, x, 17.2, s, 0.17, 0.2, 0.17, true);
  }
  for (let i = 0; i < 2; i++) {
    const crane = group(
      fixed,
      s * (9 + i * (s < 0 ? 37 : 49)),
      0,
      -14 + i * 30,
    );
    const h = 31 + i * 6;
    for (const k of [-1, 1]) {
      box(crane, ink, k * 1, h / 2, 0, 0.38, h, 0.5);
      box(crane, ink, 2, h + k, 0, 26, 0.31, 0.6);
    }
    for (let j = 0; j < 13; j++)
      box(crane, ink, j * 2 - 10, h, 0, 0.17, 2.9, 0.3).rotation.z =
        j % 2 ? 0.78 : -0.78;
    box(crane, ink, 0, h + 2, 0, 1, 6, 1);
    box(crane, orange, -8, h, 0, 5, 2.6, 2);
    box(crane, ink, 12, h - 4, 0, 0.09, 8, 0.09);
    box(crane, ink, 12, h - 8, 0, 0.7, 0.8, 0.7);
  }
}
for (const [x, , z, w, h] of cargo)
  for (let y = 1.5; y < h; y += 3) {
    const c = x > 0 ? 0xc65324 : 0x22616e;
    box(fixed, c, x, y, z, w, 3, 3);
    for (const k of [-1, 1]) {
      for (let i = -3.8; i < 4; i += 0.38)
        box(fixed, c, x + i, y, z + k * 1.51, 0.17, 2.85, 0.11);
      for (const j of [-1, 1])
        box(fixed, ink, x, y + j * 1.46, z + k * 1.54, 8, 0.1, 0.1);
    }
  }
for (let i = 0; i < 6; i++) {
  mesh(
    fixed,
    new T.CylinderGeometry(0.07, 0.075, 0.065, 6),
    steel,
    9 + (i % 2 ? 1 : -1) * 0.55,
    0.033,
    1.17 + Math.floor(i / 2) * 0.28,
  );
}
for (let i = 0; i < 3; i++)
  mesh(
    fixed,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new V(11, 0.05, 1),
        new V(11.5, 0.05, 3 + i * 0.15),
        new V(14, 0.05, 3 + i * 0.15),
        new V(21, 0.05, 8),
      ]),
      30,
      0.056,
      8,
      false,
    ),
    ink,
    0,
    0,
    0,
  );
for (const s of [-1, 1]) {
  box(fixed, cyan, 9 + s * 0.41, 0.09, 0, 0.02, 0.18, 2, true);
  for (let i = -6; i <= 30; i++)
    box(fixed, cyan, 9 + s * 0.31, 0.001, i * 0.25, 0.018, 0.002, 0.13, true);
  box(
    fixed,
    cyan,
    9 + s * 0.42,
    1.28,
    1.13,
    0.18,
    1.24,
    0.09,
    true,
  ).rotation.z = -s * 0.78;
}
const approachLights = Array.from({ length: 11 }, (_, i) =>
  box(scene, cyan, 2.5 + i * 0.59, 0.018, 3.4, 0.39, 0.022, 0.08, true),
);
box(fixed, cyan, 9, 1.96, 1.13, 0.22, 2.14, 0.09, true);
label(fixed, "MICRO", 9, 3.7, 1.2, 3.7, 1.2, "#55ffed");
box(fixed, ink, 9, 0.75, -4, 0.84, 1.5, 0.68);
export const screen = box(scene, cyan, 9, 1.16, -3.64, 0.7, 0.48, 0.07, true);
for (let i = 0; i < 5; i++)
  box(fixed, steel, 9, 0.4 + i * 0.09, -3.64, 0.6, 0.04, 0.05);
export const pad = mesh(
  scene,
  new T.RingGeometry(2.72, 3, 64),
  steel,
  0,
  0.015,
  21,
  true,
);
pad.rotation.x = -Math.PI / 2;
label(fixed, "EXIT", 0, 0.012, 21, 4, 2, "#f5cc85").rotation.x = -Math.PI / 2;
export const gate = group(scene),
  shield = group(gate),
  cracks = group(gate);
for (const s of [-1, 1]) {
  const side = group(gate);
  side.rotation.y = s === 1 ? 0 : Math.PI;
  for (let i = 0; i < 10; i++) {
    mesh(
      side,
      new T.BoxGeometry(1.17, 13.98, 1, 1, 8, 1),
      0x273d50,
      i * 1.2 - 5.4,
      7,
      0.49,
    );
    for (const y of [1, 3.3, 11.5, 13.25]) {
      box(side, ink, i * 1.2 - 5.4, y, 1.05, 1.19, 0.47, 0.24);
      mesh(
        side,
        new T.CylinderGeometry(0.09, 0.09, 0.08, 6),
        steel,
        i * 1.2 - 5.4,
        y,
        1.2,
      ).rotation.x = 1.57;
    }
  }
  for (let i = -7; i <= 7; i++)
    box(side, orange, i * 0.74, 0.47, 1.02, 0.37, 0.7, 0.05, true).rotation.z =
      -0.46;
  label(side, "07", 0, 7.8, 1.06, 12, 8.5);
  box(side, 0xff7538, 0, 12.36, 1.22, 9, 0.08, 0.04, true);
  batch(side);
  for (const m of side.children) {
    if (!(m instanceof T.Mesh) || m.geometry === cube || m.material.map)
      continue;
    const position = m.geometry.attributes.position;
    const bent = position.clone();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + m.position.x,
        y = position.getY(i) + m.position.y;
      bent.setZ(
        i,
        position.getZ(i) - 0.32 * Math.max(0, 1 - Math.hypot(x, y - 7) * 0.17),
      );
    }
    m.geometry.morphAttributes.position = [bent];
    m.updateMorphTargets();
  }
  const lock = group(shield, 0, 3.36, s * 1.32);
  box(lock, ink, 0, 0, 0, 2, 2, 0.1);
  box(lock, orange, 0, -0.18, 0, 0.91, 0.7, 0.18, true);
  mesh(lock, new T.TorusGeometry(0.31, 0.099, 8, 24), orange, 0, 0.23, 0, true);
  box(lock, ink, 0, -0.16, 0, 0.14, 0.32, 0.24);
  for (let i = 0; i < 7; i++) {
    const line = group(cracks, 0, 7, s * 1.34);
    line.rotation.z = i * 0.9;
    for (let j = 0; j < 6; j++)
      box(
        line,
        0xff9633,
        (j % 2) * 0.23,
        j + 0.5,
        0,
        0.098,
        1.11,
        0.05,
        true,
      ).rotation.z = (j % 2 ? 1 : -1) * 0.46;
  }
}
// Batch static geometry by material.
const originals: T.Mesh[] = [];
const batches = new Map<number, T.BufferGeometry[]>();
fixed.updateMatrixWorld(true);
fixed.traverse((o) => {
  if (!(o instanceof T.Mesh) || o.material.map) return;
  const key =
    o.material.color.getHex() + (o.material.isMeshBasicMaterial ? 16777216 : 0);
  if (!batches.has(key)) batches.set(key, []);
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
  batches.get(key)!.push(g.index ? g.toNonIndexed() : g);
  originals.push(o);
});
for (const o of originals) o.removeFromParent();
originals.length = 0;
for (const [key, list] of batches)
  mesh(scene, mergeGeometries(list), key % 16777216, 0, 0, 0, key >= 16777216);
batches.clear();
export const hero = group(scene);
function suit(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  lit = false,
) {
  return mesh(
    p,
    new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.25),
    c,
    x,
    y,
    z,
    lit,
  );
}
suit(hero, ink, 0, 0.98, 0, 0.46, 0.61, 0.35);
suit(hero, white, 0, 1.23, 0, 0.64, 0.44, 0.41);
suit(hero, ink, 0, 1.24, 0.23, 0.44, 0.48, 0.21);
suit(hero, steel, 0, 1.24, 0.33, 0.32, 0.36, 0.09);
for (let j = 0; j < 3; j++)
  suit(hero, cyan, 0, 1.17 + 0.075 * j, 0.38, 0.21, 0.031, 0.015, true);
suit(hero, white, 0, 1.6, 0, 0.5, 0.4, 0.48);
suit(hero, ink, 0, 1.61, -0.101, 0.53, 0.23, 0.38);
suit(hero, cyan, 0, 1.62, -0.287, 0.38, 0.065, 0.02, true);
suit(hero, orange, 0, 1.62, 0.234, 0.1, 0.27, 0.03, true);
export const arms: T.Group[] = [],
  legs: T.Group[] = [];
for (const s of [-1, 1]) {
  const a = group(hero, s * 0.382, 1.34, 0),
    l = group(hero, s * 0.162, 0.81, 0);
  arms.push(a);
  legs.push(l);
  suit(a, ink, 0, -0.28, 0, 0.18, 0.66, 0.21);
  suit(a, white, 0, -0.05, 0, 0.24, 0.27, 0.32);
  suit(a, orange, 0, -0.18, 0, 0.235, 0.084, 0.25);
  suit(a, white, 0, -0.45, 0, 0.22, 0.28, 0.26);
  suit(a, cyan, 0, -0.58, 0, 0.23, 0.097, 0.27, true);
  suit(a, ink, 0, -0.71, 0, 0.21, 0.23, 0.24);
  suit(l, ink, 0, -0.34, 0, 0.222, 0.73, 0.25);
  suit(l, white, 0, -0.16, 0, 0.25, 0.32, 0.31);
  suit(l, white, 0, -0.55, 0, 0.24, 0.3, 0.29);
  suit(l, ink, 0, -0.72, -0.04, 0.27, 0.18, 0.42);
}
// Shoulder motion pivots above the hips so the boots stay on the floor.
const torso = group(hero, 0, 0.8, 0);
for (const child of [...hero.children])
  if (child !== torso && !legs.includes(child as T.Group)) {
    child.position.y -= 0.8;
    torso.add(child);
  }
const echoes = [0.18, 0.105, 0.055].map((opacity) => {
  const copy = hero.clone(),
    mat = new T.MeshBasicMaterial({
      color: cyan,
      transparent: true,
      opacity,
      depthWrite: false,
    });
  copy.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.material = mat;
      o.castShadow = false;
    }
  });
  scene.add(copy);
  return copy;
});
function combatRing(inner: number, color: number) {
  const band = mesh(
    scene,
    new T.RingGeometry(inner, 1, 96),
    color,
    0,
    0,
    0,
    true,
  );
  band.rotation.x = -Math.PI / 2;
  band.material.transparent = true;
  band.material.depthWrite = false;
  return band;
}
export const marker = combatRing(0.988, cyan),
  wave = combatRing(0.958, orange);
const dust = Array.from({ length: 26 }, (_, i) => {
  const m = mesh(
    scene,
    new T.IcosahedronGeometry(1, 0),
    0xe4c9a5,
    0,
    0,
    0,
    true,
  );
  m.material.transparent = true;
  m.material.depthWrite = false;
  return m;
});
const impactCenter = new V();
function combatPose(g: Game) {
  const p = g.patrol,
    c = p.combo,
    t = p.time - c.impactTime;
  const active = c.enabled(g),
    dash = !!c.dashLeft && active;
  const wind = active && (c.slammed || c.queued || c.recover > p.time);
  const bend = dash
    ? -0.64
    : c.slammed
      ? -0.38
      : wind && !c.queued
        ? -0.85 * Math.max(0, 1 - t / g.buffs.recovery)
        : 0;
  torso.rotation.set(bend, dash ? -0.54 : 0, 0);
  arms.forEach((a, i) => {
    a.rotation.z = wind ? (i ? -0.48 : 0.48) : 0;
    if (wind)
      a.rotation.x = c.queued
        ? 2.74
        : c.slammed
          ? 1.68
          : Math.max(0.08, 1.2 - 3 * t);
    if (dash) a.rotation.x = i ? 1.32 : -0.72;
  });
  echoes.forEach((m, i) => {
    const at = c.trail[i * 3 + 1];
    m.visible = dash && !!at && !graphics.reduced && graphics.level > 0;
    if (m.visible) {
      m.position.copy(at);
      m.rotation.copy(hero.rotation);
    }
  });
  marker.visible = active && (c.queued || c.slammed);
  if (marker.visible) {
    marker.position.set(g.x, floorAt(g) + 0.038, g.z);
    marker.scale.setScalar(tuning.slam.inner);
  }
  wave.visible = active && !!c.wave;
  if (c.wave) {
    impactCenter.copy(c.wave.origin);
    wave.position.copy(impactCenter);
    wave.position.y += 0.058;
    wave.scale.setScalar(
      (tuning.slam.outer * c.wave.age) / tuning.slam.duration,
    );
  }
  dust.forEach((m, i) => {
    m.visible =
      active &&
      t >= 0 &&
      t < 0.53 &&
      i < (graphics.reduced ? 4 : graphics.level ? 26 : 9);
    if (!m.visible) return;
    const a = i * 2.4,
      d = 1.55 + t * (9 + (i % 5));
    m.position
      .set(
        Math.cos(a) * d,
        0.08 + Math.sin(t * 5.9) * (0.25 + (i % 3) * 0.14),
        Math.sin(a) * d,
      )
      .add(impactCenter);
    m.scale.setScalar(0.2 + t * 0.56);
    m.material.opacity = 0.63 * (1 - t / 0.53);
  });
}
export const shadow = mesh(
  scene,
  new T.CircleGeometry(1, 32),
  0x081625,
  0,
  0.007,
  0,
  true,
);
shadow.rotation.x = -Math.PI / 2;
shadow.material.transparent = true;
shadow.material.opacity = 0.53;
export const ray = new T.Ray(),
  bounds = new T.Box3(),
  out = new V();
export function camera(g: Game, aim = 0) {
  const { h, d } = g.body;
  const close = g.patrol.grid?.camera ?? 0;
  const origin = new V(g.x, g.y + h * 0.77, g.z);
  // Keep the impact footprint visible as the suit grows.
  const blend = g.patrol.active ? clamp((h - 1.8) / 9, 0, 1) : 0;
  const pitch = clamp(g.pitch + blend * 0.47, -1.2, 1.12);
  const forward = new V(
    -Math.sin(g.yaw) * Math.cos(pitch),
    -Math.sin(pitch),
    -Math.cos(g.yaw) * Math.cos(pitch),
  );
  const offset = forward
    .clone()
    .multiplyScalar(-d * (1 - 0.56 * aim - 0.54 * close))
    .add(
      new V(
        Math.cos(g.yaw) * 0.59 * aim,
        h * 0.115,
        -Math.sin(g.yaw) * 0.59 * aim,
      ),
    );
  let dist = offset.length();
  ray.set(origin, offset.normalize());
  cam.near = Math.min(0.07, h * 0.009);
  const margin = cam.near * 2.1;
  for (const [x, y, z, w, H, D] of g.blocks) {
    bounds.min.set(x - w / 2, y, z - D / 2);
    bounds.max.set(x + w / 2, y + H, z + D / 2);
    bounds.expandByScalar(margin);
    if (ray.intersectBox(bounds, out))
      dist = Math.min(dist, out.distanceTo(origin));
  }
  if (offset.y < 0) dist = Math.min(dist, (origin.y - margin) / -offset.y);
  cam.position.copy(ray.at(dist, out));
  cam.lookAt(cam.position.clone().add(forward));
  cam.rotateX(-blend * 0.31);
  cam.fov = 62 - aim * 12 + close * 9;
  cam.updateProjectionMatrix();
  hero.visible = dist > h * 0.52;
}
export function renderWorld(g: Game, menu: boolean, aim = 0) {
  const dx = g.mission ? 400 : g.patrol.district ? 54 : 0,
    dz = g.mission ? g.z : g.patrol.district ? -25 : 0;
  const ending = g.stage === 3 && !!g.mission?.atlas;
  lightStage(
    g.mission?.id ?? "gate_07",
    renderer,
    scene,
    sun,
    sky.material,
    ending ? 0 : dx,
    ending ? 0 : dz,
  );
  const h = g.body.h;
  hero.position.set(g.x, g.y, g.z);
  hero.scale.setScalar(h / 1.8);
  hero.rotation.y = g.face;
  shadow.visible = true;
  shadow.position.set(
    g.x,
    (g.mission?.atlas?.floor(g.x, g.z) ?? 0) + (g.form === 0 ? 0.0005 : 0.002),
    g.z,
  );
  shadow.scale.setScalar(h * 0.28);
  shadow.material.opacity = g.form === 0 ? 0.64 : 0.43;
  const run = g.moving ? Math.sin(g.stride) * 0.65 : 0;
  for (let i = 0; i < 2; i++) {
    legs[i].rotation.x = g.y ? (i ? 0.54 : -0.45) : i ? run : -run;
    arms[i].rotation.x = g.y
      ? -0.7
      : (i ? -run : run) + 0.08 + 0.055 * Math.sin(g.time * 3);
  }
  if (g.attack) arms[1].rotation.x = fistAngle(g.attack);
  combatPose(g);
  approachLights.forEach((light, i) => {
    light.visible =
      !menu &&
      !g.mission &&
      !g.stage &&
      !g.passed &&
      g.z < 6 &&
      Math.abs(g.x) < 10;
    if (light.visible)
      light.scale.y = 0.7 + Math.max(0, Math.cos(i * 0.6 - g.time * 3)) * 2;
  });
  gate.visible = g.stage < 2;
  shield.visible = g.stage === 0;
  cracks.visible = g.hits === 1;
  for (const leaf of gate.children)
    if (leaf !== cracks && leaf !== shield)
      for (const o of leaf.children)
        if (o instanceof T.Mesh && o.morphTargetInfluences)
          o.morphTargetInfluences[0] = g.hits === 1 ? 1 : 0;
  screen.material.color.setHex(g.stage ? orange : cyan);
  pad.material.color.setHex(g.stage >= 2 ? cyan : steel);
  camera(g, aim);
  // Keep the drum and both walls readable without moving the player's view.
  const inLane = g.x < -22 && g.z > 10 && Math.cos(g.yaw) > 0.55;
  const district = g.patrol.district;
  const watchingCollapse =
    district &&
    [district.awning, district.tower].some(
      (f) => f.phase === "warn" || f.phase === "fall",
    );
  const fade =
    (!g.mission &&
      g.form === 1 &&
      Math.hypot(g.x - 15, g.z - 6) < 5 &&
      Math.abs(Math.atan2(15 - g.x, g.z - 6) + g.yaw) < 0.22) ||
    (!!g.mission?.atlas && g.stage !== 3 && (g.form === 2 || aim > 0.1)) ||
    (!!g.mission &&
      (aim > 0.05 ||
        (g.mission.iron && (!g.mission.unlocked || g.form === 2)))) ||
    (district?.grid.camera ?? 0) > 0.25 ||
    (g.patrol.active &&
      g.body.h > 6 &&
      (watchingCollapse ||
        g.patrol.living.some(
          (b) =>
            Math.hypot(b.pos.x - g.x, b.pos.z - g.z) < (district ? 14 : 10),
        ))) ||
    (inLane &&
      !g.moving &&
      (aim > 0.05 ||
        g.chain.mode === "slope" ||
        g.chain.mode === "flat" ||
        g.chain.mode === "air"));
  hero.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mat = o.material;
    if (mat.transparent !== fade) {
      mat.transparent = fade;
      mat.opacity = fade ? 0.105 : 1;
      mat.needsUpdate = true;
    }
  });
  if (menu) {
    cam.position.set(-3, 2.15, 23.7);
    cam.lookAt(0.35, 4.2, 0);
    cam.fov = 59;
    cam.updateProjectionMatrix();
    hero.visible = true;
  }
  cam.updateMatrixWorld();
  sky.position.copy(cam.position);
}
