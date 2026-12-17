import { Vector3 as V } from "three";
import type { Game } from "./game.ts";
export const rig = {
  x: -38,
  y: 3,
  z: 6.6,
  length: 7,
  radius: 0.75,
  gravity: 9.81,
  lock: [-31.25, 0, 7.85, 1.65, 3, 2.1],
  A: [-29.55, 0, 6.6, 0.23, 2.65, 2.8],
  B: [-26.55, 0, 6.6, 0.23, 2.65, 2.8],
  stop: [-24.25, 0, 6.6, 0.8, 1.65, 3],
  hinge: [-38, 0, 6.6, 0.56, 3, 2],
  reset: [-33.5, 0, 19.3, 0.62, 1.38, 0.62],
  rail: [-32, 0, 10.3, 19.9, 0.82, 0.09],
  side: [-22.1, 0, 5.65, 0.12, 0.82, 9.4],
  threshold: { lock: 2000, A: 450, B: 450 },
};
const { x: X, y: H, z: Z, length: L, radius: R, gravity: G } = rig;
const endAngle = Math.asin(H / L);
export const ids = ["lock", "A", "B"] as const;
type Id = (typeof ids)[number];
type Status = "intact" | "breaking" | "gone";
type Cause = "rock" | "stone" | "drum" | "fist";
export function impact(
  serial: number,
  attempt: number,
  id: string,
  center: V,
  n: V,
  velocity: V,
  radius: number,
  cause: Cause,
  targetVelocity = new V(),
) {
  const relative = velocity.clone().sub(targetVelocity);
  const normal = n.clone().normalize();
  const speed = Math.max(0, -relative.dot(normal));
  const mass = { stone: 1, rock: 40, drum: 80, fist: 80 }[cause];
  return {
    serial,
    attempt,
    id,
    point: center.clone().addScaledVector(normal, -radius),
    normal,
    relative,
    radius,
    cause,
    large: cause === "rock",
    speed,
    energy: 0.5 * mass * speed * speed,
  };
}
type Impact = ReturnType<typeof impact>;
export class Chain {
  attempt: number;
  won: boolean;
  status: Record<Id, Status> = { lock: "intact", A: "intact", B: "intact" };
  starter: number | null = null;
  progress = 0;
  invalid = false;
  angle = 0;
  omega = 0;
  distance = 1;
  speed = 0;
  spin = 0;
  drum = new V(X + 1, H + R, Z);
  velocity = new V();
  mode: "locked" | "slope" | "air" | "flat" | "stopped" = "locked";
  scar: V | null = null;
  shake = 0;
  events: string[] = [];
  history: Impact[] = [];
  debris = Array.from({ length: 48 }, () => ({
    p: new V(),
    v: new V(),
    age: 0,
    life: 0,
    kind: "wood",
    spin: 0,
  }));
  private cursor = 0;
  private pending: Impact[] = [];
  private deck = Array.from({ length: 16 }, () => [0, 0, Z, L / 16, 0.24, 2]);
  private cylinder = [0, 0, Z, 2 * R, 2 * R, 1.58];
  private colliders: number[][] = [];
  constructor(attempt = 1, won = false) {
    this.attempt = attempt;
    this.won = won;
    this.updateBounds();
  }
  get blocks() {
    return this.colliders;
  }
  private updateBounds() {
    const c = Math.cos(this.angle),
      s = Math.sin(this.angle);
    this.deck.forEach((b, i) => {
      const u = ((i + 0.5) * L) / this.deck.length;
      b[0] = X + u * c;
      b[1] = H - u * s - 0.24;
      b[3] = (L / this.deck.length) * c + 0.006;
    });
    this.cylinder[0] = this.drum.x;
    this.cylinder[1] = this.drum.y - R;
    this.colliders = [
      rig.hinge,
      rig.reset,
      rig.stop,
      rig.rail,
      rig.side,
      this.cylinder,
      ...this.deck,
      ...ids.filter((id) => this.status[id] !== "gone").map((id) => rig[id]),
    ];
  }
  identify(b: number[] | string | undefined) {
    if (!Array.isArray(b)) return b;
    if (this.deck.includes(b)) return "deck";
    if (b === this.cylinder) return "drum";
    return Object.entries(rig).find(([, v]) => v === b)?.[0];
  }
  motion(id: string, point: V) {
    if (id === "drum") return this.velocity;
    if (id === "deck")
      return new V((point.y - H) * this.omega, -(point.x - X) * this.omega, 0);
    return new V();
  }
  private burst(p: V, kind: string, count: number) {
    for (let i = 0; i < count; i++) {
      const f = this.debris[this.cursor++ % this.debris.length];
      f.kind = kind;
      f.p.copy(p);
      f.age = 0;
      f.life = kind === "spark" ? 0.38 : 2 + Math.random() * 1.4;
      f.v.set(
        (kind === "wood" ? 1.8 : 0) + Math.random() * 5 - 2.5,
        1 + Math.random() * 5,
        Math.random() * 6 - 3,
      );
      f.spin = Math.random() * 12 - 6;
    }
  }
  contact(hit: Impact, g: Game) {
    if (hit.attempt !== this.attempt || !ids.includes(hit.id as Id)) return;
    const id = hit.id as Id;
    if (this.status[id] !== "intact") return;
    this.history.push(hit);
    if (this.history.length > 32) this.history.shift();
    if (hit.energy < rig.threshold[id]) {
      this.events.push("scratch");
      if (id === "lock") {
        this.scar = hit.point.clone();
        g.note(hit.large ? "glance" : "enlarge");
      } else if (hit.cause === "drum") g.note("weakDrum");
      return;
    }
    this.status[id] = "breaking";
    this.pending.push(hit);
  }
  // Commit after the sweep. Once claimed, a part cannot produce a second event.
  flush(g: Game) {
    if (!this.pending.length) return;
    for (const hit of this.pending) {
      const id = hit.id as Id;
      this.status[id] = "gone";
      this.events.push(id);
      this.shake = 0.12;
      if (id === "lock") {
        this.mode = "slope";
        this.burst(hit.point, "metal", 10);
        this.burst(hit.point, "spark", 8);
        if (
          hit.large &&
          !this.invalid &&
          this.status.A === "intact" &&
          this.status.B === "intact"
        ) {
          this.starter = hit.serial;
          this.progress = 1;
          g.ttl = 0;
        } else {
          this.invalid = true;
          g.note(hit.cause === "fist" ? "sandbox" : "restoreFirst");
        }
      } else {
        this.burst(hit.point, "wood", 12);
        if (
          !this.invalid &&
          hit.cause === "drum" &&
          this.starter !== null &&
          hit.serial === this.starter &&
          ids[this.progress] === id
        ) {
          this.progress++;
          if (this.progress === 3) {
            this.won = true;
            g.note("chainWin");
            this.events.push("chainWin");
          }
        } else {
          this.invalid = true;
          this.starter = null;
          this.progress = 0;
          g.note(hit.cause === "fist" ? "sandbox" : "restoreFirst");
        }
      }
    }
    this.pending.length = 0;
    this.updateBounds();
  }
  punch(g: Game, reach: number) {
    const dir = new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw));
    let best = Infinity,
      chosen: Id | undefined;
    const target = new V();
    for (const id of ids) {
      if (this.status[id] !== "intact") continue;
      const [x, , z, w, h, d] = rig[id];
      const dx = Math.max(x - w / 2, Math.min(g.x, x + w / 2)) - g.x,
        dz = Math.max(z - d / 2, Math.min(g.z, z + d / 2)) - g.z;
      const dist = Math.hypot(dx, dz);
      const miss = Math.abs(dx * dir.z - dz * dir.x);
      const rank = dist + miss * 2;
      if (
        dist > reach ||
        rank >= best ||
        dir.x * dx + dir.z * dz < 0.8 * dist ||
        g.y > h
      )
        continue;
      best = rank;
      chosen = id;
      target.set(g.x + dx, h * 0.65, g.z + dz);
    }
    if (!chosen) return false;
    this.contact(
      impact(
        0,
        this.attempt,
        chosen,
        target,
        dir.clone().negate(),
        dir.clone().multiplyScalar(12),
        0,
        "fist",
      ),
      g,
    );
    this.flush(g);
    return true;
  }
  private flat(seconds: number, g: Game) {
    // Consume the remaining time after each swept contact, including both walls.
    while (seconds > 1e-9 && this.speed > 0) {
      const drag = 0.24,
        t = Math.min(seconds, this.speed / drag);
      const travel = this.speed * t - 0.5 * drag * t * t;
      const id =
        this.status.A === "intact"
          ? "A"
          : this.status.B === "intact"
            ? "B"
            : "stop";
      const b = rig[id],
        gap = Math.max(0, b[0] - b[3] / 2 - R - this.drum.x);
      const move = Math.min(travel, gap);
      this.drum.x += move;
      this.spin += move / R;
      const v = Math.sqrt(Math.max(0, this.speed ** 2 - 2 * drag * move));
      seconds -= (2 * move) / (this.speed + v);
      this.speed = v;
      if (travel < gap) break;
      if (id === "stop") {
        this.speed = 0;
        this.events.push("buffer");
        break;
      }
      this.contact(
        impact(
          this.starter ?? 0,
          this.attempt,
          id,
          this.drum,
          new V(-1, 0, 0),
          new V(v, 0, 0),
          R,
          "drum",
        ),
        g,
      );
      this.flush(g);
      this.speed = this.status[id] === "gone" ? v * 0.8 : 0;
    }
    if (!this.speed) this.mode = "stopped";
  }
  tick(dt: number, g: Game) {
    this.shake = Math.max(0, this.shake - dt);
    for (const f of this.debris)
      if (f.age < f.life) {
        f.age += dt;
        f.v.y -= 15 * dt;
        f.p.addScaledVector(f.v, dt);
        if (f.p.y < 0.04) {
          f.p.y = 0.04;
          f.v.y = Math.abs(f.v.y) * 0.28;
          f.v.x *= 0.72;
          f.v.z *= 0.72;
        }
      }
    if (this.mode === "locked" || this.mode === "stopped") return;
    const last = this.drum.clone();
    if (this.angle < endAngle) {
      this.omega += ((1.5 * G) / L) * Math.cos(this.angle) * dt;
      this.angle = Math.min(endAngle, this.angle + this.omega * dt);
      if (this.angle === endAngle) {
        this.omega = 0;
        this.events.push("land");
        this.shake = 0.1;
        this.burst(new V(X + L * Math.cos(endAngle), 0.05, Z), "dust", 6);
      }
    }
    if (this.mode === "slope") {
      const s = Math.sin(this.angle),
        c = Math.cos(this.angle);
      this.speed += (2 * G * s * dt) / 3;
      // A finite cylinder touches the flat a little before its tangent reaches the lip.
      const limit = Math.min(L, (H + R * c - R) / s);
      const move = Math.min(limit - this.distance, this.speed * dt);
      this.distance += move;
      this.spin += move / R;
      this.drum.set(
        X + this.distance * c + R * s,
        H - this.distance * s + R * c,
        Z,
      );
      if (this.distance >= limit) {
        if (this.drum.y > R + 1e-6) {
          this.mode = "air";
          this.velocity.set(this.speed * c, -this.speed * s, 0);
        } else {
          this.mode = "flat";
          this.drum.y = R;
          this.flat(Math.max(0, dt - move / this.speed), g);
        }
      }
    } else if (this.mode === "air") {
      this.velocity.y -= G * dt;
      this.drum.addScaledVector(this.velocity, dt);
      this.spin += (this.speed * dt) / R;
      if (this.drum.y <= R) {
        this.drum.y = R;
        this.mode = "flat";
        this.speed = this.velocity.x;
      }
    } else this.flat(dt, g);
    if (this.mode !== "air")
      this.velocity.subVectors(this.drum, last).divideScalar(dt);
    if (this.speed === 0) this.velocity.set(0, 0, 0);
    this.updateBounds();
  }
}
export function canRestore(g: Game, look: V) {
  const to = new V(rig.reset[0] - g.x, 1.28 - g.y - 1.38, rig.reset[2] - g.z);
  return (
    !g.shift &&
    !g.attack &&
    g.form === 1 &&
    to.length() <= 2 &&
    to.normalize().dot(look) > 0.85
  );
}
