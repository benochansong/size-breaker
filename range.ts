import { bindings } from "./bindings.ts";
import { Vector3 as V, Box3, Ray } from "three";
import {
  armor,
  hoop,
  epsilon,
  large,
  crateAt,
  gap,
  overlaps,
  hoopGap,
  rim,
  crossed,
} from "./lane.ts";
import { impact } from "./chain.ts";
import { dt, Game, door, consoleBox, solids } from "./game.ts";
import { arenaCrate, Sentinel } from "./patrol.ts";
export const config = {
  min: 9,
  max: 22,
  charge: 0.85,
  gravity: 18,
  radius: 0.1,
  returnDelay: 5,
};
export const targets = [
  new V(-10, 1.55, 12.42),
  new V(-5, 1.55, 7.46),
  new V(-8, 1.55, 3),
];
const posts = targets.map((p) => [p.x, 0, p.z, 0.12, 0.92, 0.12]);
const obstacles = (g: Game) => [...g.blocks, ...posts];
const box = new Box3(),
  ray = new Ray(),
  point = new V();
type Contact = { p: V; n: V; id: number; object?: number[] | string };
export function sweep(
  a: V,
  b: V,
  r: number,
  blocks: number[][],
): Contact | null {
  const dir = ray.direction.subVectors(b, a);
  let best = dir.length() + 1e-8,
    id = -1;
  if (best <= 1e-8) return null;
  dir.normalize();
  ray.origin.copy(a);
  const n = new V();
  if (b.y <= r && dir.y < 0) {
    best = Math.max(0, (r - a.y) / dir.y);
    n.y = 1;
  }
  let object: number[] | string | undefined;
  for (const block of blocks) {
    const [x, y, z, w, h, d] = block;
    box.min.set(x - w / 2 - r, y - r, z - d / 2 - r);
    box.max.set(x + w / 2 + r, y + h + r, z + d / 2 + r);
    if (!ray.intersectBox(box, point) && !box.containsPoint(a)) continue;
    if (r === large) {
      // Advance by the exact separation to avoid treating rounded corners as solid.
      box.min.addScalar(r);
      box.max.addScalar(-r);
      let travel = 0;
      for (let j = 0; j < 64 && travel < best; j++) {
        ray.at(travel, point);
        const separation = box.distanceToPoint(point) - r;
        if (separation <= epsilon) {
          best = travel;
          object = block;
          box.clampPoint(point, n);
          n.subVectors(point, n).normalize();
          break;
        }
        travel += separation;
      }
      continue;
    }
    const t = a.distanceTo(point);
    if (t >= best) continue;
    best = t;
    object = block;
    n.set(0, 0, 0);
    for (const axis of ["x", "y", "z"] as const) {
      if (Math.abs(point[axis] - box.min[axis]) < 1e-6) {
        n[axis] = -1;
        break;
      }
      if (Math.abs(point[axis] - box.max[axis]) < 1e-6) {
        n[axis] = 1;
        break;
      }
    }
  }
  const edge = rim(a, dir, best, r);
  if (edge) {
    best = edge.t;
    n.copy(edge.normal);
    object = "hoop";
  }
  // Intersect a thin circular plate, including its rim.
  for (let i = 0; i < targets.length; i++) {
    const c = targets[i],
      x = a.x - c.x,
      y = a.y - c.y,
      z = a.z - c.z;
    const A = dir.x ** 2 + dir.y ** 2,
      B = x * dir.x + y * dir.y,
      C = x * x + y * y - (0.7 + r) ** 2;
    const disc = B * B - A * C;
    if (disc < 0 || (!A && C > 0)) continue;
    const near = A ? (-B - Math.sqrt(disc)) / A : -Infinity,
      far = A ? (-B + Math.sqrt(disc)) / A : Infinity;
    if (!dir.z && Math.abs(z) > 0.045 + r) continue;
    const low = dir.z
      ? (-z - Math.sign(dir.z) * (0.045 + r)) / dir.z
      : -Infinity;
    const high = dir.z
      ? (-z + Math.sign(dir.z) * (0.045 + r)) / dir.z
      : Infinity;
    const t = Math.max(near, low, 0);
    if (t > Math.min(high, far) || t >= best) continue;
    best = t;
    id = i;
    object = undefined;
    if (near > low) n.set(x + t * dir.x, y + t * dir.y, 0).normalize();
    else n.set(0, 0, -Math.sign(dir.z));
  }
  return n.lengthSq() ? { p: ray.at(best, new V()), n, id, object } : null;
}
import { X, plateZ, movingPlate, offsetAt, type Mission } from "./mission.ts";
const next = new V();
export function step(
  p: V,
  v: V,
  r: number,
  blocks: number[][],
  m?: Mission,
  time = 0,
) {
  next.copy(p).addScaledVector(v, dt);
  next.y -= (config.gravity * dt * dt) / 2;
  v.y -= config.gravity * dt;
  let hit: Contact | null;
  // Transform the segment into the moving plate frame, then compare impact fractions.
  if (m?.iron && !m.unlocked) {
    hit = sweep(
      p,
      next,
      r,
      blocks.filter((b) => !m.plate.includes(b)),
    );
    if (Math.abs(p.z - plateZ) < r + 0.4) {
      const dx = offsetAt(time + dt) - offsetAt(time),
        relative = next.clone();
      relative.x -= dx;
      const boxes = movingPlate(time),
        plate = sweep(p, relative, r, boxes);
      if (plate) {
        const f =
          plate.p.distanceTo(p) / Math.max(1e-9, relative.distanceTo(p));
        if (!hit || f * next.distanceTo(p) < hit.p.distanceTo(p)) {
          plate.p.lerpVectors(p, next, f);
          plate.object = m.plate[boxes.indexOf(plate.object as number[])];
          hit = plate;
        }
      }
    }
  } else hit = sweep(p, next, r, blocks);
  p.copy(hit ? hit.p : next);
  return hit;
}
type State = "ready" | "held" | "flight" | "rest";
class Stone {
  patrolAttempt = 0;
  collision: ReturnType<typeof impact> | null = null;
  attempt = 0;
  serial = 0;
  through = false;
  entered = false;
  id: number;
  home: V;
  p: V;
  v = new V();
  r = config.radius;
  state: State = "ready";
  age = 0;
  thrown: number | null = null;
  constructor(i: number) {
    this.id = i;
    this.home = new V(-7.2 + i * 0.6, 0.83, 15.7);
    this.p = this.home.clone();
  }
}
export const forward = (g: Game) =>
  new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw));
