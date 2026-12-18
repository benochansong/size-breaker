import * as T from "three";
import type { StageId } from "./cores.ts";
export const quality = ["low", "medium", "high"] as const;
export const graphics = { level: 1, reduced: false };
type Light = {
  sky: number;
  haze: number;
  density: number;
  sun: number[];
  radius: number;
  exposure: number;
  glow: number;
};
const lighting: Record<StageId, Light> = {
  gate_07: {
    sky: 0xffab69,
    haze: 0xffbc92,
    density: 0.011,
    sun: [-36, 25, -29],
    radius: 37,
    exposure: 1.13,
    glow: 0.88,
  },
  prism_lab: {
    sky: 0xb4f3fc,
    haze: 0xb7e7fa,
    density: 0.009,
    sun: [8, 40, 12],
    radius: 24,
    exposure: 1.25,
    glow: 0.68,
  },
  ironworks: {
    sky: 0xff8754,
    haze: 0xff9263,
    density: 0.014,
    sun: [30, 29, -22],
    radius: 34,
    exposure: 1.11,
    glow: 1.1,
  },
  skyline_link: {
    sky: 0xffb383,
    haze: 0x99accb,
    density: 0.016,
    sun: [-32, 34, 16],
    radius: 33,
    exposure: 1.18,
    glow: 0.78,
  },
  atlas_07: {
    sky: 0xff9754,
    haze: 0xffaf81,
    density: 0.01,
    sun: [22, 29, -37],
    radius: 39,
    exposure: 1.17,
    glow: 1,
  },
};
export const palette = (stage: StageId) => lighting[stage];
export function lightStage(
  stage: StageId,
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  sun: T.DirectionalLight,
  sky: T.ShaderMaterial,
  x: number,
  z: number,
) {
  const l = palette(stage),
    q = graphics.level;
  const fog = scene.fog as T.FogExp2;
  fog.color.setHex(l.haze);
  fog.density = l.density;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = l.exposure;
  sky.uniforms.horizon.value.setHex(l.sky);
  sky.uniforms.source.value.set(...l.sun).normalize();
  sun.position.fromArray(l.sun);
  sun.position.x += x;
  sun.position.z += z;
  sun.target.position.set(x, 0, z);
  sun.target.updateMatrixWorld();
  const c = sun.shadow.camera,
    r = l.radius;
  if (c.right !== r) {
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r });
    c.updateProjectionMatrix();
  }
  // Retain just one directional shadow map. No full-screen effect passes.
  const size = q === 2 ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.setScalar(size);
  }
  renderer.shadowMap.enabled = q > 0;
  sun.castShadow = q > 0;
  sun.shadow.normalBias = q === 2 ? 0.012 : 0.025;
}

// Batch static meshes with identical surface response. Each batch owns its geometry.
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export function batch(parent: T.Object3D) {
  const groups = new Map<string, T.Mesh[]>();
  for (const o of parent.children) {
    if (!(o instanceof T.Mesh) || o.material.map || o.material.transparent)
      continue;
    const key = [
      o.material.type,
      o.material.color.getHex(),
      o.material.roughness,
      o.material.metalness,
    ].join("/");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(o);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(
      list.map((o) => {
        o.updateMatrix();
        const clone = o.geometry.index
          ? o.geometry.toNonIndexed()
          : o.geometry.clone();
        return clone.applyMatrix4(o.matrix);
      }),
    );
    const o = new T.Mesh(geo, list[0].material);
    o.castShadow = o.receiveShadow = list[0].castShadow;
    parent.remove(...list);
    parent.add(o);
  }
}
