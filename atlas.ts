import { Vector3 as V } from "three";
import type { Game } from "./game.ts";
import type { Range } from "./range.ts";
import { barrier, playerContact } from "./patrol.ts";
import { strong, phase } from "./grid.ts";
import { gap } from "./lane.ts";

const C = 400,
  eps = 1e-7;
type Box = number[];
type Mode =
  | "fight"
  | "kneel"
  | "armor"
  | "open"
  | "entry"
  | "inside"
  | "vent"
  | "exit"
  | "shrink"
  | "run"
  | "pad"
  | "return"
  | "grow"
  | "core"
  | "shield"
  | "won";
type Move = "charge" | "sweep" | "stomp";
const B = (
  x: number,
  b: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => [C + x, b, z, w, h, d];
export const pads = [
  [0, 23],
  [18, 19],
  [-18, 19],
];
export const walls = [
  B(-13, 0, 9, 5, 3, 1.3),
  B(13, 0, 9, 5, 3, 1.3),
  B(-17, 0, -10, 5, 3, 1.3),
  B(17, 0, -10, 5, 3, 1.3),
  ...pads.flatMap(([x, z]) =>
    [-1, 1].map((s) => B(x + s * 3.05, 0, z, 2.6, 5, 7)),
  ),
  B(6, 0, 18.4, 2, 0.72, 0.55),
];
// Local T junction under the chest. The roof and side walls leave an open sloping mouth.
const valve = B(0, 0.3, 4.11, 1.6, 0.2, 0.03);
export const ducts = [
  B(0, 0.5, 1.6, 8, 1, 5.2),
  B(0, 0, -1, 8, 0.5, 0.2),
  ...[-1, 1].flatMap((s) => [
    B(s * 3.9, 0, 1.6, 0.2, 0.5, 5.2),
    B(s * 2.3, 0, 2.48, 3, 0.5, 3.44),
  ]),
  ...[-1, 1].map((s) => B(s * 0.91, 0, 5.6, 0.22, 0.51, 2.8)),
];
export const fistAngle = (attack: number) =>
  1.78 * Math.sin(Math.PI * (0.5 - attack) * 2);
export function fist(g: Game) {
  const a = fistAngle(g.attack);
  return new V(0.382, 1.34 - 0.71 * Math.cos(a), -0.71 * Math.sin(a))
    .multiplyScalar(6)
    .applyAxisAngle(new V(0, 1, 0), g.yaw)
    .add(new V(g.x, g.y, g.z));
}
export class Atlas {
  mode: Mode = "fight";
  age = 0;
  left = 3;
  plates = 2;
  seals = [false, false];
  hold = 0;
  latch = -1;
  cooling = 0;
  methods: string[] = [];
  cp = 0;
  move?: Move;
  next = 0;
  aim = new V();
  shot?: { p: V; v: V };
  cannon = B(-6, 4, 6, 2.5, 2.4, 3);
  pin = B(5, 2, 4.7, 2, 2.6, 1.4);
  chest = B(0, 6, 4, 8, 5, 1.4);
  device = B(0, 1, 0, 1, 1, 1);
  feet = [B(-5, 0, 0, 3.6, 2, 6), B(5, 0, 0, 3.6, 2, 6)];
  hull = B(0, 0, 0, 9, 20, 7);
  x = C;
  z = 0;
  pad = 0;
  path: V[] = [];
  selected = false;
  struck = false;
  hit = false;

  get tunnel() {
    return ["entry", "inside", "vent", "exit"].includes(this.mode);
  }
  get small() {
    return ["run", "pad", "return"].includes(this.mode);
  }
  get outside() {
    return ["fight", "kneel", "armor"].includes(this.mode);
  }
  get scale() {
    return this.mode === "shrink"
      ? 1 - 0.95 * Math.min(1, this.age / 1.6)
      : this.mode === "grow"
        ? 0.05 + 0.95 * Math.min(1, this.age / 1.6)
        : this.small
          ? 0.05
          : 1;
  }
  get bend() {
    return this.mode === "fight" || this.small
      ? 0
      : this.mode === "kneel"
        ? Math.min(1, this.age / 1.3)
        : this.mode === "grow"
          ? Math.min(1, this.age / 1.6)
          : this.mode === "shrink"
            ? Math.max(0, 1 - this.age / 0.55)
            : 1;
  }
  get fold() {
    return this.tunnel
      ? 1
      : this.mode === "open"
        ? Math.min(1, this.age / 1.4)
        : this.mode === "shrink"
          ? Math.max(0, 1 - this.age / 0.5)
          : 0;
  }
  get laser() {
    return phase(this.age, 0);
  }
  get parts() {
    if (this.small)
      return [this.hull, ...(this.mode === "pad" ? [this.device] : [])];
    if (this.tunnel)
      return [
        ...ducts,
        ...(this.mode === "inside" ? [valve] : []),
        this.hull,
        ...this.feet,
        this.chest,
        this.cannon,
      ];
    return [this.hull, ...this.feet, this.chest, this.cannon, this.pin];
  }
  blocks() {
    return [...walls, ...this.parts];
  }
  floor(x: number, z: number) {
    return this.tunnel && Math.abs(x - C) < 4 && z >= -1 && z <= 7
      ? 0.3 * Math.min(1, (7 - z) / 2.8)
      : 0;
  }
  pose() {
    const scale = this.scale,
      k = this.bend,
      f = this.fold;
    const set = (
      b: Box,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) => {
      b[0] = this.x + x * scale;
      b[1] = y * scale;
      b[2] = this.z + z * scale;
      b[3] = w * scale;
      b[4] = h * scale;
      b[5] = d * scale;
    };
    set(this.hull, 0, this.tunnel ? 1.5 : 0, 0, 8.4, 24 - 10 * k - 5 * f, 7);
    set(this.chest, 0, 16 - 10 * k - 4 * f, 3 + k, 8, 5, 1.4);
    const contracted = this.methods.includes("q") && this.mode !== "fight";
    set(
      this.cannon,
      -6,
      4 - 3 * f,
      6,
      contracted ? 1 : 2.5,
      contracted ? 1 : 2.4,
      contracted ? 1 : 3,
    );
    const lift =
      this.move === "stomp" ? Math.sin(Math.PI * (1 - this.left / 1.4)) * 3 : 0;
    set(this.feet[1], 5, lift, 0, 3.6, 2, 6);
    set(this.feet[0], -5, 0, 0, 3.6, 2, 6);
    set(this.pin, 5, 2 + lift, 4.7, 2, 2.6, 1.4);
    this.device[0] = this.x;
    this.device[2] = this.z - 0.42;
  }
  enter(g: Game, r: Range, old?: Atlas) {
    const p = g.patrol;
    g.x = C - 6;
    g.z = 19;
    g.pitch = -0.255;
    for (const s of r.stones) {
      s.home.set(C + 5.35 + s.id * 0.65, 0.83, 18.4);
      s.p.copy(s.home);
    }
    if (old?.cp) {
      this.cp = old.cp;
      this.plates = 0;
      this.seals = old.seals.slice();
      this.methods = old.methods.slice();
      g.x = C;
      g.z = 7.6;
      g.pitch = 0.09;
      if (this.cp === 1) {
        g.form = g.target = 0;
        this.set(this.seals.every(Boolean) ? "exit" : "entry");
      } else this.route(0);
    } else {
      p.atlas = g;
      p.mode = "active";
      p.burst.unlocked = g.cores.unlocked;
    }
    this.pose();
  }
  set(mode: Mode, left = 0) {
    this.mode = mode;
    this.left = left;
    this.age = 0;
    this.cancel();
    this.selected = false;
  }
  kneel(g: Game, method: string) {
    if (this.mode !== "fight") return;
    this.methods.push(method);
    this.move = undefined;
    this.next = 0;
    this.set("kneel", 1.3);
    g.patrol.burst.until = 0;
    g.events.push("crash");
  }
  burst(g: Game, origin: V) {
    const to = new V(C + 5, 3.3, 5);
    if (
      this.mode === "fight" &&
      to.distanceTo(origin) <= 7 &&
      barrier(
        origin.clone().setY(1),
        to,
        this.blocks().filter((b) => b !== this.pin),
      ) === Infinity
    )
      this.kneel(g, "burst");
  }
  select(g: Game, origin: V, dir: V) {
    const target =
      this.mode === "fight"
        ? this.cannon
        : this.mode === "pad"
          ? this.device
          : null;
    if (!target) return false;
    const eye = new V(g.x, g.y + 1.38, g.z),
      end = origin.clone().addScaledVector(dir, 24);
    const d = barrier(origin, end, [target]);
    if (!isFinite(d)) return false;
    const point = origin.clone().addScaledVector(dir, d);
    const other = this.blocks().filter((b) => b !== target);
    return (
      eye.distanceTo(point) <= (this.mode === "pad" ? 12 : 18) &&
      barrier(origin, end, other) > d &&
      barrier(eye, point, other) === Infinity
    );
  }
  q(g: Game, r: Range) {
    if (r.held) return g.note("putDown");
    if (!this.selected || !r.aiming) return;
    if (this.mode === "fight" && this.move !== "charge")
      return g.note("chargeOnly");
    if (!r.cells) return g.note("empty");
    if (this.mode === "pad") {
      this.path = [new V(this.x, 0, 13), new V(C, 0, 13), new V(C, 0, 0)];
      this.set("return");
      g.note("uncontrolled");
      g.events.push("boot");
    } else if (this.move === "charge") this.kneel(g, "q");
    else return;
    r.cells--;
  }
  strike(g: Game) {
    if (
      !["armor", "core"].includes(this.mode) ||
      g.form !== 2 ||
      g.y > 0 ||
      g.shift ||
      g.z < 4.7 ||
      Math.cos(g.yaw) < 0.65
    )
      return;
    const hand = fist(g);
    if (
      gap(hand, this.chest) > 0.76 ||
      Math.abs(hand.x - C) > (this.plates ? 4 : 2.8) ||
      Math.hypot(g.x - C, g.z - 4.7) > 6.5
    )
      return;
    g.contact(this.mode + this.plates, hand, "armor");
    g.events.push("metal");
    if (this.mode === "core") {
      if (hand.distanceTo(new V(C, 8.5, 3.82)) < 2.28) this.struck = true;
    } else if (!--this.plates) {
      this.set("open", 1.4);
      g.patrol.mode = "idle";
      g.patrol.combo.cleanup();
      g.events.push("open");
    }
  }
  cancel() {
    this.latch = -1;
    this.hold = 0;
  }
  nearby(g: Game) {
    return this.seals.findIndex(
      (off, i) => !off && Math.hypot(g.x - C - (i ? 3 : -3), g.z) < 0.62,
    );
  }
  use(g: Game) {
    if (this.mode !== "inside" || g.form !== 0) return false;
    this.latch = this.nearby(g);
    return true;
  }
  wind(g: Game) {
    return this.mode === "inside" && g.x > C + 1 && g.x < C + 2.6 && g.z > -0.43
      ? strong(this.age)
        ? g.buffs.wind
        : 0.16
      : 0;
  }
  route(i: number) {
    this.pad = i;
    const [x, z] = pads[i];
    this.path = [new V(this.x, 0, 13), new V(C + x, 0, 13), new V(C + x, 0, z)];
    this.set("run");
  }
  hurt(g: Game, n: number) {
    g.patrol.hp = Math.max(0, g.patrol.hp - n);
    g.patrol.shake = 0.13;
    g.events.push("wound");
  }
  fire(g: Game, dt: number) {
    const s = this.shot;
    if (!s) return;
    const end = s.p.clone().addScaledVector(s.v, dt);
    const wall = barrier(s.p, end, walls, 0.055),
      player = playerContact(s.p, end, g);
    if (player < wall) this.hurt(g, 20);
    if (
      isFinite(Math.min(wall, player)) ||
      end.y < 0 ||
      end.distanceTo(new V(C, 0, 0)) > 40
    )
      this.shot = undefined;
    else s.p.copy(end);
  }
  attack(g: Game) {
    if (!this.move) {
      this.move = (["charge", "sweep", "stomp"] as const)[this.next++ % 3];
      this.left = { charge: 2.4, sweep: 1.2, stomp: 1.4 }[this.move];
      g.events.push(this.move);
      this.hit = false;
    }
  }
  get sweepAngle() {
    return -1.15 + 2.3 * Math.min(1, Math.max(0, -this.left / 0.55));
  }
  combat(g: Game) {
    if (this.move === "charge" && this.left >= 0.5)
      this.aim.set(g.x, g.y + Math.min(1, g.body.h * 0.5), g.z);
    if (this.left > eps) return;
    if (!this.move) {
      this.attack(g);
      this.aim.set(g.x, g.y + 0.9, g.z);
      return;
    }
    if (this.move === "charge") {
      const p = new V(C - 6, 5.2, 6);
      this.shot = {
        p,
        v: this.aim.clone().sub(p).normalize().multiplyScalar(30),
      };
      g.events.push("pulse");
    }
    if (this.move === "sweep") {
      const a = Math.atan2(g.x - C, g.z);
      if (
        !this.hit &&
        Math.abs(a) <= 1.15 &&
        Math.abs(a - this.sweepAngle) < 0.13 &&
        Math.hypot(g.x - C, g.z) < 13 &&
        g.y < 1.4 &&
        g.y + g.body.h > 0.65
      ) {
        this.hit = true;
        this.hurt(g, 15);
      }
      if (this.left > -0.55) return;
    }
    if (this.move === "stomp") {
      if (Math.hypot(g.x - C - 5, g.z) <= 6) this.hurt(g, 25);
      g.events.push("crash");
    }
    this.move = undefined;
    this.left = 1.1;
  }

  tick(g: Game, dt: number) {
    const m = g.mission!,
      p = g.patrol;
    if (m.failed || this.mode === "won") return;
    this.age += dt;
    this.left -= dt;
    this.fire(g, dt);
    if (this.mode === "fight") this.combat(g);
    if (!p.hp) {
      m.failed = true;
      this.struck = false;
      return;
    }
    if (this.struck) {
      this.set("won");
      g.attack = 0;
      g.moving = false;
      g.stage = 3;
      this.shot = undefined;
      g.events.push("win");
      return;
    }
    const expired = this.left < eps;
    switch (this.mode) {
      case "kneel":
        if (expired) this.set("armor", 10);
        break;
      case "armor":
        if (expired) this.set("fight", 1.1);
        break;
      case "open":
        if (expired) {
          this.set("entry");
          this.cp = 1;
          m.checkpoint = true;
          g.note("saved");
        }
        break;
      case "entry":
        if (g.form === 0 && g.z < 4 && g.z > 3 && Math.abs(g.x - C) < 0.8) {
          this.set("inside");
          this.cooling = 45;
        }
        break;
      case "inside": {
        this.cooling -= dt;
        if (
          this.laser === "laser" &&
          Math.abs(g.x - C + 1.65) < 0.06 &&
          Math.abs(g.z) < 0.94
        ) {
          g.x = C;
          g.z = 0;
          this.cooling -= 3;
          this.cancel();
          g.events.push("wound");
          g.note("penalty");
        }
        if (this.latch >= 0) {
          if (this.nearby(g) !== this.latch) this.cancel();
          else if ((this.hold += dt) >= 0.6 - eps) {
            this.seals[this.latch] = true;
            this.cancel();
            g.events.push("open");
          }
        }
        if (this.seals.every(Boolean)) {
          this.set("exit");
          this.cooling = Math.max(0, this.cooling);
        } else if (this.cooling <= eps) {
          this.set("vent");
          this.cooling = 0;
          g.events.push("boot");
        }
        break;
      }
      case "vent": {
        // Follow the branch back to the junction, then slide down the open service tube.
        const target =
          Math.abs(g.x - C) > 0.0001 ? new V(C, 0, 0) : new V(C, 0, 7.6);
        const v = new V(g.x, 0, g.z),
          d = target.clone().sub(v);
        v.add(d.setLength(Math.min(d.length(), dt * 6)));
        g.x = v.x;
        g.z = v.z;
        g.y = this.floor(v.x, v.z);
        g.vy = 0;
        if (g.z >= 7.59) this.set("entry");
        break;
      }
      case "exit":
        if (g.z >= 7.35 && g.y === 0 && Math.abs(g.x - C) < 1.6) {
          this.cp = 2;
          this.set("shrink", 1.6);
          g.note("saved");
          g.events.push("grow");
        }
        break;
      case "shrink":
        if (expired) this.route(0);
        break;
      case "pad":
        if (expired) this.route((this.pad + 1) % 3);
        break;
      case "return":
      case "run": {
        if (this.path.length) {
          const target = this.path[0],
            v = new V(this.x, 0, this.z),
            d = target.clone().sub(v);
          v.add(d.setLength(Math.min(d.length(), 3.8 * dt)));
          this.x = v.x;
          this.z = v.z;
          if (target.distanceTo(v) < eps) this.path.shift();
        }
        if (!this.path.length) {
          if (this.mode === "run") {
            this.set("pad", 6);
            g.events.push("open");
          } else if (Math.hypot(g.x - C, g.z) > 10 + g.body.r) {
            this.set("grow", 1.6);
            g.events.push("grow");
          }
        }
        break;
      }
      case "grow":
        if (expired) this.set("core", 12);
        break;
      case "core":
        if (expired) {
          this.set("shield", 4);
          g.events.push("metal");
        }
        break;
      case "shield":
        if (this.left <= 1.4 && !this.move) {
          this.move = "stomp";
          g.events.push("stomp");
        }
        if (expired) {
          this.combat(g);
          this.set("core", 12);
          if (!p.hp) m.failed = true;
        }
        break;
    }
    this.pose();
  }
}
