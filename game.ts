import { bindings } from "./bindings.ts";
import { entry } from "./district.ts";
import { tuning, floorAt } from "./combo.ts";
import { armor, stand, crateAt } from "./lane.ts";
import { Chain, rig } from "./chain.ts";
import { Patrol, obstacles } from "./patrol.ts";
import type { Surface } from "./score.ts";
import type { Pos } from "./mixer.ts";
export type Contact = {
  attempt: number;
  attack: string;
  target: string;
  point: Pos;
  material: Surface;
  speed: number;
  size: number;
};
export const forms = [
  { h: 0.09, r: 0.022, s: 1.3, j: 0.04, d: 0.24, a: 0.1 },
  { h: 1.8, r: 0.36, s: 5.5, j: 1, d: 4.2, a: 1.8 },
  { h: 10.8, r: 2.1, s: 10, j: 2, d: 16, a: 6 },
];
export const dt = 1 / 120;
export const door = [0, 0, 0, 12, 14, 2];
export const cargo = [
  [-17, 0, 9, 8, 3, 3],
  [17, 0, 18, 8, 3, 3],
  [-16, 0, -12, 8, 3, 3],
  [17, 0, -18, 8, 6, 3],
  [-17, 0, -23, 8, 3, 3],
];
export const lift = [15, 0, 6, 2, 2.8, 4];
export const consoleBox = [9, 0, -4, 0.84, 1.5, 0.68];
export const walls = [
  [-14, 0, 0, 16, 16, 2],
  [7.3, 0, 0, 2.6, 16, 2],
  [15.7, 0, 0, 12.6, 16, 2],
  [9, 0.18, 0, 0.8, 15.82, 2],
  [0, 14, 0, 12, 2, 2],
  ...[-1, 1].flatMap((i) => [
    i === -1 ? [-23, 0, -14.5, 2, 16, 31] : [23, 0, -14.5, 2, 16, 31],
    [0, 0, i * 29, 44, 16, 2],
  ]),
  [38, 0, 0, 32, 16, 2],
  [55, 0, 14, 2, 16, 30],
  [38, 0, 29, 32, 16, 2],
  [-32, 0, 0, 20, 16, 2],
  [-43, 0, 14, 2, 16, 30],
  [-32, 0, 29, 20, 16, 2],
];
export const cover = [-8, 0, 5.4, 2.8, 1.78, 0.43],
  rack = [-6.6, 0, 15.7, 1.86, 0.72, 0.56];
export const solids = [
  [-4.35, 0, 14.3, 2, 0.56, 0.36],
  cover,
  rack,
  ...walls,
  ...obstacles,
  ...cargo,
  lift,
  consoleBox,
];
export const clamp = (n: number, l: number, h: number) =>
  Math.max(l, Math.min(n, h));
