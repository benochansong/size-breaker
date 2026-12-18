import { District, atPort, routes, sector } from "./district.ts";
import { Vector3 as V, Box3, Ray } from "three";
import type { Game } from "./game.ts";
import { Combo, type Attack } from "./combo.ts";
import { sizes } from "./lane.ts";
export const controls = [24, 0, 10.5, 0.8, 1.55, 0.72];
export const containers = [
  [31, 0, 5, 6, 3.6, 3],
  [46, 0, 23, 7, 3.6, 3],
  [49, 0, 7, 3, 3.6, 6],
  [30, 0, 24, 5, 3.6, 3],
];
export const pipe = [
  [28, 0.18, 17, 3, 2.32, 3],
  [28, 0, 15.57, 3, 0.18, 0.14],
  [28, 0, 18.43, 3, 0.18, 0.14],
];
export const obstacles = [controls, ...containers, ...pipe];
export const arenaCrate = (i: number) => [
  34,
  0,
  18,
  sizes[i],
  sizes[i],
  sizes[i],
];
export const ranges = [3, 17, 28],
  delays = [0.8, 0.45, 0.15],
  halfFov = (55 * Math.PI) / 180;
export const inside = (v: { x: number; z: number }) =>
  v.x >= 22 && v.x <= 54 && v.z >= 1 && v.z <= 28;
const bounds = new Box3(),
  ray = new Ray(),
  out = new V();
const eps = 1e-7;
export function barrier(a: V, b: V, blocks: number[][], margin = 0) {
  const d = ray.direction.subVectors(b, a).length();
  ray.direction.normalize();
  ray.origin.copy(a);
  let nearest = Infinity;
  for (const [x, y, z, w, h, l] of blocks) {
    bounds.min.set(x - w / 2 - margin, y - margin, z - l / 2 - margin);
    bounds.max.set(x + w / 2 + margin, y + h + margin, z + l / 2 + margin);
    if (bounds.containsPoint(a)) return 0;
    if (ray.intersectBox(bounds, out)) {
      const t = out.distanceTo(a);
      if (t <= d + eps) nearest = Math.min(nearest, t);
    }
  }
  return nearest;
}
const flat = (x: number, z: number) => new V(x, 0, z);
const along = (yaw: number) => flat(Math.sin(yaw), Math.cos(yaw));
const heading = (p: V) => Math.atan2(p.x, p.z);
const turn = (yaw: number, target: number, max: number) =>
  yaw +
  Math.max(
    -max,
    Math.min(max, Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw))),
  );
