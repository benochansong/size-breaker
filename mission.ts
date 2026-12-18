import { Vector3 as V } from "three";
import type { Game } from "./game.ts";
import type { Range } from "./range.ts";
import type { StageId } from "./cores.ts";
import { sizes, gap } from "./lane.ts";
import { Truck, sweep } from "./district.ts";
import { strong } from "./grid.ts";

type Box = number[];
export const X = 400;
const B = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => [X + x, y, z, w, h, d];
const frame = (w: number, n: number, s: number, h: number) => [
  B(-w / 2 - 0.5, 0, (n + s) / 2, 1, h, s - n),
  B(w / 2 + 0.5, 0, (n + s) / 2, 1, h, s - n),
  B(0, 0, n - 0.5, w + 2, h, 1),
  B(0, 0, s + 0.5, w + 2, h, 1),
];
export const labGate = B(0, 0, 6.5, 0.86, 0.18, 0.07),
  pipeGate = B(0, 0, 4.9, 0.9, 0.18, 0.08);
export const pipeGlass = [
  B(0, 0.18, -2, 1.05, 0.045, 14),
  B(0, 0.225, 4.8, 1.05, 4, 0.2),
  B(0, 0.225, -8.7, 1.05, 3.8, 0.2),
  B(-0.48, 0, -2, 0.08, 0.18, 14),
  ...[
    [2.5, 5],
    [-2.25, 3.5],
    [-7, 4],
  ].map(([z, d]) => B(0.48, 0, z, 0.08, 0.18, d)),
  ...[0, -4.5].flatMap((z) => [
    B(0.85, 0, z, 0.08, 0.18, 1),
    B(0.65, 0.18, z, 0.5, 0.045, 1),
    ...[-1, 1].map((i) => B(0.65, 0, z + i * 0.49, 0.5, 0.18, 0.04)),
  ]),
];
export const labWalls = [
  ...frame(18, -19, 17, 5),
  B(0, 5, -1, 20, 0.3, 38),
  B(0, 0.18, 5, 3.6, 0.06, 3.6),
  ...[-1, 1].flatMap((s) => [
    B(s * 1.12, 0, 5, 1.38, 0.18, 3.6),
    B(s * 5.4, 0, 5, 7.2, 5, 0.16),
  ]),
  B(0, 0.24, 3.45, 3.6, 4.76, 0.06),
  B(2, 0, 1, 0.7, 1.35, 0.7),
];
export const ironWalls = [
  ...frame(32, -46, 18, 5),
  B(0, 4.6, 13.5, 32, 0.3, 10),
  B(-1.25, 0, 11.35, 1.7, 0.72, 0.5),
  B(0, 0, 9.2, 12, 0.9, 0.12),
];
export const roofWalls = [
  ...frame(36, -50, 17, 4),
  B(1.5, 0, 7, 0.75, 1.3, 0.7),
  ...pipeGlass,
  ...[-1, 1].flatMap((s) => [
    B(s * 9.25, 0, 4.8, 17.5, 1.35, 0.32),
    B(s * 9.25, 0, -8.7, 17.5, 4, 0.5),
    B(s * 10, 0, -14, 1, 5, 11),
    B(s * 11, 0, -36, 5, 3, 2),
  ]),
  B(0, 4, -14, 20, 1, 11),
];
const close = (g: Game, b: Box, r = 2) =>
  Math.hypot(g.x - b[0], g.y, g.z - b[2]) <= r;
export const offsetAt = (t: number) => 2 * Math.sin((t * 2 * Math.PI) / 5);
export const plateZ = 5.12;
export function movingPlate(t: number) {
  const x = offsetAt(t);
  return [
    B(x - 3.45, 0, plateZ, 5.1, 6, 0.18),
    B(x + 3.45, 0, plateZ, 5.1, 6, 0.18),
    B(x, 0, plateZ, 1.8, 1.8, 0.18),
    B(x, 3.8, plateZ, 1.8, 2.2, 0.18),
  ];
}
import { Atlas } from "./atlas.ts";
export class Mission {
  atlas?: Atlas;
  id: StageId;
  checkpoint = false;
  retries = 0;
  failed = false;
  powered = false;
  collected = false;
  collecting = 0;
  shutter = false;
  bridge = 0;
  unlocked = false;
  combat = false;
  cleared = false;
  plate = movingPlate(0);
  lock = B(0, 0, -5.88, 4.2, 5, 0.3);
  truck = new Truck(X - 6, -21);
  clamps = [B(-6, 0, -29, 1.5, 3, 1.5), B(6, 0, -29, 1.5, 3, 1.5)];
  health = [100, 100];
  carrier = B(0, 5, -29, 6, 0.5, 4);
  stand: Box;
  exit: Box;
  fixed: Box[];
  first = B(0, 0.24, 5, 3, 3, 3);
  second = B(0, 0, -7, 3, 3, 3);

