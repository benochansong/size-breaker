import { Vector3 as V } from "three";
export const sizes = [0.4, 1.2, 3],
  epsilon = 1e-7,
  large = 1.2;
export const hoop = new V(-11.6, 2.8, 15);
export const armor = [hoop.x, 0, 4, 3.7, 5, 0.25];
export const stand = [hoop.x, 0, hoop.z, 0.16, 1.62, 0.16];
export const crateAt = (level: number) => [
  hoop.x,
  0,
  18,
  sizes[level],
  sizes[level],
  sizes[level],
];
export function gap(p: V, [x, b, z, w, h, d]: number[]) {
  return Math.hypot(
    Math.max(0, Math.abs(p.x - x) - w / 2),
    Math.max(0, b - p.y, p.y - b - h),
    Math.max(0, Math.abs(p.z - z) - d / 2),
  );
}
export function overlaps(
  [x, y, z, w, h, d]: number[],
  [X, Y, Z, W, H, D]: number[],
) {
  return (
    Math.abs(x - X) < (w + W) / 2 - epsilon &&
    Math.abs(z - Z) < (d + D) / 2 - epsilon &&
    y + h > Y + epsilon &&
    y < Y + H - epsilon
  );
}
// Signed distance to the tube of the torus.
export function hoopGap(p: V) {
  return (
    Math.hypot(Math.hypot(p.x - hoop.x, p.y - hoop.y) - 1.03, p.z - hoop.z) -
    0.13
  );
}
export function rim(a: V, dir: V, max: number, r: number) {
  if (
    Math.abs(a.z - hoop.z) > max + r + 0.14 ||
    Math.abs(a.x - hoop.x) > max + r + 1.17
  )
    return;
  const p = new V();
  let t = 0;
  for (let i = 0; i < 96 && t < max; i++) {
    p.copy(a).addScaledVector(dir, t);
    const distance = hoopGap(p) - r;
    if (distance <= epsilon) {
      const angle = Math.atan2(p.y - hoop.y, p.x - hoop.x);
      return {
        t,
        normal: p
          .sub(hoop)
          .sub(new V(Math.cos(angle) * 1.03, Math.sin(angle) * 1.03, 0))
          .normalize(),
      };
    }
    t += distance;
  }
}
export function crossed(a: V, b: V, r: number) {
  if (a.z <= hoop.z + r || b.z > hoop.z + r) return false;
  const center = a.clone().lerp(b, (a.z - hoop.z - r) / (a.z - b.z));
  return Math.hypot(center.x - hoop.x, center.y - hoop.y) + r <= 0.9 + epsilon;
}
