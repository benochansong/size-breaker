import { Vector3 as V, Box3, Ray } from "three";
import type { Game } from "./game.ts";
import { barrier, type Sentinel } from "./patrol.ts";
import { impact } from "./chain.ts";
import { tuning, type Attack } from "./combo.ts";
import { Grid, hatch, trench } from "./grid.ts";
export const entry = [6, 0, 20, 1, 1.5, 0.75];
export const sector = [24, 84, -49, -1];
export const drain = [
  [57, 0.18, -14, 3, 1.52, 6],
  [55.55, 0, -15.65, 0.1, 0.18, 2.7],
  [55.55, 0, -12.35, 0.1, 0.18, 2.7],
  [58.45, 0, -14, 0.1, 0.18, 6],
];
export const buildings = [
  [23, 0, -25, 2, 17, 50],
  [85, 0, -25, 2, 17, 50],
  [54, 0, -50, 60, 17, 2],
  [54, 0, 0, 60, 17, 2],
  [29, 0, -27, 1, 13, 16],
  [33, 12, -27, 7, 1, 16],
  [36.5, 0, -34, 1, 12, 2],
  [36.5, 0, -20, 1, 12, 2],
  [78, 0, -38, 8, 5, 6],
  [30, 0, -8, 8, 5, 6],
  [78, 0, -8, 8, 5, 6],
  ...drain,
  ...trench,
];
export const routes = [
  [
    [40, -30],
    [40, -22],
    [33, -22],
    [33, -30],
  ],
  [
    [70, -33],
    [70, -27.7],
    [66, -20],
    [71, -18],
    [74, -30],
  ],
];
export const atPort = (v: { x: number; z: number }) =>
  v.x >= 24 && v.x <= 84 && v.z >= -49 && v.z <= -1;
export function nearPort(g: Game, look: V) {
  const to = new V(entry[0] - g.x, -0.1 - g.y, entry[2] - g.z);
  return (
    g.stage === 2 &&
    !g.patrol.active &&
    !g.shift &&
    !g.attack &&
    to.length() <= 2 &&
    to.normalize().dot(look) > 0.8
  );
}
type Box = number[];
type Source = "truck" | "awning" | "tower";
const pos = ([x, y, z, , h]: Box) => new V(x, y + h / 2, z);
const overlap = (a: Box, b: Box) =>
  Math.abs(a[0] - b[0]) * 2 < a[3] + b[3] &&
  Math.abs(a[2] - b[2]) * 2 < a[5] + b[5] &&
  a[1] < b[1] + b[4] &&
  a[1] + a[4] > b[1];
