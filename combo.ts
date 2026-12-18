import { bindings } from "./bindings.ts";
import { Vector3 as V } from "three";
import type { Game } from "./game.ts";
import { barrier, type Patrol, type Sentinel } from "./patrol.ts";

export const tuning = {
  dash: {
    distance: 5,
    duration: 0.22,
    cooldown: 2,
    damage: 25,
    pushTo: 4,
    pushTime: 0.125,
    jumpBuffer: 0.15,
  },
  slam: {
    fall: 12,
    cooldown: 4,
    recovery: 0.35,
    inner: 5,
    outer: 8,
    damage: 75,
    splash: 35,
    duration: 0.2,
    height: 0.45,
    rayHeight: 0.6,
  },
  stun: 0.9,
  link: 3,
  bonus: 100,
  points: {
    disable: 50,
    punch: 50,
    stone: 50,
    dash: 100,
    titan: 150,
    rock: 150,
    slam: 200,
    burst: 200,
  },
};
const eps = 1e-7;
type Kind = keyof typeof tuning.points;
export type Attack = {
  id: number;
  kind: Kind;
  hits: Set<number>;
  counted: boolean;
};
type Push = { bot: Sentinel; dir: V; left: number; speed: number };
type Wave = {
  origin: V;
  age: number;
  attack: Attack;
  previous: Map<number, number>;
};
export function floorAt(g: Game, x = g.x, z = g.z) {
  let ground = 0;
  for (const [cx, y, cz, w, h, d] of g.blocks) {
    if (
      y + h <= g.y + eps &&
      Math.hypot(
        Math.max(0, Math.abs(cx - x) - w / 2),
        Math.max(0, Math.abs(cz - z) - d / 2),
      ) < g.body.r
    )
      ground = Math.max(ground, y + h);
  }
  return ground;
}
// Sweep a cylinder's footprint against the straight edges and rounded corners of an expanded box.
function approach(x: number, z: number, v: V, r: number, b: number[]) {
  const [cx, , cz, w, , d] = b;
  const dx = x - cx,
    dz = z - cz;
  let t = Infinity;
  for (const sign of [-1, 1]) {
    if (v.x * sign < 0) {
      const s = (sign * (w / 2 + r) - dx) / v.x;
      if (s >= -eps && Math.abs(dz + s * v.z) <= d / 2) t = Math.min(t, s);
    }
    if (v.z * sign < 0) {
      const s = (sign * (d / 2 + r) - dz) / v.z;
      if (s >= -eps && Math.abs(dx + s * v.x) <= w / 2) t = Math.min(t, s);
    }
    for (const side of [-1, 1]) {
      const a = dx - (sign * w) / 2,
        c = dz - (side * d) / 2,
        proj = a * v.x + c * v.z;
      const disc = proj * proj - a * a - c * c + r * r;
      if (disc < 0) continue;
      const s = -proj - Math.sqrt(disc);
      if (s >= -eps) t = Math.min(t, s);
    }
  }
  return Math.max(0, t);
}
function boundary(
  [l, right, n, s]: number[],
  x: number,
  z: number,
  dir: V,
  r: number,
) {
  return Math.max(
    0,
    Math.min(
      dir.x ? (dir.x > 0 ? right - r - x : l + r - x) / dir.x : Infinity,
      dir.z ? (dir.z > 0 ? s - r - z : n + r - z) / dir.z : Infinity,
    ),
  );
}