const paths = [
  [
    [36, 10],
    [39, 5],
    [46, 12],
    [38, 14],
  ],
  [
    [38, 17],
    [40, 23],
    [51, 18],
    [42, 13],
  ],
];
type State = "PATROL" | "ALERT" | "TRACK" | "SEARCH" | "DESTROYED";
export class Sentinel {
  id: number;
  path: V[];
  pos: V;
  waypoint = 1;
  state: State = "PATROL";
  hp = 100;
  yaw = -Math.PI / 2;
  pitch = 0;
  drive = 0;
  danger = 0;
  facing = -Math.PI / 2;
  safe = new V();
  seen = new V();
  seenTime = -1;
  seenForm = -1;
  searchUntil = 0;
  meter = 0;
  alertForm = -1;
  aim = new V();
  fireAt = 0;
  cooldown = 0;
  stagger = 0;
  disabled = 0;
  retreatEnd = 0;
  retreated = false;
  nodes: V[] = [];
  replan = 0;
  stuck = 0;
  announced = false;
  hull: number[];
  hitSerial = -1;
  constructor(i: number) {
    this.id = i;
    this.path = paths[i].map(([x, z]) => flat(x, z));
    this.pos = this.path[0].clone();
    this.hull = [this.pos.x, 0, this.pos.z, 1.56, 2.4, 1.56];
  }
  get sensor() {
    return this.pos.clone().setY(1.96);
  }
  get muzzle() {
    const f = along(this.yaw)
      .multiplyScalar(Math.cos(this.pitch))
      .setY(Math.sin(this.pitch));
    return this.sensor.addScaledVector(f, 0.56 + (this.disabled ? 0.22 : 1.1));
  }
  search(now: number) {
    this.state = "SEARCH";
    this.searchUntil = now + 4;
    this.meter = 0;
    this.fireAt = 0;
    this.nodes = [];
    this.replan = 0;
  }
}
type Shot = { p: V; v: V };
export function playerContact(a: V, b: V, g: Game) {
  const { r, h } = g.body;
  const v = b.clone().sub(a),
    len = v.length();
  v.normalize();
  const x = a.x - g.x,
    z = a.z - g.z,
    A = v.x * v.x + v.z * v.z,
    B = x * v.x + z * v.z,
    C = x * x + z * z - (r + 0.055) ** 2,
    D = B * B - A * C;
  if (D < 0 || (!A && C > 0)) return Infinity;
  let lo = A ? Math.max(0, (-B - Math.sqrt(D)) / A) : 0,
    hi = A ? Math.min(len, (-B + Math.sqrt(D)) / A) : len;
  if (v.y) {
    const t = (g.y - 0.055 - a.y) / v.y,
      u = (g.y + h + 0.055 - a.y) / v.y;
    lo = Math.max(lo, Math.min(t, u));
    hi = Math.min(hi, Math.max(t, u));
  } else if (a.y < g.y - 0.055 || a.y > g.y + h + 0.055) return Infinity;
  return lo <= hi ? lo : Infinity;
}
import { sheltered } from "./grid.ts";
import { Burst } from "./burst.ts";
export class Patrol {
  burst = new Burst();
  roof?: Game;
  atlas?: Game;
  rooftop(g: Game) {
    this.start(g);
    this.roof = g;
    this.bots.forEach((b, i) => {
      b.path = [
        [i ? 405 : 395, -32],
        [i ? 409 : 391, -40],
        [400, -36],
      ].map(([x, z]) => flat(x, z));
      b.pos.copy(b.path[0]);
      b.safe.copy(b.pos);
      b.hull[0] = b.pos.x;
      b.hull[2] = b.pos.z;
      b.yaw = b.facing = 0;
    });
  }
  get grid() {
    return this.district?.grid;
  }
  get circuit() {
    return this.district?.grid.active(this.time);
  }
  district?: District;
  cleared = false;
  get area() {
    if (this.atlas) return [364, 436, -36, 36];
    if (this.roof) return [382, 418, -50, -20];
    return this.district ? sector : [22, 54, 1, 28];
  }
  get warmup() {
    return this.district ? 3 : 2;
  }
  contains(v: { x: number; z: number }) {
    if (this.atlas) return Math.hypot(v.x - 400, v.z) <= 36;
    if (this.roof) return v.x >= 382 && v.x <= 418 && v.z >= -50 && v.z <= -20;
    return this.district ? atPort(v) : inside(v);
  }
  enter(g: Game) {
    if (
      g.stage !== 2 ||
      this.active ||
      (!this.district && (g.form !== 1 || g.shift))
    )
      return;
    this.start(g, true, false);
    this.district = new District();
    this.place(g, 57, -6, 0);
    this.bots.forEach((b, i) => {
      b.path = routes[i].map(([x, z]) => flat(x, z));
      b.pos.copy(b.path[0]);
      b.hull[0] = b.pos.x;
      b.hull[2] = b.pos.z;
      b.yaw = b.facing = 0;
    });
  }
  mode: "idle" | "active" | "win" | "loss" | "left" = "idle";
  bots: Sentinel[] = [];
  shots: Shot[] = [];
  time = 0;
  hp = 100;
  immune = 0;
  outside = 0;
  combo = new Combo();
  practice = false;
  records = [0, 0];
  won = false;
  attempt = 0;
  nextHeavy = 0;
  level = 1;
  crate = arenaCrate(1);
  shake = 0;
  get active() {
    return this.mode === "active";
  }
  get complete() {
    return this.mode === "win" || this.mode === "loss" || this.mode === "left";
  }
  get kills() {
    return this.bots.filter((b) => b.hp === 0).length;
  }
  get living() {
    return this.bots.filter((b) => b.hp > 0);
  }
  get blocks() {
    return [
      ...(this.district ? this.cover : [this.crate]),
      ...this.living.map((b) => b.hull),
    ];
  }
  get cover() {
    if (this.atlas) return this.atlas.blocks;
    if (this.roof) return [...this.roof.mission!.fixed, this.roof.crate];
    return this.district?.cover ?? [...obstacles, this.crate];
  }
  near(g: Game, look: V) {
    const to = new V(24 - g.x, 1.28 - g.y - 1.38, 10.5 - g.z);
    return (
      !this.active &&
      !g.shift &&
      !g.attack &&
      inside(g) &&
      to.length() < 2.05 &&
      to.normalize().dot(look) > 0.78
    );
  }
  start(g: Game, retry = false, practice = retry && this.practice) {
    if (this.active || (!retry && (g.form !== 1 || g.shift))) return;
    if (retry || practice) this.place(g, practice ? 37 : 25, 12, -Math.PI / 2);
    for (const f of g.chain.debris) if (f.kind === "sentinel") f.life = 0;
    const won = this.won,
      attempt = this.attempt + 1;
    Object.assign(this, new Patrol(), {
      mode: "active",
      practice,
      records: this.records,
      cleared: this.cleared,
      district: undefined,
      won,
      attempt,
      bots: [new Sentinel(0), new Sentinel(1)],
    });
    this.burst.unlocked = !practice && g.cores.unlocked;
    if (practice) {
      this.time = 2;
      this.bots.forEach((b, i) => {
        b.pos.set(i ? 40.86 : 42, 0, i ? 18.5 : 12);
        b.hull[0] = b.pos.x;
        b.hull[2] = b.pos.z;
        b.facing = b.yaw = i ? Math.PI : -Math.PI / 2;
      });
    }
    g.events.push("boot");
    g.ttl = 0;
  }
  place(g: Game, x: number, z: number, yaw: number) {
    Object.assign(g, {
      x,
      z,
      y: 0,
      vy: 0,
      form: 1,
      target: 1,
      shift: 0,
      attack: 0,
      freeze: 0,
      yaw,
      face: yaw,
      pitch: 0.06,
      moving: false,
      ttl: 0,
    });
  }
  leave(g: Game) {
    for (const f of g.chain.debris) if (f.kind === "sentinel") f.life = 0;
    if (this.district) {
      this.place(g, 5, 18, -Math.PI);
      this.district = undefined;
    } else this.place(g, 20, 12, Math.PI / 2);
    this.mode = "idle";
    this.bots = [];
    this.shots = [];
  }
  resize(i: number) {
    this.level = i;
    this.crate = arenaCrate(i);
    for (const b of this.bots) {
      b.nodes = [];
      b.replan = 0;
    }
  }
  disable(b: Sentinel, g: Game) {
    if (
      !this.active ||
      !this.bots.includes(b) ||
      !b.hp ||
      this.circuit === "weapons" ||
      b.disabled ||
      this.time < this.warmup ||
      this.outside
    )
      return false;
    b.fireAt = 0;
    b.disabled = this.time + 5;
    this.combo.credit(this.combo.action("disable"));
    g.events.push("cut");
    return true;
  }
  hurt(b: Sentinel, damage: number, g: Game, attack?: Attack) {
    if (
      !this.active ||
      this.time < this.warmup ||
      !this.contains(g) ||
      !b.hp ||
      damage <= 0 ||
      attack?.hits.has(b.id)
    )
      return;
    if (attack) {
      attack.hits.add(b.id);
      this.combo.credit(attack);
    }
    if (attack && !["stone", "rock"].includes(attack.kind))
      g.contact(
        "bot" + b.id,
        b.sensor,
        "armor",
        attack.kind + ":" + attack.id,
        attack.kind === "dash"
          ? 5 / 0.22
          : attack.kind === "slam"
            ? 12
            : undefined,
      );
    b.hp = Math.max(0, b.hp - damage);
    if (b.hp) {
      g.events.push("metal");
      return;
    }
    if (attack) this.combo.bonuses++;
    b.stagger = 0;
    b.state = "DESTROYED";
    b.disabled = b.fireAt = b.cooldown = 0;
    b.nodes = [];
    g.chain.burst(b.sensor, "sentinel", 12);
    g.events.push("wreck");
    this.shake = 0.1;
  }
  rock(
    g: Game,
    block: unknown,
    serial: number,
    large: boolean,
    attempt: number,
  ) {
    if (attempt !== this.attempt || !this.active || this.time < this.warmup)
      return;
    this.district?.damage(g, block, large ? 100 : 1, "rock:" + serial);
    const b = this.living.find((b) => b.hull === block);
    if (!b || b.hitSerial === serial) return;
    b.hitSerial = serial;
    this.hurt(
      b,
      large ? 100 : 15,
      g,
      this.combo.action(large ? "rock" : "stone"),
    );
  }
  punch(g: Game, reach: number) {
    if (!this.active || !g.form || !this.contains(g) || this.time < this.warmup)
      return;
    const attack = this.combo.action(g.form === 2 ? "titan" : "punch");
    if (this.district) return this.district.punch(g, reach, attack);
    for (const b of this.living) {
      const diff = b.pos.clone().sub(flat(g.x, g.z)),
        d = diff.length();
      if (d > reach + 0.78 || diff.dot(along(g.yaw)) > -0.65 * d || g.y > 2.4)
        continue;
      if (
        barrier(new V(g.x, 1.4 + g.y, g.z), b.sensor, this.cover) === Infinity
      )
        this.hurt(b, g.form === 2 ? 100 : 20, g, attack);
    }
  }
  private free(
    p: V,
    b: Sentinel,
    g: Game,
    planning = false,
    cover = this.district ? this.cover.filter((o) => o[1] < 2.4) : this.cover,
  ) {
    const r = 0.82;
    const [l, right, n, s] = this.area;
    if (p.x < l + r || p.x > right - r || p.z < n + r || p.z > s - r)
      return false;
    const playerR = g.shift
      ? Math.max(g.body.r, [0.022, 0.36, 2.1][g.target])
      : g.body.r;
    if (
      !planning &&
      Math.max(Math.abs(p.x - g.x), Math.abs(p.z - g.z)) < playerR + r
    )
      return false;
    if (
      this.bots.some(
        (o) =>
          o !== b &&
          o.hp &&
          Math.max(Math.abs(p.x - o.pos.x), Math.abs(p.z - o.pos.z)) < 2 * r,
      )
    )
      return false;
    return !cover.some(
      ([x, , z, w, , d]) =>
        Math.abs(p.x - x) < w / 2 + r && Math.abs(p.z - z) < d / 2 + r,
    );
  }
  // Breadth-first search on a metre grid; prefer the closest reachable cell.
  route(b: Sentinel, target: V, g: Game) {
    const cover = this.district?.nav ?? this.cover;
    const start = flat(Math.round(b.pos.x), Math.round(b.pos.z)),
      q = [start],
      parent = [-1],
      visited = new Set([start.x * 64 + start.z]);
    let best = 0;
    for (let i = 0; i < q.length; i++) {
      const p = q[i];
      if (p.distanceToSquared(target) < q[best].distanceToSquared(target))
        best = i;
      if (q[best].distanceToSquared(target) < 0.45) break;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = flat(p.x + dx, p.z + dz),
          key = n.x * 64 + n.z;
        if (visited.has(key) || !this.free(n, b, g, b.state !== "TRACK", cover))
          continue;
        visited.add(key);
        q.push(n);
        parent.push(i);
      }
    }
    b.nodes = [];
    while (best > 0) {
      b.nodes.unshift(q[best]);
      best = parent[best];
    }
    b.replan = this.time + 1;
  }
  private move(
    b: Sentinel,
    target: V,
    speed: number,
    dt: number,
    g: Game,
    dodge = false,
  ) {
    if (this.circuit === "drive") return;
    if (b.pos.distanceTo(target) < 0.25) return;
    if (!dodge && this.time >= b.replan) this.route(b, target, g);
    while (b.nodes.length && b.nodes[0].distanceTo(b.pos) < 0.12)
      b.nodes.shift();
    const dir = ((!dodge && b.nodes[0]) || target)
      .clone()
      .sub(b.pos)
      .normalize();
    const dirs = [dir];
    if (dodge) for (const s of [1, -1]) dirs.push(flat(dir.z * s, -dir.x * s));
    for (const f of dirs) {
      const p = b.pos.clone().addScaledVector(f, speed * dt);
      if (!this.free(p, b, g)) continue;
      b.pos.copy(p);
      b.facing = heading(f);
      b.drive += speed * dt;
      b.stuck = 0;
      b.hull[0] = p.x;
      b.hull[2] = p.z;
      return;
    }
    b.stuck += dt;
    if (b.stuck >= 1) {
      b.replan = 0;
      b.nodes = [];
      b.stuck = 0;
    }
  }
  canSee(b: Sentinel, target: V, form: number) {
    if (this.district && form === 0 && sheltered(target.x, target.y, target.z))
      return false;
    const d = target.clone().sub(b.sensor);
    d.y = 0;
    return (
      d.length() <= ranges[form] &&
      d.dot(along(b.yaw)) >= Math.cos(halfFov) * d.length() &&
      barrier(b.sensor, target, this.cover) === Infinity
    );
  }
  private think(b: Sentinel, g: Game, dt: number) {
    const now = this.time,
      form = g.shift && g.target < g.form ? g.target : g.form;

    const target = new V(g.x, g.y + g.body.h * 0.58, g.z);
    if (!this.canSee(b, target, form)) {
      if (b.state === "TRACK") {
        b.search(now);
        g.events.push("scan");
      }
      if (b.state === "ALERT") {
        b.meter = Math.max(0, b.meter - dt * 1.8);
        if (!b.meter) b.state = "PATROL";
      }
      if (b.state === "SEARCH") {
        if (now + eps >= b.searchUntil) {
          b.state = "PATROL";
          b.replan = 0;
          b.nodes = [];
        } else {
          const dir = b.seen.clone().sub(b.pos);
          b.yaw = turn(b.yaw, heading(dir) + Math.sin(now * 4) * 0.92, 3 * dt);
          b.pitch = -0.52;
          if (dir.length() > 1.35) this.move(b, b.seen, 2.4, dt, g);
          return;
        }
      }
      if (b.state === "PATROL") {
        if (b.pos.distanceTo(b.path[b.waypoint]) < 0.65) {
          b.waypoint = (b.waypoint + 1) % b.path.length;
          b.replan = 0;
        }
        this.move(b, b.path[b.waypoint], 1.35, dt, g);
        b.yaw = turn(b.yaw, b.facing, 1.75 * dt);
        b.pitch = 0;
      }
      return;
    }
    const delta = target.clone().sub(b.sensor),
      dist = Math.hypot(delta.x, delta.z);
    b.yaw = turn(b.yaw, heading(delta), 5 * dt);
    b.pitch = Math.atan2(delta.y, dist);
    if (b.state !== "TRACK") {
      if (b.alertForm !== form) b.meter = 0;
      b.state = "ALERT";
      b.alertForm = form;
      b.meter = Math.min(
        1,
        b.meter + dt / (form === 0 ? g.buffs.detect : delays[form]),
      );
      if (b.meter < 1 - eps) return;
      b.state = "TRACK";
      g.events.push("alarm");
      b.replan = 0;
      if (!b.announced) {
        b.announced = true;
        const other = this.living.find((o) => o !== b && o.state === "PATROL");
        if (other) {
          other.seen.set(g.x, 0, g.z);
          other.search(now);
        }
      }
    }
    b.seen.set(g.x, 0, g.z);
    b.seenTime = now;
    b.seenForm = form;
    if (form === 2 && !b.retreated) {
      b.retreated = true;
      b.retreatEnd = now + 2;
      b.fireAt = 0;
    }
    const dir = delta.setY(0).normalize();
    if (form === 2 && now < b.retreatEnd && dist < 13)
      this.move(b, b.pos.clone().addScaledVector(dir, -3), 3.1, dt, g, true);
    else if (dist > (form === 2 ? 17 : 11)) this.move(b, b.seen, 2.5, dt, g);
    else if (
      form !== 2 &&
      (dist < (form === 1 ? 7 : 1.7) || (b.id === 1 && form === 1 && dist > 8))
    )
      this.move(
        b,
        b.pos.clone().add(flat(dir.z, -dir.x).multiplyScalar(b.id ? 3 : -3)),
        1.7,
        dt,
        g,
        true,
      );
    if (b.disabled || this.circuit === "weapons") return;
    if (
      !b.fireAt &&
      now + eps >= b.cooldown &&
      (form !== 2 || now + eps >= this.nextHeavy)
    ) {
      b.fireAt = now + 0.9;
      g.events.push("chargeBot");
      if (form === 2) this.nextHeavy = now + 0.6;
    }
    if (!b.fireAt) return;
    if (now <= b.fireAt - 0.3 + eps) b.aim.copy(target);
    const muzzle = b.muzzle;
    if (
      barrier(b.sensor, muzzle, this.cover, 0.05) < Infinity ||
      barrier(muzzle, b.aim, this.cover, 0.05) < Infinity
    ) {
      b.fireAt = 0;
      b.cooldown = now + 0.2;
      return;
    }
    if (now + eps >= b.fireAt) {
      b.fireAt = 0;
      b.cooldown = now + 2.5;
      this.shots.push({
        p: muzzle,
        v: b.aim.clone().sub(muzzle).normalize().multiplyScalar(15),
      });
      g.events.push("pulse");
    }
  }
  tick(g: Game, dt: number) {
    if (!this.active) return;
    if (this.atlas) {
      this.time += dt;
      this.burst.update(g);
      this.combo.advanceWave(g, dt);
      this.shake = Math.max(0, this.shake - dt);
      return;
    }
    if (this.roof)
      for (const b of this.living) {
        if (!this.contains(b.pos)) {
          b.pos.copy(b.safe);
          b.hull[0] = b.pos.x;
          b.hull[2] = b.pos.z;
          b.nodes = [];
          b.replan = 0;
        } else b.safe.copy(b.pos);
      }
    this.time += dt;
    this.burst.update(g);
    this.shake = Math.max(0, this.shake - dt);
    if (!this.contains(g)) {
      if (!this.outside) {
        this.combo.cleanup();
        this.combo.count = 0;
        for (const b of this.bots) b.stagger = 0;
      }
      this.shots = [];
      for (const b of this.living) {
        b.state = "PATROL";
        b.fireAt = 0;
        b.meter = 0;
        b.replan = 0;
        b.nodes = [];
      }
      this.outside += dt;
      if (this.outside >= 3 - eps) this.finish("left");
      return;
    }
    this.outside = 0;
    if (this.time < this.warmup - eps) {
      this.district?.grid.tick(g, dt);
      return;
    }
    const oldHealth = this.hp;
    this.district?.tick(g, dt);
    this.district?.grid.tick(g, dt);
    for (const b of this.living) {
      if (b.disabled && this.time + eps >= b.disabled) b.disabled = 0;
      if (b.stagger > this.time + eps) continue;
      b.stagger = 0;
      const escape =
        this.circuit === "drive" ? undefined : this.district?.dodge(b, dt);
      if (escape) {
        b.fireAt = 0;
        b.replan = 0;
        this.move(b, escape, 2.5, dt, g, true);
        continue;
      }
      if (!this.practice) this.think(b, g, dt);
    }
    this.combo.advanceWave(g, dt);

    this.shots = this.shots.filter((s) => {
      const next = s.p.clone().addScaledVector(s.v, dt);
      const block = barrier(s.p, next, this.cover, 0.055);
      const player = playerContact(s.p, next, g);
      if (player < block) {
        if (this.time + eps >= this.immune) {
          this.hp = Math.max(0, this.hp - 15);
          this.immune = this.time + 0.35;
          this.shake = 0.09;
          g.events.push("wound");
        }
        return false;
      }
      s.p.copy(next);
      return block === Infinity && this.contains(next) && next.y > 0;
    });
    this.combo.settle(this.time, this.hp < oldHealth);
    const idx = +this.practice;
    if (!this.district && !this.roof)
      this.records[idx] = Math.max(this.records[idx], this.combo.score);
    if (!this.hp) this.finish("loss");
    else if (
      this.kills === 2 &&
      (!this.district || Math.hypot(g.x - 54, g.z + 44) <= 3)
    )
      this.finish("win");
  }
  finish(mode: "loss" | "left" | "win") {
    this.burst.until = 0;
    this.burst.casting = false;
    this.mode = mode;
    if (mode === "win" && this.district) this.cleared = true;
    else if (mode === "win" && !this.practice && !this.roof) this.won = true;
    this.combo.cleanup();
    this.shots = [];
    this.shake = 0;
    for (const b of this.bots) {
      b.stagger = 0;
      b.fireAt = 0;
      b.nodes = [];
    }
  }
}
