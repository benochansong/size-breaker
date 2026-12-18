import * as T from "three";
import {
  box,
  mesh,
  group,
  scene,
  cam,
  label,
  steel,
  ink,
  white,
  floor,
} from "./world.ts";
import { batch, graphics } from "./look.ts";
import type { Game } from "./game.ts";

const yellow = 0xf9b224,
  dark = 0x182331,
  rubber = 0x202631;
const truck = group(scene, 15, 0, 6),
  tread = group(truck),
  wear = group(truck);
box(truck, dark, 0, 0.49, 0.21, 1.52, 0.47, 2.24);
box(truck, yellow, 0, 0.94, 0.28, 1.84, 0.39, 2.26);
box(truck, yellow, 0, 1.24, 1.1, 1.86, 0.47, 0.81);
box(truck, dark, 0, 0.56, 1.48, 1.69, 0.31, 0.15);
box(truck, ink, 0, 1.27, 0.03, 0.76, 0.18, 0.73);
box(truck, ink, 0, 1.61, 0.4, 0.8, 0.74, 0.14).rotation.x = 0.12;
box(truck, steel, 0, 1.28, -0.57, 0.14, 0.56, 0.13).rotation.x = 0.34;
mesh(
  truck,
  new T.TorusGeometry(0.23, 0.024, 6, 26),
  dark,
  0,
  1.56,
  -0.43,
).rotation.x = 1.18;
box(truck, yellow, 0, 2.67, 0.03, 1.94, 0.16, 2.03);
box(truck, ink, 0, 2.54, 0.08, 1.8, 0.13, 1.94);
for (let i = -3; i <= 3; i++)
  box(truck, steel, i * 0.18, 2.76, 0.09, 0.04, 0.033, 1.57);
mesh(
  truck,
  new T.CylinderGeometry(0.086, 0.11, 0.17, 12),
  0xff8321,
  0.68,
  2.84,
  0.66,
  true,
);
for (const s of [-1, 1]) {
  for (const z of [-0.64, 0.73])
    box(truck, dark, 0.82 * s, 1.82, z, 0.1, 1.53, 0.11);
  box(truck, white, 0.76 * s, 2.49, -0.956, 0.23, 0.13, 0.058, true);
  box(truck, 0xff4931, 0.72 * s, 1.29, 1.511, 0.23, 0.15, 0.031, true);
  for (const x of [0.7, 0.54])
    box(truck, x > 0.6 ? dark : steel, x * s, 1.51, -1.1, 0.12, 2.95, 0.16);
  box(truck, ink, 0.54 * s, 0.55, -1.26, 0.2, 0.96, 0.14);
  box(truck, steel, 0.54 * s, 0.073, -1.96, 0.21, 0.105, 1.55);
  box(truck, white, 0.54 * s, 0.131, -2.61, 0.204, 0.009, 0.1, true);
  for (const z of [-0.54, 1.1]) {
    const tire = mesh(
      truck,
      new T.CylinderGeometry(0.397, 0.397, 0.31, 44),
      rubber,
      0.85 * s,
      0.43,
      z,
    );
    tire.rotation.z = Math.PI / 2;
    Object.assign(tire.material, { roughness: 0.97, metalness: 0 });
    for (const [rad, color, d] of [
      [0.32, 0x2d3541, 1.006],
      [0.246, steel, 1.017],
      [0.195, yellow, 1.023],
      [0.1, dark, 1.04],
    ]) {
      mesh(
        truck,
        new T.CylinderGeometry(rad, rad, 0.025, 32),
        color,
        d * s,
        0.43,
        z,
      ).rotation.z = Math.PI / 2;
    }
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16,
        c = Math.cos(a),
        q = Math.sin(a);
      for (const edge of [-1, 1]) {
        const lug = box(
          tread,
          0x515963,
          0.85 * s + edge * 0.083,
          0.409 * c + 0.43,
          z + 0.409 * q,
          0.16,
          0.042,
          0.052,
        );
        lug.rotation.set(a, edge * 0.24, 0);
      }
      if (j % 4 === 0)
        mesh(
          tread,
          new T.CylinderGeometry(0.026, 0.028, 0.032, 6),
          steel,
          s * 1.052,
          0.43 + c * 0.143,
          z + q * 0.143,
        ).rotation.z = Math.PI / 2;
    }
    for (let i = 0; i < 3; i++)
      mesh(
        wear,
        new T.TorusGeometry(0.248 + i * 0.023, 0.004, 5, 40),
        dark,
        s * 1.024,
        0.43,
        z,
      ).rotation.y = Math.PI / 2;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 15; j++) {
        const a = j * 0.42;
        const groove = box(
          tread,
          0x59616a,
          0.85 * s + side * 0.16,
          0.34 * Math.cos(a) + 0.43,
          z + 0.34 * Math.sin(a),
          0.02,
          0.092,
          0.032,
        );
        groove.rotation.x = a + 0.26;
      }
    }
    const contact = mesh(
      truck,
      new T.CircleGeometry(0.32, 24),
      0x202835,
      0.85 * s,
      0.002,
      z,
      true,
    );
    contact.rotation.x = -Math.PI / 2;
  }
  for (let i = 0; i < 9; i++)
    box(truck, ink, s * 0.936, 1.25, 0.82 + i * 0.067, 0.016, 0.19, 0.022);
  label(
    truck,
    "SB • 07",
    s * 0.928,
    0.96,
    0.02,
    0.59,
    0.18,
    "#232831",
  ).rotation.y = (s * Math.PI) / 2;
  for (let i = 0; i < 48; i++)
    box(
      wear,
      i % 3 ? steel : 0x8e4b26,
      s * 0.923,
      0.79 + (i % 4) * 0.093,
      0.22 + Math.sin(i * 77) * 1.07,
      0.007,
      0.008 + (i % 3) * 0.008,
      0.025 + (i % 7) * 0.014,
    ).rotation.x = Math.sin(i) * 0.21;
}
for (const y of [0.58, 1.19, 2.95])
  box(truck, ink, 0, y, -1.12, 1.56, 0.11, 0.18);