export class Combo {
  score = 0;
  count = 0;
  best = 0;
  until = 0;
  sequence = 0;
  pending: Kind[] = [];
  bonuses = 0;
  lesson = 0;
  dashLeft = 0;
  dashReady = 0;
  dir = new V();
  push?: Push;
  jumpUntil = -1;
  slammed = false;
  slamReady = 0;
  recover = 0;
  wave?: Wave;
  impactTime = -10;
  queued = false;
  waiting = false;
  airShift = false;
  usedHold = false;
  trail: V[] = [];
  action(kind: Kind): Attack {
    return { id: ++this.sequence, kind, hits: new Set(), counted: false };
  }
  credit(a: Attack) {
    if (!a.counted) {
      this.pending.push(a.kind);
      a.counted = true;
    }
  }
  // Apply incoming damage first regardless of whether melee, stone or projectile was simulated first.
  get multiplier() {
    return Math.min(2.5, 0.5 + 0.5 * this.count);
  }
  settle(t: number, wounded = false) {
    if (wounded || t + eps >= this.until) this.count = 0;
    for (const kind of this.pending) {
      this.count++;
      this.best = Math.max(this.best, this.count);
      this.score += tuning.points[kind] * this.multiplier;
      this.until = t + tuning.link;
      if (kind === "disable") this.lesson = Math.max(1, this.lesson);
      if (kind === "dash") this.lesson = 2;
      if (kind === "slam") this.lesson = 5;
    }
    this.score += this.bonuses * tuning.bonus;
    this.pending.length = 0;
    this.bonuses = 0;
  }
  cancelInput() {
    this.jumpUntil = -1;
    this.queued = this.waiting = false;
  }
  cleanup() {
    this.cancelInput();
    this.dashLeft = 0;
    this.slammed = this.airShift = false;
    this.push = this.wave = undefined;
    this.pending.length = this.trail.length = 0;
    this.bonuses = 0;
    this.impactTime = -10;
  }
  enabled(g: Game) {
    return g.patrol.active && g.patrol.contains(g) && !g.patrol.outside;
  }
  dash(g: Game, right: number, forward: number, occupied = false) {
    const p = g.patrol;
    if (
      !this.enabled(g) ||
      occupied ||
      g.form !== 1 ||
      g.shift ||
      g.attack ||
      g.freeze ||
      g.vy ||
      g.y > floorAt(g) + eps ||
      p.time + eps < this.dashReady ||
      this.dashLeft ||
      p.time < this.recover
    )
      return false;
    const angle = g.yaw + Math.atan2(-right, forward || 0);
    this.dir.set(-Math.sin(angle), 0, -Math.cos(angle));
    g.face = angle;
    this.dashLeft = tuning.dash.distance;
    this.dashReady = p.time + tuning.dash.cooldown;
    this.jumpUntil = -1;
    this.trail = [];
    g.events.push("rush");
    return true;
  }
  stagger(b: Sentinel, p: Patrol) {
    b.fireAt = 0;
    b.meter = 0;
    b.nodes = [];
    b.replan = 0;
    b.state = "PATROL";
    b.stagger = p.time + tuning.stun;
  }
  advanceDash(g: Game, dt: number) {
    const p = g.patrol,
      d = tuning.dash,
      r = g.body.r;
    const move = Math.min(this.dashLeft, (d.distance * dt) / d.duration);
    let stop = boundary(p.area, g.x, g.z, this.dir, r),
      block: number[] | undefined;
    for (const b of g.blocks) {
      if (b[1] + b[4] <= g.y || b[1] >= g.y + g.body.h) continue;
      const hit = approach(g.x, g.z, this.dir, r, b);
      if (hit < stop) {
        stop = hit;
        block = b;
      }
    }
    const v = Math.min(move, Math.max(0, stop - 0.00001));
    const x = g.x + this.dir.x * v,
      z = g.z + this.dir.z * v;
    if (
      (p.atlas && Math.hypot(x - 400, z) > 36 - r) ||
      floorAt(g, x, z) < g.y - eps
    ) {
      this.dashLeft = 0;
      return;
    }
    this.trail.unshift(new V(g.x, g.y, g.z));
    this.trail.length = Math.min(8, this.trail.length);
    g.x = x;
    g.z = z;
    this.dashLeft = Math.max(0, this.dashLeft - move);
    if (stop > move + eps) {
      if (this.dashLeft < eps) this.dashLeft = 0;
      return;
    }
    this.dashLeft = 0;
    const b = p.living.find((o) => o.hull === block);
    if (!b || p.time < 2) return;
    p.hurt(b, d.damage, g, this.action("dash"));
    g.events.push("shoulder");
    if (b.hp) {
      this.stagger(b, p);
      const diff = b.pos.clone().sub(new V(g.x, 0, g.z)),
        left = Math.max(0, d.pushTo - diff.length());
      this.push = {
        bot: b,
        dir: diff.normalize(),
        left,
        speed: left / d.pushTime,
      };
    }
    if (this.jumpUntil + eps >= p.time) g.action(bindings.jump);
    this.jumpUntil = -1;
  }
  advancePush(g: Game, dt: number) {
    const push = this.push;
    if (!push) return;
    const b = push.bot;
    if (!b.hp) {
      this.push = undefined;
      return;
    }
    const delta = Math.min(push.left, push.speed * dt);
    // The sentinel uses its full square hull, not the player's circular footprint.
    let limit = boundary(g.patrol.area, b.pos.x, b.pos.z, push.dir, 0.78);
    for (const box of [
      ...g.patrol.cover,
      ...g.patrol.living.map((o) => o.hull),
    ]) {
      if (box === b.hull) continue;
      const expanded = [box[0], 0, box[2], box[3] + 1.56, 2.4, box[5] + 1.56];
      limit = Math.min(
        limit,
        approach(b.pos.x, b.pos.z, push.dir, 0, expanded),
      );
    }
    const travel = Math.min(delta, Math.max(0, limit - 0.00001));
    b.pos.addScaledVector(push.dir, travel);
    b.hull[0] = b.pos.x;
    b.hull[2] = b.pos.z;
    push.left -= travel;
    if (push.left < eps || travel < delta) this.push = undefined;
  }

