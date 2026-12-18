import { Vector3 as V } from "three";
import { barrier } from "./patrol.ts";
import { tuning } from "./combo.ts";
import type { Game } from "./game.ts";
export class Burst {
  unlocked = false;
  used = false;
  until = 0;
  casting = false;
  flash = -10;
  origin = new V();
  ground(g: Game) {
    const p = g.patrol;
    return (
      p.active &&
      (!g.mission?.atlas || g.mission.atlas.mode === "fight") &&
      !p.practice &&
      !p.outside &&
      p.contains(g) &&
      g.form === 0 &&
      g.y === 0 &&
      !g.vy &&
      !p.grid?.inside(g) &&
      !(g.x > 26.49 && g.x < 29.51 && Math.abs(g.z - 17) < 1.51)
    );
  }
  toggle(g: Game) {
    if (
      !this.unlocked ||
      this.used ||
      g.shift ||
      !this.ground(g) ||
      g.patrol.time < g.patrol.warmup
    )
      return;
    this.until = this.until ? 0 : g.patrol.time + 4;
  }
  update(g: Game) {
    if (
      this.until &&
      !this.casting &&
      (!this.ground(g) || g.patrol.time + 1e-7 >= this.until)
    )
      this.until = 0;
  }
  emit(g: Game) {
    if (!this.casting || this.used) return;
    this.casting = false;
    this.until = 0;
    const p = g.patrol;
    if (!p.active || p.outside || !p.contains(g) || g.y !== 0) return;
    if (g.mission?.atlas && g.mission.atlas.mode !== "fight") return;
    this.used = true;
    this.flash = p.time;
    this.origin.set(g.x, g.y, g.z);
    g.mission?.atlas?.burst(g, this.origin);
    const a = p.combo.action("burst"),
      lift = new V(0, tuning.slam.rayHeight, 0);
    for (const b of p.living) {
      if (
        Math.abs(g.y - b.pos.y) > tuning.slam.height ||
        Math.hypot(b.pos.x - g.x, b.pos.z - g.z) > 7
      )
        continue;
      if (
        barrier(
          this.origin.clone().add(lift),
          b.pos.clone().add(lift),
          p.cover,
        ) !== Infinity
      )
        continue;
      p.hurt(b, 40, g, a);
      if (b.hp && a.hits.has(b.id)) {
        p.combo.stagger(b, p);
        b.stagger = p.time + 1.5;
      }
    }
    p.shake = 0.1;
    g.events.push("burst");
  }
}