const body = (g: Game) => new V(g.x, g.y + 1.34, g.z);
export function hand(g: Game, angle: number) {
  return new V(0.382, -0.88 * Math.cos(angle), -0.88 * Math.sin(angle))
    .applyAxisAngle(new V(0, 1, 0), g.yaw)
    .add(body(g));
}
export class Range {
  stones = [0, 1, 2].map((i) => new Stone(i));
  scored = new Set<number>();
  aiming = false;
  zoom = 0;
  charge: number | null = null;
  release = 0;
  lastImpact: ReturnType<typeof impact> | null = null;
  first: Contact | null = null;
  configure(g: Game, fresh = false) {
    const old = this.interval;
    this.capacity = g.buffs.capacity;
    this.interval = g.buffs.interval;
    this.cells = fresh ? this.capacity : Math.min(this.capacity, this.cells);
    this.regen =
      this.cells === this.capacity ? 0 : (this.regen * this.interval) / old;
  }
  capacity = 2;
  interval = 3;
  cells = 2;
  regen = 0;
  sequence = 0;
  latest = -1;
  pulse = new V();
  pulseAge = 1;
  breakAge = 2;
  current(g: Game) {
    const s = this.stones[this.latest];
    if (
      s &&
      s.id === this.latest &&
      s.serial === this.sequence &&
      s.thrown !== null &&
      s.state === "flight" &&
      s.r === config.radius &&
      g.time - s.thrown < 1 - epsilon
    )
      return s;
  }
  clearSpace(g: Game, p: V) {
    const player = Math.hypot(
      Math.max(0, Math.hypot(g.x - p.x, g.z - p.z) - g.body.r),
      Math.max(0, g.y - p.y, p.y - g.y - g.body.h),
    );
    return (
      p.y >= large - epsilon &&
      player >= large - epsilon &&
      hoopGap(p) >= large - epsilon &&
      !obstacles(g).some((b) => gap(p, b) < large - epsilon) &&
      !targets.some(
        (c) =>
          Math.hypot(
            Math.max(0, Math.hypot(p.x - c.x, p.y - c.y) - 0.7),
            Math.max(0, Math.abs(p.z - c.z) - 0.045),
          ) <
          large - epsilon,
      )
    );
  }
  barrel?: Sentinel;
  arenaSelected = false;
  selected(g: Game, origin: V, look: V) {
    const boss = g.mission?.atlas;
    if (boss) boss.selected = false;
    this.arenaSelected = false;
    this.barrel = undefined;
    if (!this.aiming || this.held || g.form !== 1 || g.shift) return false;
    if (boss) {
      boss.selected = boss.select(g, origin, look);
      return false;
    }
    const hit = sweep(
      origin,
      origin.clone().addScaledVector(look, 18),
      0,
      obstacles(g),
    );
    let nearest = hit ? origin.distanceTo(hit.p) : 18;
    if (
      g.patrol.active &&
      g.patrol.circuit !== "weapons" &&
      g.patrol.time >= g.patrol.warmup
    )
      for (const b of g.patrol.living) {
        if (b.disabled || b.sensor.distanceTo(body(g)) > 18) continue;
        // Sample the forward barrel with overlapping selection spheres.
        for (const t of [0.55, 0.7, 0.85, 1]) {
          const v = b.sensor.lerp(b.muzzle, t).sub(origin),
            depth = v.dot(look);
          const lateral = v.lengthSq() - depth * depth;
          if (depth <= 0 || lateral > 0.36 ** 2) continue;
          const front = depth - Math.sqrt(0.36 ** 2 - lateral);
          if (front < nearest) {
            nearest = front;
            this.barrel = b;
          }
        }
      }
    if (this.barrel) return false;
    this.arenaSelected = hit?.object === g.patrol.crate;
    return this.arenaSelected || hit?.object === g.crate;
  }
  canResize(g: Game, level: number) {
    if (level < 0 || level > 2 || g.mission?.collected || g.mission?.iron)
      return false;
    const crate = this.arenaSelected ? g.patrol.crate : g.crate;
    const next = this.arenaSelected
        ? arenaCrate(level)
        : (g.mission?.crate(level) ?? crateAt(level)),
      [x, , z, w, h] = next;
    const horizontal = Math.hypot(
      Math.max(0, Math.abs(g.x - x) - w / 2),
      Math.max(0, Math.abs(g.z - z) - w / 2),
    );
    const onTop =
      Math.abs(g.y - crate[1] - crate[4]) < epsilon &&
      Math.max(Math.abs(g.x - x), Math.abs(g.z - z)) <= crate[3] / 2 + g.body.r;
    return (
      !onTop &&
      !(
        horizontal < g.body.r - epsilon &&
        g.y < h + next[1] - epsilon &&
        g.y + g.body.h > next[1]
      ) &&
      !obstacles(g).some((b) => b !== crate && overlaps(next, b)) &&
      !this.stones.some((s) => gap(s.p, next) < s.r - epsilon)
    );
  }
  glove(g: Game, key: string, selected: boolean) {
    if (
      g.mission?.collecting ||
      g.shift ||
      g.stage === 3 ||
      g.form !== 1 ||
      g.patrol.combo.dashLeft
    )
      return;
    if (g.mission?.atlas && key === bindings.shrink)
      return g.mission.atlas.q(g, this);
    const s = key === bindings.grow ? this.current(g) : undefined;
    if (key === bindings.shrink && this.barrel && !this.held && this.aiming) {
      if (!this.cells) return g.note("empty");
      if (g.patrol.disable(this.barrel, g)) {
        this.cells--;
        this.barrel = undefined;
        g.note("silenced");
      }
      return;
    }
    if (!s && (!selected || this.held)) return;
    if (!this.cells) return g.note("empty");
    if (s) {
      if (!this.clearSpace(g, s.p)) return g.note("tight");
      s.r = large;
      this.pulse.copy(s.p);
      this.pulseAge = 0;
      g.events.push("grow");
    } else {
      const level =
        (this.arenaSelected ? g.patrol.level : g.level) +
        (key === bindings.grow ? 1 : -1);
      if (!this.canResize(g, level)) return g.note("tight");
      if (this.arenaSelected) g.patrol.resize(level);
      else {
        g.level = level;
        g.crate = g.mission?.crate(level) ?? crateAt(level);
        if (g.patrol.roof) for (const b of g.patrol.bots) b.replan = 0;
      }
      g.events.push("shift", key === bindings.grow ? "upBox" : "downBox");
    }
    this.cells--;
    g.ttl = 0;
  }
  get held() {
    return this.stones.find((s) => s.state === "held");
  }
  get power() {
    return (this.charge ?? 0) / config.charge;
  }
  get airborne() {
    return this.stones
      .filter((s) => s.thrown !== null)
      .map((s) => ({
        id: s.id,
        serial: s.serial,
        time: s.thrown,
        radius: s.r,
      }));
  }
  cancel() {
    this.charge = null;
    this.aiming = false;
    this.zoom = 0;
  }
  candidate(g: Game, origin: V, look: V) {
    if (g.form !== 1 || this.held || g.shift || g.attack) return;
    let best: Stone | undefined,
      score = -1,
      dist = Infinity;
    const blocks = obstacles(g);
    for (const s of this.stones) {
      if (s.state !== "ready" && s.state !== "rest") continue;
      const d = s.p.distanceTo(new V(g.x, g.y + 0.86, g.z));
      const dot = s.p.clone().sub(origin).normalize().dot(look);
      if (
        d > 2 ||
        dot < 0.5 ||
        dot < score - 1e-7 ||
        (Math.abs(dot - score) < 1e-7 && d >= dist)
      )
        continue;
      if (sweep(origin, s.p, 0, blocks) || sweep(body(g), s.p, 0, blocks))
        continue;
      best = s;
      score = dot;
      dist = d;
    }
    return best;
  }
  use(g: Game, candidate?: Stone) {
    if (
      g.shift ||
      g.attack ||
      g.patrol.combo.dashLeft ||
      g.patrol.combo.slammed
    )
      return;
    if (!g.stage && g.near) {
      g.action(bindings.use);
      return;
    }
    if (this.held) {
      this.drop(g);
      return;
    }
    if (candidate) {
      candidate.state = "held";
      candidate.age = 0;
      g.events.push("pick");
      g.face = g.yaw;
    }
  }
  free(p: V, s: Stone, g: Game, avoid = true) {
    return (
      (!avoid || Math.hypot(p.x - g.x, p.z - g.z) > g.body.r + s.r) &&
      !this.stones.some((o) => o !== s && o.p.distanceTo(p) < s.r + o.r) &&
      !obstacles(g).some(
        ([x, y, z, w, h, d]) =>
          Math.abs(x - p.x) < w / 2 + s.r &&
          Math.abs(z - p.z) < d / 2 + s.r &&
          p.y > y - s.r &&
          p.y < y + h + s.r,
      )
    );
  }
  home(s: Stone, g: Game) {
    s.thrown = null;
    s.r = config.radius;
    s.through = s.entered = false;
    s.age = 0;
    s.v.setScalar(0);
    for (let i = 0; i < 32; i++) {
      const p = i
        ? s.home
            .clone()
            .add(
              new V(
                ((i % 5) - 2) * 0.32,
                -0.73,
                0.56 + Math.floor(i / 5) * 0.4,
              ),
            )
        : s.home.clone();
      if (this.free(p, s, g)) {
        s.p.copy(p);
        s.state = "ready";
        return;
      }
    }
    s.state = "rest";
  }
  drop(g: Game) {
    const s = this.held;
    if (!s) return;
    this.cancel();
    const p = new V(g.x, s.r, g.z).addScaledVector(forward(g), 0.68);
    if (
      g.y > 0.02 ||
      !this.free(p, s, g) ||
      sweep(body(g), p.clone().setY(0.11), s.r, obstacles(g))
    )
      this.home(s, g);
    else {
      s.p.copy(p);
      s.state = "rest";
      s.age = 0;
      s.v.setScalar(0);
    }
  }
  down(g: Game) {
    if (g.stage === 3) return;
    if (!this.held) g.action("hit");
    else this.charge ??= 0;
  }
  shot(g: Game, origin: V, look: V) {
    const blocks = obstacles(g),
      p = hand(g, 1.73);
    const far = origin.clone().addScaledVector(look, 75);
    const aim = sweep(origin, far, 0, blocks)?.p ?? far;
    const v = aim
      .sub(p)
      .normalize()
      .multiplyScalar(config.min + (config.max - config.min) * this.power);
    return { p, v, blocks };
  }
  up(g: Game, origin: V, look: V) {
    const s = this.held;
    if (!s || this.charge === null) return;
    const { p, v, blocks } = this.shot(g, origin, look);
    this.charge = null;
    if (sweep(body(g), p, s.r, blocks)) {
      g.note("blocked");
      return;
    }
    s.p.copy(p);
    s.v.copy(v);
    s.state = "flight";
    s.thrown = g.time;
    this.latest = s.id;
    s.serial = ++this.sequence;
    s.attempt = g.chain.attempt;
    s.patrolAttempt = g.patrol.attempt;
    s.collision = this.lastImpact = null;
    s.entered = s.through = false;
    s.age = 0;
    this.first = null;
    this.release = 0.26;
    g.events.push("swing");
  }
  tick(g: Game) {
    if (g.shift && this.held) this.drop(g);
    if (g.stage === 3) return;
    this.pulseAge += dt;
    this.breakAge += dt;
    if (this.cells < this.capacity) {
      this.regen += dt;
      if (this.regen >= this.interval - epsilon) {
        this.cells++;
        this.regen = 0;
      }
    }
    this.zoom += ((this.aiming ? 1 : 0) - this.zoom) * 0.14;
    this.release = Math.max(0, this.release - dt);
    if (this.charge !== null)
      this.charge = Math.min(config.charge, this.charge + dt);
    for (const s of this.stones) {
      if (s.state === "ready") continue;
      s.age += dt;
      if (s.state === "held") {
        g.face = g.yaw;
        continue;
      }
      if (s.state === "rest") {
        if (s.age >= config.returnDelay) this.home(s, g);
        continue;
      }
      const before = s.p.clone();
      const bigContact = s.r === large;
      const hit = step(s.p, s.v, s.r, obstacles(g), g.mission, g.time - dt);
      if (s.thrown !== null && s.r === config.radius && !s.through) {
        if (g.mission?.iron && !g.mission.unlocked) {
          if (before.z >= plateZ && s.p.z < plateZ) {
            const f = (before.z - plateZ) / (before.z - s.p.z),
              at = before.clone().lerp(s.p, f);
            s.entered =
              Math.abs(at.x - X - offsetAt(g.time - dt + dt * f)) <=
                0.9 - s.r && Math.abs(at.y - 2.8) <= 1 - s.r;
          }
          if (s.entered && s.p.z < plateZ - 0.09 - s.r && !hit) {
            s.through = true;
            g.events.push("through");
          }
        } else if (crossed(before, s.p, s.r)) s.entered = true;
        if (
          !g.mission &&
          s.entered &&
          s.p.z <= hoop.z - 0.13 - s.r &&
          Math.hypot(s.p.x - hoop.x, s.p.y - hoop.y) < 0.9 - s.r + epsilon
        ) {
          s.through = true;
          g.events.push("through");
        }
      }
      if (hit) {
        if (s.thrown !== null) {
          this.first = hit;
          const b = hit.object;
          const bot = g.patrol.living.find((o) => o.hull === b);
          const id = bot
            ? "sentinel" + bot.id
            : (g.patrol.district?.parts.find((part) => part.box === b)?.id ??
              g.chain.identify(b) ??
              (hit.id >= 0
                ? "target" + hit.id
                : b === door
                  ? "gate"
                  : b === armor
                    ? "armor"
                    : b === g.crate
                      ? "crate"
                      : b === consoleBox
                        ? "terminal"
                        : Array.isArray(b)
                          ? posts.includes(b)
                            ? "post" + posts.indexOf(b)
                            : solids.includes(b)
                              ? "solid" + solids.indexOf(b)
                              : "ringStand"
                          : "floor"));
          const surface = s.p.clone().addScaledVector(hit.n, -s.r);
          const incoming = s.v.clone();
          const interval =
            before.distanceTo(s.p) /
            Math.max(
              1e-8,
              Math.hypot(s.v.x, s.v.y + (config.gravity * dt) / 2, s.v.z),
            );
          incoming.y += config.gravity * Math.max(0, dt - interval);
          s.collision = this.lastImpact = impact(
            s.serial,
            s.attempt,
            id,
            s.p,
            hit.n,
            incoming,
            s.r,
            bigContact ? "rock" : "stone",
            g.chain.motion(id, surface),
          );
          const info = this.lastImpact;
          g.contact(
            id,
            info.point,
            id === "floor"
              ? "concrete"
              : id === "A" || id === "B"
                ? "wood"
                : id.startsWith("sentinel")
                  ? "armor"
                  : "steel",
            "throw:" + info.serial,
            info.speed,
            info.radius * 2,
            info.attempt,
          );
          g.chain.contact(this.lastImpact, g);
          g.patrol.rock(g, b, s.serial, this.lastImpact.large, s.patrolAttempt);
          s.thrown = null;
          const big = s.r === large;
          if (big) {
            s.r = config.radius;
            g.events.push("impact");
          }
          if (g.mission)
            g.mission.impact(g, b, big, s.through, this.lastImpact.speed);
          else if (hit.object === armor && !g.broken) {
            if (big && s.through) {
              g.broken = true;
              this.breakAge = 0;
              g.note("victory");
              g.events.push("armor");
            } else g.note(s.through ? "late" : "early");
          } else if (hit.object === "hoop") g.note(big ? "early" : "center");
          else if (s.through && !g.broken) g.note("miss");
          s.entered = s.through = false;
          if (hit.id >= 0) {
            g.events.push("ping");
            if (!this.scored.has(hit.id)) {
              this.scored.add(hit.id);
              if (this.scored.size === 3) g.events.push("complete");
            }
          }
        }
        s.p.addScaledVector(hit.n, 0.0001);
        s.v.reflect(hit.n).multiplyScalar(0.32);
        if (!bigContact && hit.n.y > 0.9 && s.v.y < 0.65) {
          s.state = "rest";
          s.age = 0;
          s.v.setScalar(0);
        }
      }
      if (
        s.p.x < -42 ||
        (g.mission?.atlas
          ? Math.hypot(s.p.x - X, s.p.z) > 36
          : g.mission
            ? Math.abs(s.p.x - X) > 17 || s.p.z < -47 || s.p.z > 19
            : g.patrol.district
              ? !g.patrol.contains(s.p)
              : s.p.x > 54 || Math.abs(s.p.z) > 28) ||
        s.p.y < 0 ||
        s.age > 9
      )
        this.home(s, g);
    }
    g.chain.flush(g);
  }
}