for (let i = -4; i <= 4; i++)
  box(truck, dark, i * 0.142, 0.9, -1.11, 0.047, 0.68, 0.052);
const glass = box(truck, 0x65adbc, 0, 1.83, -0.64, 1.55, 1.16, 0.018);
Object.assign(glass.material, {
  transparent: true,
  opacity: 0.29,
  depthWrite: false,
  roughness: 0.15,
  metalness: 0.15,
});
glass.castShadow = false;
for (let i = 0; i < 29; i++) {
  const point = new T.Vector3(11.5 + i * 0.087, 0.05, 3.15);
  mesh(
    wear,
    new T.CylinderGeometry(0.06, 0.06, 0.012, 12),
    i % 8 ? steel : yellow,
    point.x - 15,
    point.y,
    point.z - 6,
  ).rotation.z = Math.PI / 2;
}
batch(truck);
batch(tread);
batch(wear);
const seam = group(truck);
for (let j = 0; j < 26; j++) {
  box(seam, steel, j * 0.15 - 2, 0.004, 2.02, 0.139, 0.009, 0.067);
  if (j % 3 === 0)
    mesh(
      seam,
      new T.CylinderGeometry(0.02, 0.021, 0.016, 6),
      ink,
      j * 0.15 - 2,
      0.013,
      2.02,
    );
}
batch(seam);
const concrete = floor.material as T.MeshStandardMaterial;
const grain = document.createElement("canvas");
grain.width = grain.height = 512;
const ctx = grain.getContext("2d")!;
const im = ctx.createImageData(512, 512);
for (let i = 0; i < 512 * 512; i++) {
  const x = i % 512,
    y = i >> 9;
  const w =
    Math.sin(x * 0.043) + Math.sin(y * 0.049) + Math.sin((x + y) * 0.025);
  const n = (Math.sin(i * 457.67) * 1313) % 1;
  const v = Math.min(245, Math.max(48, (w > 1.48 ? 78 : 181) + n * 44));
  im.data.set([v, v, v, 255], 4 * i);
}
ctx.putImageData(im, 0, 0);
const rough = new T.CanvasTexture(grain);
rough.wrapS = rough.wrapT = T.RepeatWrapping;
rough.repeat.set(11, 14);
rough.colorSpace = T.NoColorSpace;
rough.anisotropy = 4;
concrete.roughness = 0.91;
concrete.metalness = 0.11;
const oldMap = concrete.map!;
concrete.color.setHex(0xf5f7ff);
// Keep the wet sheen in the linear lighting pass. No second display transform.
concrete.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
 #ifdef USE_ROUGHNESSMAP
 float wet=1.0-smoothstep(.14,.44,roughnessFactor);
 float rim=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.0);
 outgoingLight+=vec3(.18,.29,.42)*wet*(rim+.085);
 #endif
 #include <opaque_fragment>`,
  );
};
let previous = -1;
export function liftDetail(g: Game) {
  const distance = Math.hypot(
    cam.position.x - 15,
    cam.position.z - 6,
    cam.position.y - 1,
  );
  tread.visible = distance < (tread.visible ? 15 : 12);
  seam.visible = tread.visible;
  wear.visible = graphics.level > 0 && distance < (wear.visible ? 10 : 8);
  if (previous !== graphics.level) {
    previous = graphics.level;
    concrete.map = oldMap;
    concrete.roughnessMap = previous ? rough : null;
    concrete.bumpMap = previous === 2 ? rough : null;
    concrete.bumpScale = 0.013;
    concrete.needsUpdate = true;
  }
  truck.visible = !g.mission || (!!g.mission.atlas && g.stage === 3);
}