  airborne(g: Game) {
    return g.vy > 0 || g.y > floorAt(g) + eps;
  }
  beginSlam(g: Game) {
    const t = g.patrol.time;
    this.queued = false;
    if (
      !this.enabled(g) ||
      g.form !== 2 ||
      g.attack ||
      g.shift ||
      this.slammed ||
      !this.airborne(g) ||
      t + eps < this.slamReady ||
      t + eps < this.recover
    )
      return false;
    this.slammed = true;
    this.slamReady = t + g.buffs.cooldown;
    g.vy = Math.min(-tuning.slam.fall, g.vy);
    return true;
  }
  land(g: Game) {
    this.usedHold = false;
    this.waiting = false;
    this.queued = false;
    if (!this.slammed) return;
    this.slammed = false;
    if (!this.enabled(g)) return;
    this.recover = g.patrol.time + g.buffs.recovery;
    this.impactTime = g.patrol.time;
    this.wave = {
      origin: new V(g.x, g.y, g.z),
      age: 0,
      attack: this.action("slam"),
      previous: new Map(),
    };
    g.events.push("slam");
    this.advanceWave(g, 0);
  }
  advanceWave(g: Game, dt: number) {
    const w = this.wave;
    if (!w) return;
    const p = g.patrol,
      c = tuning.slam;
    const previousRadius = (c.outer * w.age) / c.duration;
    w.age += dt;
    const radius = c.outer * Math.min(1, w.age / c.duration);
    for (const b of p.living) {
      if (w.attack.hits.has(b.id)) continue;
      const d = Math.hypot(b.pos.x - w.origin.x, b.pos.z - w.origin.z);
      const prev = w.previous.get(b.id) ?? d;
      w.previous.set(b.id, d);
      const direct = w.age === 0 && d <= c.inner + eps;
      // Compare signed distances to the previous and current wavefront.
      const crossing = prev >= previousRadius - eps && d <= radius + eps;
      if (!direct && (!crossing || d <= c.inner || d > c.outer + eps)) continue;
      if (Math.abs(b.pos.y - w.origin.y) > c.height) continue;
      const lift = new V(0, c.rayHeight, 0);
      if (
        barrier(w.origin.clone().add(lift), b.pos.clone().add(lift), p.cover) <
        Infinity
      )
        continue;
      p.hurt(b, direct ? c.damage : c.splash, g, w.attack);
      if (!direct && b.hp && w.attack.hits.has(b.id)) this.stagger(b, p);
    }
    if (p.time >= p.warmup)
      p.district?.wave(g, w.origin, w.attack, radius, previousRadius);
    if (w.age + eps >= c.duration) this.wave = undefined;
  }
}
