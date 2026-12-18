import { Vector3 as V } from "three";
import type { Game, Contact } from "./game.ts";
import type { Range } from "./range.ts";
import { barrier } from "./patrol.ts";
import { phase, beams } from "./grid.ts";
import { Mixer, type Mix, type Pos } from "./mixer.ts";
import type { Surface, Style } from "./score.ts";

const alerts: Record<string, string> = {
  denied: "denied",
  trip: "trip",
  warning: "warning",
  laser: "laser",
  go: "go",
  ready: "ready",
  open: "open",
  pick: "pick",
  alarm: "alarm",
  scan: "A",
  charge: "warning",
  sweep: "alarm",
  stomp: "warning",
  cut: "cut",
  win: "win",
  complete: "win",
  chainWin: "win",
  wound: "trip",
  creak: "warning",
  scrape: "warning",
  block: "denied",
  boot: "open",
};
const fx: Record<string, string> = {
  swing: "swing",
  rush: "rush",
  slam: "titan",
  burst: "burst",
  pulse: "pulse",
  break: "shatter",
  armor: "shatter",
  collapse: "collapse",
  crash: "heavy",
  wreck: "cut",
  tires: "hinge",
  upSuit: "grow",
  downSuit: "shrink",
  upBox: "grow",
  downBox: "shrink",
  grow: "grow",
};
const foot = ["micro", "boot", "titan"];
function ground(g: Game): Surface {
  if ((g.mission?.sky && g.form === 0) || g.mission?.lab) return "glass";
  if (
    g.mission?.iron ||
    g.mission?.atlas ||
    g.patrol.grid?.inside(g) ||
    g.y > 0.01 ||
    Math.abs(g.z) < 1.2
  )
    return "steel";
  if (
    (Math.abs(g.x - 15) < 2.4 && Math.abs(g.z - 6) < 2.65) ||
    Math.hypot(g.x, g.z - 21) < 3
  )
    return "rubber";
  return "concrete";
}
export class Director {
  private recent = new Set<string>();
  private state = new Map<string, unknown>();
  private shadow = new Map<string, boolean>();
  private occlusion = 0;
  private intensity = 0;
  private hold = 0;
  private end = 0;
  private ending = false;
  private attempt = -1;
  private ready = -1;
  private lastLow = -1;
  private chain = -1;
  constructor(readonly mix: Mixer) {}
  reset() {
    this.mix.clear();
    this.state.clear();
    this.shadow.clear();
    this.recent.clear();
    this.attempt = this.ready = this.lastLow = this.chain = -1;
    this.intensity = this.end = this.occlusion = this.hold = 0;
    this.ending = false;
  }
  private changed(key: string, value: unknown) {
    if (this.state.get(key) === value) return false;
    this.state.set(key, value);
    return true;
  }
  private cue(name: string, key = name) {
    this.mix.play(name, key, undefined, 0.46, "steel", true);
  }
  private contact(g: Game, h: Contact) {
    const id = h.attempt + "/" + h.attack + "/" + h.target;
    if (this.recent.has(id)) return;
    this.recent.add(id);
    if (this.recent.size > 128)
      this.recent.delete(this.recent.values().next().value!);
    const thrown = h.attack.startsWith("throw:"),
      reaction = /^(slam|burst|wave)/.test(h.attack);
    const heavy =
      !reaction &&
      (h.size > 2 || h.attack.startsWith("dash")) &&
      g.time - this.lastLow > 0.07;
    if (heavy) this.lastLow = g.time;
    const kind = heavy ? "heavy" : h.material === "wood" ? "wood" : "hit";
    const amp = reaction
      ? 0.18
      : Math.min(0.82, 0.23 + h.speed * 0.026) *
        (thrown && h.size < 1 ? 0.55 : 1);
    this.mix.play(
      kind,
      "contact/" + id,
      h.point,
      amp,
      h.material,
      false,
      heavy ? 5 : 2,
    );
  }
  tick(g: Game, r: Range) {
    const m = g.mission,
      a = m?.atlas,
      p = g.patrol,
      c = g.chain,
      d = p.district,
      b = this.mix;
    if (p.attempt !== this.attempt) {
      if (this.attempt >= 0) {
        b.clear("bot/");
        b.clear("contact/");
        b.clear("prepare");
        this.hold = 0;
      }
      this.attempt = p.attempt;
    }
    if (this.chain !== c.attempt) {
      b.clear("yard/");
      this.chain = c.attempt;
    }
    b.head = new V(g.x, g.y + g.body.h * 0.86, g.z);
    b.yaw = g.yaw;
    if (g.events.includes("slam") || g.events.includes("burst"))
      this.lastLow = g.time;
    for (const h of g.contacts) this.contact(g, h);
    for (const e of g.events) {
      if (e === "step" || e === "foot" || e === "landSuit") {
        const side = Math.floor(g.stride / Math.PI) % 2 ? 1 : -1;
        b.play(
          foot[g.form],
          e,
          new V(
            g.x + Math.cos(g.face) * side * g.body.r,
            g.y,
            g.z - Math.sin(g.face) * side * g.body.r,
          ),
          [0.15, 0.27, 0.77][g.form] * (e === "landSuit" ? 1.32 : 1),
          ground(g),
        );
      } else if (e === "grow" && a?.mode === "shrink") b.play("shrink");
      else if (e === "crash" && a?.mode === "kneel") {
        if (a.methods.at(-1) === "q") b.play("vent");
      } else if (e === "metal" && a?.mode === "shield") b.play("power");
      else if (e === "open" && !m && !p.active && g.stage === 1)
        b.play("power");
      else if (
        e === "metal" &&
        g.contacts.some((h) => h.target === "A1" || h.target === "A2")
      ) {
        const broken = d?.parts.slice(1, 3).filter((v) => !v.hp).length;
        if (broken === 2 && this.changed("pillars", p.attempt))
          b.play("shatter", "pillar", new V(45, 2, -27), 0.42, "concrete");
      } else if (e === "collapse") {
        const f =
          d?.tower.phase === "down" && this.state.get("tower") !== "down";
        b.play(
          "collapse",
          "collapse",
          f ? new V(70, 0, -25 + 6 * d!.tower.dir) : new V(41, 0, -27),
          0.87,
          "steel",
          false,
          5,
        );
      } else if (e === "win" && a) {
        b.clear();
        this.ending = true;
        b.play("collapse", "final", undefined, 0.88);
      } else if (alerts[e]) this.cue(alerts[e], e);
      else if (fx[e])
        b.play(
          fx[e],
          e,
          e === "grow" && !a ? r.pulse : undefined,
          e === "slam" || e === "burst" ? 0.72 : 0.43,
          e === "tires" ? "truck" : "steel",
        );
    }
    if (d) this.state.set("tower", d.tower.phase);
    // Cluster the first floor strike of nearby fragments by material.
    for (const f of c.debris) {
      if (
        f.life <= f.age ||
        f.p.y !== 0.04 ||
        f.v.y < 0.9 ||
        f.kind === "spark" ||
        f.p.distanceTo(b.head as V) > 18
      )
        continue;
      const key = "yard/scrap/" + f.kind;
      if (g.time - Number(this.state.get(key) ?? -1) < 0.17) continue;
      this.state.set(key, g.time);
      b.play(
        "hit",
        key,
        f.p,
        0.115,
        f.kind === "wood" ? "wood" : "steel",
        false,
        0,
      );
    }
    for (const e of c.events) {
      if (e === "chainWin") {
        this.cue("win", e);
        continue;
      }
      const hit = c.history
        .slice()
        .reverse()
        .find((x) => x.id === e);
      if (e === "scratch" && c.history.at(-1)?.cause !== "drum") continue;
      b.play(
        e === "lock"
          ? "shatter"
          : e === "A" || e === "B"
            ? "wood"
            : e === "land"
              ? "heavy"
              : "hit",
        "yard/" + e,
        hit?.point ?? c.drum,
        0.78,
      );
    }
    const current = r.current(g);
    if (
      current?.through &&
      r.cells &&
      current.serial !== this.ready &&
      r.clearSpace(g, current.p)
    ) {
      this.ready = current.serial;
      this.cue("ready");
    }
    if (m?.lab)
      for (const i of [1, 2]) {
        const key = i === 1 ? "A" : "B",
          blocked = m.blocked(g, i);
        if (this.state.has(key) && this.changed(key, blocked)) this.cue(key);
        else this.state.set(key, blocked);
      }
    if (p.grid) {
      if (this.changed("circuit", p.circuit) && !p.circuit)
        this.cue("open", "restore");
      beams.forEach((x, i) => {
        const v = phase(p.time, i);
        if (
          this.changed("beam" + i, v) &&
          Math.abs(g.x - x) < 1.65 &&
          Math.abs(g.z + 14) < 0.31
        )
          this.cue(v, "beam" + i);
      });
    }
    if (a) {
      if (this.changed("mode", a.mode)) {
        if (a.mode === "inside") this.state.delete("curtain");
        b.clear("clock");
        b.clear("pad/");
        switch (a.mode) {
          case "armor":
            b.play("titan", "kneel", new V(405, 0, 3), 0.73);
            this.cue("ready", "vulnerable");
            break;
          case "open":
            b.play("power", "ramp");
            break;
          case "return":
            b.play("vent");
            break;
          case "core":
            if (a.plates === 0) this.cue("ready", "core");
            break;
          case "exit":
          case "vent":
            this.state.delete("clock");
            break;
        }
      }
      if (
        this.changed("plates", a.plates) &&
        g.events.includes("metal") &&
        a.plates === 1
      )
        b.play("shatter", "plate");
      if (a.mode === "inside") {
        if (this.changed("curtain", a.laser)) this.cue(a.laser, "curtain");
        if (
          a.cooling > 0 &&
          a.cooling <= 10 &&
          this.changed("clock", Math.ceil(a.cooling))
        )
          this.cue("clock");
      }
      if (
        this.changed("last", a.move === "charge" && a.left < 0.32) &&
        a.move === "charge" &&
        a.left < 0.32
      )
        this.cue("alarm", "preFire");
    }
    const active = p.active && p.living.some((o) => o.state === "TRACK");
    if (active) this.hold = g.time + 2;
    const next = a
      ? a.tunnel
        ? a.mode === "inside" && a.cooling <= 10
          ? 2
          : 0
        : a.small
          ? 1
          : 2
      : !p.active || !p.living.length
        ? 0
        : active || g.time < this.hold
          ? 2
          : p.living.some((o) => o.state !== "PATROL")
            ? 1
            : 0;
    if (this.intensity && next === 0 && !a && !p.living.length)
      b.play("win", "resolve");
    this.intensity = next;
  }
  // Reconcile sustained voices once per displayed frame. No future weapon events are scheduled.
  frame(g: Game, r: Range, dt: number, run: boolean) {
    const b = this.mix,
      m = g.mission,
      a = m?.atlas,
      p = g.patrol,
      c = g.chain,
      d = p.district;
    if (!run) {
      if (this.ending) {
        const prev = this.end;
        this.end += dt;
        if (this.end > 1.3) b.sustain("surf", "sea", 0.38);
        for (const [i, t] of [2, 3, 4, 5].entries())
          if (prev <= t && this.end > t) b.themeNote(i);
        b.prune();
        if (this.end < 6) return;
      }
      if (!this.ending) b.prune();
      b.music("gate_07", 0);
      return;
    }
    const style: Style = a?.tunnel
      ? "coolant"
      : a?.small || a?.mode === "shrink"
        ? "chase"
        : (m?.id ?? "gate_07");
    b.music(style, this.intensity);
    const eye = new V(g.x, g.y + g.body.h * 0.86, g.z);
    const check = g.time >= this.occlusion;
    if (check) this.occlusion = g.time + 0.15;
    const inside =
      !!p.grid?.inside(g) ||
      (!m && Math.abs(g.z) < 1 && Math.abs(g.x - 9) < 0.42);
    const ambient = (
      key: string,
      sample: string,
      at: V,
      amp: number,
      rate = 1,
    ) => {
      if (check && eye.distanceTo(at) < 38)
        this.shadow.set(
          key,
          barrier(
            eye,
            at,
            g.blocks.filter((x) => x[4] > 1.6 && x[3] + x[5] > 5),
          ) <
            eye.distanceTo(at) - 0.15,
        );
      b.sustain(key, sample, amp, rate, at, inside || this.shadow.get(key));
    };
    if (!m) {
      ambient("dock", "sea", new V(6, 3, -21), 0.57);
      ambient(
        "crane",
        "engine",
        new V(-15, 9, -9),
        0.31,
        0.92 + 0.09 * Math.sin(g.time * 0.5),
      );
      ambient("gust", "wind", new V(16, 3, 14), 0.32);
      if (!g.stage) ambient("door", "electric", new V(0, 1, 1.1), 0.25);
      if (inside) b.sustain("wire", "electric", 0.29, 1.42);
      if (c.mode === "slope" || c.mode === "flat") {
        if (c.speed > 0.02)
          b.sustain(
            "yard/drum",
            "roll",
            Math.min(0.59, c.speed * 0.104),
            0.55 + c.speed * 0.2,
            c.drum,
            false,
            2,
          );
        if (c.omega > 0)
          b.sustain(
            "yard/hinge",
            "chain",
            0.5,
            0.8 + c.omega,
            new V(-38, 3, 6.6),
            false,
            2,
          );
      }
      if (d?.tower.phase === "fall") {
        const [x, y, z] = d.tower.boxes.at(-1)!;
        b.sustain(
          "tower",
          "chain",
          0.64,
          0.64 + d.tower.speed * 0.34,
          new V(x, y, z),
          false,
          2,
        );
      }
    } else if (m.lab) {
      ambient("fan", "wind", new V(396, 4, 1), 0.43);
      b.sustain("lab", "engine", 0.125, 1.22);
    } else if (m.iron) {
      ambient("fire", "furnace", new V(408, 2, -2), 0.66);
      ambient("conveyor", "chain", new V(393, 1, 3), 0.24);
      if (!m.unlocked) {
        const v = Math.cos(g.time * Math.PI * 0.4);
        ambient(
          "motor",
          "engine",
          new V(m.plate[2][0], 1, 5.12),
          0.26,
          0.65 + Math.abs(v) * 1.4,
        );
        if (this.changed("direction", v > 0) && g.time > 0.03)
          b.play("hit", "reverse", new V(400, 1, 5), 0.19);
      }
    } else if (m.sky) {
      ambient("road", "engine", new V(390, -9, g.z - 5), 0.31, 0.76);
      ambient("roof", "wind", new V(407, 1, g.z), 0.49);
    } else if (a) {
      if (a.tunnel)
        b.sustain(
          "pump",
          "pump",
          0.28,
          a.cooling <= 10 && a.mode === "inside" ? 2 : 1,
        );
      else ambient("ocean", "sea", new V(384, 1, 6), 0.59);
      if (a.move === "charge")
        b.sustain(
          "cannon",
          "charge",
          0.4,
          0.68 + 1.85 * (1 - a.left / 2.4),
          undefined,
          false,
          3,
        );
      if (a.shot) b.sustain("shell", "flight", 0.48, 1, a.shot.p, false, 2);
      if (a.mode === "pad")
        b.sustain(
          "pad/timer",
          "electric",
          0.35,
          2.2,
          new V(a.x, 1, a.z),
          false,
          3,
        );
      if (a.mode === "core")
        b.sustain("heart", "pump", 0.48, 1.55, new V(400, 8, 4), false, 2);
    }
    const wind = m?.wind(g) || p.grid?.wind(g) || 0;
    if (wind)
      b.sustain(
        "wind",
        "wind",
        Math.abs(wind) > 0.5 ? 0.76 : 0.29,
        Math.abs(wind) > 0.5 ? 1.6 : 0.73,
        eye
          .clone()
          .add(
            p.grid
              ? new V(0, 0, -Math.sign(wind))
              : new V(-Math.sign(wind), 0, 0),
          ),
      );
    if (p.active) {
      for (const o of p.living) {
        if (o.fireAt && !o.disabled && !o.stagger && p.circuit !== "weapons")
          b.sustain(
            "bot/charge" + o.id,
            "charge",
            0.45,
            1.65 - (o.fireAt - p.time),
            o.sensor,
            false,
            3,
          );
        if (p.circuit !== "drive")
          b.sustain(
            "bot/drive" + o.id,
            "engine",
            0.13,
            1 + o.drive * 0.04,
            o.pos,
          );
        if (p.circuit !== "weapons" && !o.disabled)
          b.sustain("bot/gun" + o.id, "electric", 0.14, 1.9, o.sensor);
      }
      p.shots
        .slice(0, 3)
        .forEach((shot, i) =>
          b.sustain("bot/shot" + i, "flight", 0.31, 1, shot.p, false, 2),
        );
      if (p.burst.until)
        b.sustain(
          "prepare",
          "draw",
          0.35,
          1.4 - (p.burst.until - p.time) * 0.17,
          undefined,
          false,
          2,
        );
    }
    if (r.charge !== null)
      b.sustain("hand", "draw", 0.22, 0.72 + r.charge, undefined, false, 2);
    b.prune();
  }
}
export class Sound {
  ctx?: AudioContext;
  director?: Director;
  constructor(readonly settings: Mix) {}
  start() {
    try {
      this.ctx ??= new AudioContext();
      this.director ??= new Director(new Mixer(this.ctx, this.settings));
      if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    } catch {
      /* A subsequent gesture can retry when Web Audio is available. */
    }
  }
  pause() {
    void this.ctx?.suspend().catch(() => {});
  }
  apply() {
    this.director?.mix.apply(this.settings);
  }
}