  constructor(id: StageId) {
    this.id = id;
    this.stand = this.lab
      ? B(4, 0, -10, 1, 1.1, 1)
      : this.iron
        ? B(0, 0, -26, 1, 1.1, 1)
        : B(0, 0, -43, 1.8, 1.4, 1.8);
    this.exit = this.lab
      ? B(0, 0, -16, 4, 3, 3)
      : this.iron
        ? B(0, 0, -42, 5, 4, 4)
        : B(9, 0, -46, 5, 4, 4);
    this.fixed = [
      ...(this.lab ? labWalls : this.iron ? ironWalls : roofWalls),
      this.stand,
    ];
  }
  get lab() {
    return this.id === "prism_lab";
  }
  get iron() {
    return this.id === "ironworks";
  }
  get sky() {
    return this.id === "skyline_link";
  }
  crate(level: number) {
    const s = sizes[level];
    return this.sky
      ? B(-6, 0, -32, s, s, s)
      : B(0, this.checkpoint ? 0 : 0.24, this.checkpoint ? -7 : 5, s, s, s);
  }
  enter(g: Game, r: Range, checkpoint = false, previous?: Mission) {
    g.mission = this;
    g.stage = 2;
    this.checkpoint = checkpoint;
    if (this.id === "atlas_07") {
      this.atlas = new Atlas();
      this.fixed = [];
      return this.atlas.enter(g, r, checkpoint ? previous?.atlas : undefined);
    }

    this.powered = this.shutter = this.unlocked = checkpoint;
    this.bridge = +checkpoint;
    g.x = X + (checkpoint && this.iron ? 8 : 0);
    g.z = checkpoint ? (this.lab ? 1 : this.iron ? -11 : -13) : 12;
    g.pitch = this.iron && !checkpoint ? -0.34 : this.lab ? 0.115 : 0.225;
    g.level = this.lab && checkpoint ? 2 : 1;
    g.crate = this.crate(g.level);
    if (this.iron)
      for (const s of r.stones) {
        s.home.set(X - 1.8 + s.id * 0.55, 0.83, 11.35);
        s.p.copy(s.home);
      }
  }
  get supports() {
    return this.clamps.filter((_, i) => this.health[i] > 0);
  }
  blocks(g: Game) {
    if (this.atlas) return this.atlas.blocks();
    if (this.lab)
      return [
        ...this.fixed,
        g.crate,
        this.checkpoint ? this.first : this.second,
        ...(this.shutter ? [] : [labGate]),
      ];
    if (this.iron)
      return [
        ...this.fixed,
        ...(this.unlocked ? [] : [...this.plate, this.lock]),
        ...this.supports,
        this.truck.box,
        this.carrier,
      ];
    return [
      ...this.fixed,
      ...(this.powered ? [] : [pipeGate]),
      g.crate,
      ...(this.combat ? [B(0, 0, -19.8, 36, 5, 0.4)] : []),
      ...g.patrol.living.map((b) => b.hull),
    ];
  }
  // Beams are parallel to X. Only the corresponding puzzle crate interrupts the receiver.
  beam(g: Game, i: number) {
    const b =
      i === 0
        ? this.checkpoint
          ? this.first
          : g.crate
        : this.checkpoint
          ? g.crate
          : this.second;
    const y = [1.6, 0.8, 2][i],
      z = i ? -7 : 5;
    return {
      y,
      z,
      end:
        Math.abs(z - b[2]) <= b[5] / 2 && y >= b[1] && y <= b[1] + b[4]
          ? b[0] - b[3] / 2
          : X + 7,
    };
  }
  blocked(g: Game, i: number) {
    return this.beam(g, i).end < X + 7;
  }
  get lowered() {
    return this.carrier[1] <= 0.65;
  }
  ready(g: Game) {
    return (
      this.checkpoint &&
      (this.lab
        ? this.blocked(g, 1) && !this.blocked(g, 2)
        : this.iron
          ? this.lowered
          : this.cleared)
    );
  }
  nearSwitch(g: Game) {
    return (
      (!this.checkpoint &&
        this.lab &&
        close(g, labWalls[labWalls.length - 1]) &&
        g.z < 3) ||
      (this.sky && !this.powered && close(g, roofWalls[4]))
    );
  }
  atControl(g: Game) {
    return this.nearSwitch(g) || close(g, this.stand);
  }
  use(g: Game) {
    if (this.atlas) return this.atlas.use(g);
    if (g.shift || g.attack || this.collecting || this.failed) return true;
    if (!this.atControl(g)) return false;
    if (g.form !== 1) {
      g.note("human");
      return true;
    }
    if (this.nearSwitch(g)) {
      if (this.lab) {
        this.first = g.crate;
        this.checkpoint = this.shutter = true;
        g.level = 2;
        g.crate = this.crate(2);
        g.note("saved");
      } else this.powered = true;
      g.events.push("open");
    } else if (!this.collected && this.ready(g)) {
      this.collected = true;
      this.collecting = 1;
      g.events.push("complete");
      g.ttl = 0;
    } else g.note(this.goal(g));
    return true;
  }
  goal(g: Game) {
    if (this.collected) return "liftExit";
    if (this.lab)
      return !this.checkpoint
        ? this.shutter
          ? g.z < 3
            ? "keepOn"
            : "crawl"
          : "raiseBox"
        : this.ready(g)
          ? "collect"
          : g.level === 2
            ? "lowerBox"
            : "raiseOne";
    if (this.iron)
      return !this.unlocked
        ? "throwGap"
        : !this.checkpoint
          ? this.bridge < 1
            ? "bridge"
            : "crossBridge"
          : this.supports.length
            ? "clamps"
            : this.lowered
              ? "collect"
              : "standBack";
    return !this.powered
      ? "powerOn"
      : !this.checkpoint
        ? "pipe"
        : this.cleared
          ? "collect"
          : this.combat
            ? "defend"
            : "lineUp";
  }
  supported(x: number, z: number) {
    if (this.atlas) return true;
    if (this.lab) return true;
    if (this.iron)
      return (
        z >= 9 || z <= -8 || (this.bridge === 1 && Math.abs(x - X - 8) <= 2)
      );
    return (
      z >= 4 ||
      z <= -8 ||
      Math.abs(x - X) <= 0.52 ||
      (x > X && x < X + 0.9 && (Math.abs(z) < 0.5 || Math.abs(z + 4.5) < 0.5))
    );
  }
  wind(g: Game) {
    if (this.atlas) return this.atlas.wind(g);
    if (!this.sky || g.form !== 0 || g.y > 0.18 || g.x > X + 0.44) return 0;
    return Math.abs(g.z - 2) < 1.2 || Math.abs(g.z + 2.3) < 1.2
      ? strong(g.time)
        ? g.buffs.wind
        : 0.18
      : 0;
  }
  strike(g: Game) {
    if (this.atlas) return this.atlas.strike(g);
    if (!this.iron || !this.checkpoint || g.form !== 2) return;
    const dir = new V(-Math.sin(g.yaw), 0, -Math.cos(g.yaw));
    const { target } = sweep(
      [g.x, g.y + 1.3, g.z, 0.3, 0.3, 0.3],
      dir,
      this.blocks(g),
      6,
    );
    if (target === this.truck.box && !this.truck.v.lengthSq()) {
      g.contact("truck", { x: target[0], y: 1, z: target[2] }, "truck");
      this.truck.launch(dir, "punch" + g.time);
      g.events.push("tires");
    } else this.damage(g, target, 100);
  }
  damage(g: Game, b: unknown, n: number) {
    const i = this.clamps.findIndex((c) => c === b);
    if (i < 0 || !this.health[i] || !n) return;
    this.health[i] = Math.max(0, this.health[i] - n);
    g.events.push("crash");
    g.chain.burst(new V(this.clamps[i][0], 1, -29), "metal", 8);
  }
  impact(g: Game, b: unknown, large: boolean, through: boolean, speed: number) {
    if (this.atlas) {
      if (large && b === this.atlas.pin) this.atlas.kneel(g, "rock");
      return;
    }
    if (!this.iron) return;
    if (this.checkpoint && large)
      this.damage(g, b, speed >= 8 ? 100 : speed >= 4 ? 40 : 0);
    if (this.unlocked) return;
    if (b === this.lock && large && through) {
      this.unlocked = true;
      g.events.push("armor");
      g.note("bridge");
    } else
      g.note(
        this.plate.includes(b as Box)
          ? "steelHit"
          : through && !large
            ? "lateGap"
            : "earlyGap",
      );
  }
  drive(g: Game, dt: number) {
    const t = this.truck,
      v = t.v,
      b = t.box;
    if (!v.lengthSq()) return;
    v.y -= 18 * dt;
    if (b[1] + v.y * dt <= 0) {
      b[1] = v.y = 0;
      v.setLength(Math.max(0, v.length() - 7 * dt));
    }
    if (!v.lengthSq()) return;
    const { target, d, normal } = sweep(
      b,
      v,
      this.blocks(g).filter((o) => o !== b && !t.hits.has(o)),
      v.length() * dt,
    );
    const step = Math.max(0, d - 0.00001) / v.length();
    b[0] += step * v.x;
    b[1] += step * v.y;
    b[2] += step * v.z;
    if (!target) return;
    t.hits.add(target);
    const speed = Math.max(0, -normal.dot(v));
    this.damage(g, target, speed >= 8 ? 100 : speed >= 4 ? 40 : 0);
    if (this.clamps.includes(target) && !this.supports.includes(target))
      v.multiplyScalar(0.45);
    else {
      v.setScalar(0);
      b[1] = 0;
    }
  }
  tick(g: Game, dt: number) {
    if (this.atlas) return this.atlas.tick(g, dt);
    if (this.failed || g.stage === 3) return;
    if (g.y < -0.4) {
      this.failed = true;
      return;
    }
    if (this.lab)
      this.shutter =
        this.checkpoint ||
        this.blocked(g, 0) ||
        (this.shutter && gap(new V(g.x, g.y, g.z), labGate) < g.body.r + 0.005);
    if (this.iron) {
      if (!this.unlocked) this.plate = movingPlate(g.time);
      else this.bridge = Math.min(1, this.bridge + dt * 0.8);
      if (
        !this.checkpoint &&
        g.y === 0 &&
        this.bridge === 1 &&
        g.z <= -9 &&
        Math.abs(g.x - X - 8) < 2.5
      ) {
        this.checkpoint = true;
        g.note("saved");
        g.events.push("open");
      }
      this.drive(g, dt);
      if (
        !this.supports.length &&
        Math.abs(g.x - X) < 3 + g.body.r &&
        Math.abs(g.z + 29) < 2 + g.body.r
      )
        g.note("standBack");
      else if (!this.supports.length)
        this.carrier[1] = Math.max(0.65, this.carrier[1] - dt * 1.8);
    }
    if (this.sky) {
      if (
        this.powered &&
        !this.checkpoint &&
        g.z <= -9.1 &&
        g.form === 0 &&
        Math.abs(g.x - X) < 0.6 &&
        g.y === 0
      ) {
        this.checkpoint = true;
        g.note("saved");
        g.events.push("open");
      }
      if (this.checkpoint && !this.combat && !this.cleared && g.z < -21) {
        if (g.form !== 1 || g.shift) {
          g.z = -21;
          g.note("human");
        } else {
          this.combat = true;
          g.patrol.rooftop(g);
        }
      }
      if (this.combat && g.patrol.mode === "win") {
        this.combat = false;
        this.cleared = true;
        g.patrol.mode = "idle";
        g.events.push("open");
      }
      if (this.combat && g.patrol.mode === "loss") this.failed = true;
    }
    this.collecting = Math.max(0, this.collecting - dt);
    if (close(g, this.exit, 2.1) && g.y === 0) {
      if (this.collected && !this.collecting) {
        g.stage = 3;
        g.events.push("win");
      } else if (!this.collected) g.note(this.goal(g));
    }
  }
}