class Part {
  id: string;
  owner: string;
  box: Box;
  hp: number;
  max: number;
  last = "";
  damage = 0;
  constructor(id: string, box: Box, hp = 100) {
    this.id = id;
    this.owner = id[0];
    this.box = box;
    this.hp = this.max = hp;
  }
  get stage() {
    return !this.hp ? "gone" : this.hp < this.max ? "bent" : "intact";
  }
}
export class Truck {
  box: Box;
  v = new V();
  hits = new Set<Box>();
  serial = "";
  first = "";
  park: Box;
  constructor(x: number, z: number) {
    this.box = [x, 0, z, 4, 2.6, 2.4];
    this.park = this.box.slice();
  }
  launch(dir: V, id: string, speed = 16) {
    this.serial = id;
    this.v.copy(dir).multiplyScalar(speed).setY(3);
    this.hits.clear();
    this.first = "";
  }
}
// Minkowski difference between a translating truck and a static hull.
export function sweep(a: Box, v: V, blocks: Box[], limit: number) {
  const start = pos(a),
    ray = new Ray(start, v.clone().normalize()),
    out = new V(),
    normal = new V();
  let target: Box | undefined;
  for (const b of blocks) {
    const extent = new V(a[3] + b[3], a[4] + b[4], a[5] + b[5]).multiplyScalar(
      0.5,
    );
    const center = pos(b),
      expanded = new Box3(
        center.clone().sub(extent),
        center.clone().add(extent),
      );
    if (!ray.intersectBox(expanded, out)) continue;
    const d = start.distanceTo(out);
    if (d > limit) continue;
    const t = out.sub(center).divide(extent);
    const n =
      Math.abs(t.x) > 0.99999
        ? new V(Math.sign(t.x), 0, 0)
        : Math.abs(t.z) > 0.99999
          ? new V(0, 0, Math.sign(t.z))
          : new V(0, Math.sign(t.y), 0);
    if (n.dot(v) >= 0) continue;
    normal.copy(n);
    target = b;
    limit = d;
  }
  return { target, normal, d: limit };
}
class Fall {
  phase: "up" | "warn" | "fall" | "down" = "up";
  time = 0;
  angle = 0;
  speed = 0;
  dir = 0;
  hit = new Set<number>();
  cause = "";
  boxes: Box[] = [];
  constructor(tower = false) {
    if (tower)
      for (let i = 0; i < 12; i++) this.boxes.push([70, i, -25, 1.6, 1, 1.6]);
    else this.boxes.push([41, 5, -27, 8, 0.55, 10]);
  }
}
export class District {
  grid = new Grid();
  parts = [
    new Part("A-wall", [33, 0, -32, 7, 12, 0.35], 60),
    new Part("A1", [45, 0, -24, 1.2, 5, 1.2]),
    new Part("A2", [45, 0, -30, 1.2, 5, 1.2]),
    new Part("B1", [70, 0, -26.35, 2, 2.6, 1]),
    new Part("B2", [70, 0, -23.65, 2, 2.6, 1]),
  ];
  trucks = [new Truck(52, -24), new Truck(63, -26.35)];
  awning = new Fall();
  tower = new Fall(true);
  kills: { bot: number; source: Source; cause: string }[] = [];
  revision = 0;
  get count() {
    return +(this.awning.phase === "down") + +(this.tower.phase === "down");
  }
  get cover() {
    return [
      ...buildings,
      ...(this.grid.open ? [] : [hatch]),
      ...this.parts.filter((p) => p.hp).map((p) => p.box),
      ...this.awning.boxes,
      ...this.tower.boxes,
      ...this.trucks.map((t) => t.box),
    ];
  }
  get nav() {
    return this.cover.filter(
      (b) =>
        b[1] < 2.4 && !this.trucks.some((t) => t.box === b && t.v.lengthSq()),
    );
  }
  target(g: Game, reach = 6) {
    const dir = new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw));
    const result = sweep(
      [g.x, g.y + 1.32, g.z, 0.25, 0.15, 0.25],
      dir,
      [...this.cover, ...g.patrol.living.map((b) => b.hull)],
      reach,
    );
    return {
      ...result,
      dir,
      truck: this.trucks.find((t) => t.box === result.target),
    };
  }
  preview(g: Game) {
    const { truck, dir } = this.target(g);
    if (!truck || truck.v.lengthSq()) return;
    const a = pos(truck.box);
    const { d } = sweep(
      truck.box,
      dir,
      [
        ...this.cover.filter((b) => b !== truck.box),
        ...g.patrol.living.map((b) => b.hull),
      ],
      19,
    );
    return { a, dir, d };
  }
  punch(g: Game, reach: number, a: Attack) {
    const { truck, dir, target } = this.target(g, reach);
    if (!target) return;
    const id = "punch:" + a.id;
    if (truck && g.form === 2 && !truck.v.lengthSq()) {
      g.contact("truck", pos(truck.box), "truck", id);
      truck.launch(dir, id);
      g.events.push("tires");
      this.revision++;
      return;
    }
    const b = g.patrol.living.find((b) => b.hull === target);
    if (b) g.patrol.hurt(b, g.form === 2 ? 100 : 20, g, a);
    else this.damage(g, target, g.form === 2 ? 100 : 1, id);
  }
  damage(g: Game, box: unknown, n: number, id: string) {
    const p = this.parts.find((p) => p.box === box);
    if (!p || !p.hp || p.last === id || !n) return;
    p.last = id;
    if (!id.startsWith("rock:"))
      g.contact(p.id, pos(p.box), p.id === "A-wall" ? "wood" : "concrete", id);
    p.damage = n;
    p.hp = Math.max(0, p.hp - n);
    g.events.push("metal");
    if (!p.hp) {
      if (p.id === "A1" || p.id === "A2") this.lastPillar = id;
      this.revision++;
      g.chain.burst(pos(p.box), "metal", 7);
    }
  }
  wave(g: Game, o: V, a: Attack, r: number, prev: number) {
    const c = tuning.slam;
    if (Math.abs(o.y) > c.height) return;
    const start = o.clone().setY(o.y + c.rayHeight),
      blocks = this.cover;
    for (const p of this.parts) {
      const [x, , z, w, , d] = p.box;
      const dest = new V(
        Math.min(x + w / 2, Math.max(x - w / 2, o.x)),
        start.y,
        Math.min(z + d / 2, Math.max(z - d / 2, o.z)),
      );
      const dist = dest.distanceTo(start);
      if (
        !p.hp ||
        (r === 0
          ? dist > c.inner
          : dist <= c.inner || dist > r + 1e-7 || dist < prev - 1e-7)
      )
        continue;
      if (
        barrier(
          start,
          dest,
          blocks.filter((b) => b !== p.box),
        ) === Infinity
      )
        this.damage(g, p.box, r ? c.splash : c.damage, "slam:" + a.id);
    }
  }
  private hit(g: Game, b: Sentinel, n: number, source: Source, cause: string) {
    if (!b.hp) return;
    g.patrol.hurt(b, n, g);
    if (!b.hp) {
      this.kills.push({ bot: b.id, source, cause });
      g.patrol.combo.bonuses++;
    }
  }
  private drive(g: Game, t: Truck, dt: number) {
    const v = t.v,
      box = t.box;
    if (!v.lengthSq()) return;
    v.y -= 18 * dt;
    if (box[1] + v.y * dt <= 0) {
      box[1] = 0;
      v.y = 0;
      v.setLength(Math.max(0, v.length() - 7 * dt));
    }
    let left = dt;
    for (let i = 0; i < 6 && left > 0 && v.lengthSq(); i++) {
      const all = [...this.cover, ...g.patrol.living.map((b) => b.hull)].filter(
        (b) => b !== box && !t.hits.has(b),
      );
      const { target, normal, d } = sweep(box, v, all, left * v.length());
      const elapsed = Math.max(0, d - (target ? 1e-5 : 0)) / v.length();
      box[0] += v.x * elapsed;
      box[1] += v.y * elapsed;
      box[2] += v.z * elapsed;
      if (!target) break;
      left -= elapsed;
      const bot = g.patrol.living.find((b) => b.hull === target),
        part = this.parts.find((p) => p.box === target),
        other = this.trucks.find((o) => o.box === target);
      const collision = impact(
        0,
        g.patrol.attempt,
        part?.id ?? (bot ? "bot" + bot.id : other ? "truck" : "fixed"),
        pos(box),
        normal,
        v,
        0,
        "fist",
        other?.v,
      );
      if (!t.first) {
        t.first = collision.id;
        g.events.push("crash");
      }
      const damage = collision.speed >= 8 ? 100 : collision.speed >= 4 ? 40 : 0;
      t.hits.add(target);
      if (other) {
        if (!other.v.lengthSq() && collision.speed > 2) {
          other.launch(normal.negate(), t.serial, collision.speed * 0.65);
          other.hits.add(box);
        }
        v.setScalar(0);
        break;
      }
      if (bot) this.hit(g, bot, damage, "truck", t.serial);
      if (part) this.damage(g, target, damage, "truck:" + t.serial);
      if ((!bot && !part) || bot?.hp || part?.hp) {
        v.setScalar(0);
        break;
      }
      if (damage) v.multiplyScalar(0.45);
    }
    if (!atPort({ x: box[0], z: box[2] })) {
      for (let i = 0; i < 12; i++) {
        const slot = t.park.slice();
        slot[2] += i % 2 ? Math.ceil(i / 2) * 3 : (-i / 2) * 3;
        if (
          ![
            ...this.cover,
            ...g.patrol.living.map((b) => b.hull),
            this.player(g),
          ].some((b) => b !== box && overlap(slot, b))
        ) {
          box.splice(0, 6, ...slot);
          v.setScalar(0);
          break;
        }
      }
    }
    if (!v.lengthSq()) {
      box[1] = 0;
      this.revision++;
    }
  }

  private player(g: Game) {
    const { r, h } = g.body;
    return [g.x, g.y, g.z, r * 2, h, r * 2];
  }
  private contact(g: Game, f: Fall, box: Box) {
    const p = g.patrol;
    if (!f.hit.has(-1) && overlap(box, this.player(g))) {
      f.hit.add(-1);
      p.hp = Math.max(0, p.hp - 25);
      p.shake = 0.12;
      g.events.push("wound");
    }
    for (const b of p.living)
      if (!f.hit.has(b.id) && overlap(box, b.hull)) {
        f.hit.add(b.id);
        this.hit(g, b, 100, f === this.tower ? "tower" : "awning", f.cause);
      }
  }
  private lower(g: Game, f: Fall, dt: number) {
    if (f.phase === "warn") {
      f.time -= dt;
      if (f.time > 1e-7) return;
      f.phase = "fall";
      return;
    }
    if (f.phase !== "fall") return;
    const tower = f === this.tower;
    f.speed += dt * (tower ? 3 : 18);
    // Sample rotating sections at intervals of at most 8 cm at the tip.
    const steps = Math.ceil((f.speed * dt * (tower ? 12 : 1)) / 0.08);
    for (let i = 0; i < steps; i++) {
      if (tower) {
        f.angle = Math.min(Math.PI / 2, f.angle + (f.speed * dt) / steps);
        const s = Math.sin(f.angle),
          c = Math.cos(f.angle);
        f.boxes.forEach((box, j) => {
          box[4] = c + 1.6 * s;
          box[5] = s + 1.6 * c;
          box[1] = j * c;
          box[2] = -25 + f.dir * (j + 0.5) * s;
          this.contact(g, f, box);
        });
      } else {
        const box = f.boxes[0];
        box[1] = Math.max(0, box[1] - (f.speed * dt) / steps);
        this.contact(g, f, box);
      }
    }
    if (tower ? f.angle >= Math.PI / 2 : !f.boxes[0][1]) {
      f.phase = "down";
      f.boxes = [];
      this.revision++;
      g.chain.burst(
        tower ? new V(70, 0.2, -25 + 6 * f.dir) : new V(41, 0.2, -27),
        "dust",
        14,
      );
      g.events.push("collapse");
      g.patrol.shake = 0.12;
    }
  }
  dodge(b: Sentinel, dt: number) {
    const { x, z } = b.pos;
    const options: V[] = [];
    for (const f of [this.awning, this.tower]) {
      if (f.phase !== "warn" && f.phase !== "fall") continue;
      const [l, r, n, s] =
        f === this.awning
          ? [35.7, 46.3, -33.3, -20.7]
          : [68, 72, f.dir < 0 ? -38 : -26, f.dir < 0 ? -24 : -12];
      if (x > l && x < r && z > n && z < s)
        options.push(
          new V(l, 0, z),
          new V(r, 0, z),
          new V(x, 0, n),
          new V(x, 0, s),
        );
    }
    if (!options.length) {
      b.danger = 0;
      return;
    }
    b.danger += dt;
    if (b.danger >= 0.35 - 1e-7)
      return options.sort(
        (a, c) => a.distanceTo(b.pos) - c.distanceTo(b.pos),
      )[0];
  }
  private warn(g: Game, f: Fall, cause: string, dir: number) {
    f.phase = "warn";
    f.cause = cause;
    f.dir = dir;
    f.time = f === this.awning ? 0.8 : 1;
    g.events.push(f === this.awning ? "scrape" : "creak");
  }
  tick(g: Game, dt: number) {
    const rev = this.revision;
    for (const t of this.trucks) this.drive(g, t, dt);
    for (const f of [this.awning, this.tower]) this.lower(g, f, dt);
    const [, a, b, l, r] = this.parts;
    if (this.awning.phase === "up" && !a.hp && !b.hp)
      this.warn(g, this.awning, this.lastPillar || b.last, 0);
    if (this.tower.phase === "up" && (!l.hp || !r.hp)) {
      const left = !l.hp && (!!r.hp || l.damage >= r.damage);
      this.warn(g, this.tower, left ? l.last : r.last, left ? -1 : 1);
    }
    if (this.revision !== rev || this.revision !== this.planned) {
      this.planned = this.revision;
      for (const b of g.patrol.living) {
        b.nodes = [];
        b.replan = 0;
      }
    }
    // Resolve penetration after moving cover. Only search if a moving hull actually trapped the player.
    if (
      [
        ...this.trucks.map((t) => t.box),
        ...this.awning.boxes,
        ...this.tower.boxes,
      ].some((b) => overlap(b, this.player(g))) &&
      !g.fits(g.x, g.y, g.z)
    ) {
      for (let radius = 0.25; radius < 16; radius += 0.25)
        for (let k = 0; k < 32; k++) {
          const x = g.x + Math.sin((k * Math.PI) / 16) * radius,
            z = g.z + Math.cos((k * Math.PI) / 16) * radius;
          if (atPort({ x, z }) && g.fits(x, 0, z)) {
            g.x = x;
            g.z = z;
            g.y = g.vy = 0;
            return;
          }
        }
    }
  }
  lastPillar = "";
  planned = 0;
}