import { Cores, stats, bench } from "./cores.ts";
import type { Mission } from "./mission.ts";
export class Game {
  mission?: Mission;
  cores: Cores;
  buffs: ReturnType<typeof stats>;
  constructor(cores = new Cores()) {
    this.cores = cores;
    this.buffs = stats(cores.bought);
  }
  x = 0;
  y = 0;
  z = 16;
  vy = 0;
  yaw = 0;
  pitch = -0.065;
  face = 0;
  form = 1;
  target = 1;
  shift = 0;
  changes = 0;
  stage = 0;
  passed = false;
  hits = 0;
  time = 0;
  freeze = 0;
  attack = 0;
  stride = 0;
  moving = false;
  msg = "";
  ttl = 0;
  events: string[] = [];
  swingId = 0;
  contacts: Contact[] = [];
  contact(
    target: string,
    point: Pos,
    material: Surface,
    attack = "fist:" + this.swingId,
    speed = forms[this.form].a / 0.22,
    size = this.body.h,
    attempt = this.patrol.attempt,
  ) {
    this.contacts.push({
      attempt,
      attack,
      target,
      point: { x: point.x, y: point.y, z: point.z },
      material,
      speed,
      size,
    });
  }
  get body() {
    let a = forms[this.form],
      b = forms[this.target],
      t = this.shift / 0.3;
    t = t * t * (3 - 2 * t);
    return {
      h: a.h + (b.h - a.h) * t,
      r: a.r + (b.r - a.r) * t,
      d: a.d + (b.d - a.d) * t,
    };
  }
  chain = new Chain();
  patrol = new Patrol();
  level = 2;
  crate = crateAt(2);
  broken = false;
  get blocks(): number[][] {
    if (this.mission) return this.mission.blocks(this);
    if (this.patrol.district) return this.patrol.blocks;
    const blocks = [
      ...solids,
      bench,
      this.crate,
      stand,
      ...this.chain.blocks,
      ...this.patrol.blocks,
    ];
    if (this.stage === 2) blocks.push(entry);
    if (!this.broken) blocks.push(armor);
    if (this.stage < 2) blocks.push(door);
    return blocks;
  }
  get near() {
    return Math.hypot(this.x - 9, this.z + 4, this.y) <= 2;
  }
  note(key: string) {
    if (["space", "gridSpace", "tight"].includes(key))
      this.events.push("denied");
    this.msg = key;
    this.ttl = 2;
  }
  fits(x: number, y: number, z: number, { h, r } = this.body) {
    const a = this.mission?.atlas;
    if (a && Math.hypot(x - 400, z) > 36 - r) return false;
    // Keep jumpers and all three sizes outside the fenced mechanism.
    if (x - r < rig.side[0] && z - r < rig.rail[2] && z > 0) return false;
    return !this.blocks
      .filter((b) => !a || !a.small || (b !== a.hull && b !== a.device))
      .some(
        ([cx, b, cz, w, H, d]) =>
          y < b + H &&
          y + h > b &&
          Math.max(0, Math.abs(cx - x) - w / 2) ** 2 +
            Math.max(0, Math.abs(cz - z) - d / 2) ** 2 <
            r * r,
      );
  }
  action(key: string) {
    if (
      this.mission?.collecting ||
      this.mission?.failed ||
      this.mission?.atlas?.mode === "vent"
    )
      return;
    const boss = this.mission?.atlas;
    if (
      boss?.tunnel &&
      this.form === 0 &&
      this.z < 6.95 &&
      Math.abs(this.x - 400) < 4 &&
      (key === bindings.size[1] || key === bindings.size[2])
    )
      return this.note("space");
    const c = this.patrol.combo,
      now = this.patrol.time;
    const active = c.enabled(this);
    if (active) {
      if (c.slammed) return;
      if (c.dashLeft) {
        if (key === bindings.jump) c.jumpUntil = now + tuning.dash.jumpBuffer;
        return;
      }
      if (key === "hit" && !this.attack) {
        if (now + 1e-7 < c.recover) return;
        if (c.waiting || c.airShift) {
          if (now + 1e-7 >= c.slamReady) c.queued = true;
          return;
        }
        if (this.form === 2 && c.airborne(this)) {
          c.beginSlam(this);
          return;
        }
      }
      if (c.waiting) return;
    }
    if (this.stage === 3 || this.shift || this.freeze || this.attack) return;
    const burst = this.patrol.burst;
    if (key === bindings.burst) return burst.toggle(this);
    if (key === bindings.size[1] || key === bindings.jump) burst.until = 0;
    const i = bindings.size.indexOf(key);
    if (i >= 0 && i !== this.form) {
      const air = active && i === 2 && this.form === 1 && c.airborne(this);
      if (air && (c.push || (this.vy > 0 && this.y === floorAt(this)))) {
        c.waiting = true;
        return;
      }
      if (!this.fits(this.x, this.y, this.z, forms[i])) {
        c.queued = false;
        return this.note(
          this.patrol.district?.grid.inside(this) ? "gridSpace" : "space",
        );
      }
      c.airShift = air;
      burst.casting =
        !!burst.until && i === 2 && burst.ground(this) && now < burst.until;
      this.target = i;
      this.shift = 0.000001;
      this.events.push("shift");
      this.ttl = 0;
    }
    if (
      key === bindings.jump &&
      !this.vy &&
      (!this.y || !this.fits(this.x, this.y - 0.0001, this.z))
    )
      this.vy = Math.sqrt(2 * 22 * forms[this.form].j);
    if (key === bindings.use && !this.stage) {
      if (!this.near) return this.note("near");
      if (this.form !== 1) return this.note("human");
      this.stage = 1;
      this.events.push("open");
      this.note("open");
    }
    if (key === "hit") {
      this.swingId++;
      this.attack = 0.5;
      this.face = this.yaw;
      this.events.push("swing");
    }
  }
  strike() {
    this.patrol.punch(this, forms[this.form].a);
    if (this.mission) return this.mission.strike(this);
    if (this.form === 2 && this.chain.punch(this, forms[2].a)) return;
    if (this.stage >= 2) return;
    const dx = clamp(this.x, -6, 6) - this.x,
      dz = clamp(this.z, -1, 1) - this.z;
    const dist = Math.hypot(dx, dz);
    if (
      dist > forms[this.form].a ||
      -Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz < 0.65 * dist
    )
      return;
    if (!this.stage || this.form === 2)
      this.contact(
        "gate",
        { x: this.x + dx, y: this.body.h * 0.65, z: this.z + dz },
        "steel",
      );
    if (!this.stage) {
      this.events.push("block");
      return this.note("locked");
    }
    if (this.form !== 2) return this.note("titan");
    this.hits++;
    this.freeze = this.hits === 2 ? 0.115 : 0.045;
    if (this.hits === 2) {
      this.stage = 2;
      this.events.push("break");
      this.ttl = 0;
    } else {
      this.events.push("metal");
      this.note("crack");
    }
  }
  tick(right = 0, forward = 0) {
    if (this.stage === 3) return;
    this.time += dt;
    this.chain.tick(dt, this);
    if (this.mission?.collecting || this.mission?.atlas?.mode === "vent") {
      this.moving = false;
      return;
    }
    this.ttl -= dt;
    if (this.freeze > 0) {
      this.freeze = Math.max(0, this.freeze - dt);
      return;
    }
    this.moving = false;
    const c = this.patrol.combo,
      active = c.enabled(this);
    if (active) {
      c.advancePush(this, dt);
      if (c.dashLeft) {
        c.advanceDash(this, dt);
        return;
      }
      if (c.waiting && !c.push && this.y > floorAt(this)) {
        c.waiting = false;
        this.action(bindings.size[2]);
      }
    }
    if (this.shift) {
      const hold = active && c.airShift && !c.usedHold;
      this.shift += dt;
      if (this.shift >= 0.3) {
        this.shift = 0;
        if (hold) c.usedHold = true;
        if (active && !this.fits(this.x, this.y, this.z, forms[this.target])) {
          this.patrol.burst.casting = false;
          this.target = this.form;
          c.cancelInput();
          c.airShift = false;
          this.note("space");
          return;
        }
        this.events.push(this.target > this.form ? "upSuit" : "downSuit");
        this.form = this.target;
        this.patrol.burst.emit(this);
        this.changes++;
        c.airShift = false;
        if (active && c.queued) c.beginSlam(this);
      }
      // Only the first airborne growth suspends gravity. Other shifts share the ballistic step.
      if (!active || hold || !c.airborne(this)) return;
      right = forward = 0;
    }
    if (active && (c.slammed || c.waiting || c.push)) right = forward = 0;
    if (this.attack) {
      const prev = this.attack;
      this.attack = Math.max(0, prev - dt);
      if (prev > 0.28 && this.attack <= 0.28) this.strike();
      this.face = this.yaw;
    }
    const f = forms[this.form],
      len = Math.hypot(right, forward);
    const angle = this.yaw + Math.atan2(-right, forward);
    const steps = Math.ceil((f.s * dt) / f.r),
      v = (f.s * dt) / steps;
    if (len && !this.attack) this.face = angle;
    const falling = this.vy < -0.3;
    const oldX = this.x,
      oldZ = this.z;
    for (let i = 0; i < steps; i++) {
      const side = this.mission?.wind(this) ?? 0,
        x = this.x - (len ? Math.sin(angle) * v : 0) + (side * dt) / steps,
        wind = this.patrol.district?.grid.wind(this) ?? 0,
        z = this.z - (len ? Math.cos(angle) * v : 0) + (wind * dt) / steps;
      if ((len || side) && this.fits(x, this.y, this.z)) this.x = x;
      if ((len || wind) && this.fits(this.x, this.y, z)) this.z = z;
      const floor = this.mission?.atlas?.floor(this.x, this.z) ?? 0;
      const y = this.y + (this.vy * dt) / steps - 11 * (dt / steps) ** 2;
      this.vy -= (22 * dt) / steps;
      if (
        y <= floor &&
        (!this.mission ||
          (this.y >= 0 && this.mission.supported(this.x, this.z)))
      ) {
        this.y = floor;
        this.vy = 0;
      } else if (this.fits(this.x, y, this.z)) this.y = y;
      else {
        if (this.vy < 0)
          for (const [cx, b, cz, w, H, D] of this.blocks)
            if (
              b + H <= this.y &&
              b + H >= y &&
              Math.max(0, Math.abs(cx - this.x) - w / 2) ** 2 +
                Math.max(0, Math.abs(cz - this.z) - D / 2) ** 2 <
                f.r * f.r
            )
              this.y = b + H;
        this.vy = 0;
      }
    }
    if (active && !this.vy && this.y <= floorAt(this) + 1e-7) c.land(this);
    const travel = Math.hypot(this.x - oldX, this.z - oldZ);
    this.moving = travel > 0;
    if (falling && !this.vy && !this.events.includes("slam"))
      this.events.push("landSuit");
    if (this.moving && !this.vy && !falling && len) {
      const prev = Math.floor(this.stride / Math.PI);
      this.stride += (travel / f.h) * 5;
      if (Math.floor(this.stride / Math.PI) > prev)
        this.events.push(this.form === 2 ? "step" : "foot");
    }
    if (this.z < -1.02) this.passed = true;
    if (
      !this.mission &&
      !this.patrol.active &&
      this.stage === 2 &&
      Math.hypot(this.x, this.z - 21) <= 3 &&
      this.y === 0
    ) {
      this.stage = 3;
      this.events.push("win");
    }
  }
}
