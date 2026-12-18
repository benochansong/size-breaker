import type { Game } from "./game.ts";
import type { Range } from "./range.ts";
export const stages = [
  "gate_07",
  "prism_lab",
  "ironworks",
  "skyline_link",
  "atlas_07",
] as const;
export type StageId = (typeof stages)[number];
export const storageKey = "size-breaker.cores";
export const goals = [
  "gate_escape",
  "target_sweep",
  "through_ring",
  "chain_reaction",
  "sentinel_clear",
  "combo_four",
  "district_clear",
  "environment_ko",
  "silent_override",
];
export const skills = ["A1", "A2", "B1", "B2", "C1", "C2"];
export function cost(ids: Set<string>) {
  return [...ids].reduce((n, id) => n + Number(id[1]), 0);
}
export function stats(ids: Set<string>) {
  return {
    capacity: ids.has("A1") ? 3 : 2,
    interval: ids.has("A2") ? 2 : 3,
    detect: ids.has("B1") ? 1.2 : 0.8,
    wind: ids.has("B2") ? 1.32 : 1.65,
    recovery: ids.has("C1") ? 0.2 : 0.35,
    cooldown: ids.has("C2") ? 3 : 4,
  };
}
export function issue(ids: Set<string>, total: number) {
  for (const id of ids) {
    if (!skills.includes(id)) return "unknown";
    if (id[1] === "2" && !ids.has(id[0] + "1")) return "requires";
  }
  return cost(ids) > total ? "shortage" : "";
}
export class Cores {
  completed = new Set<StageId>();
  get repaired() {
    return stages.slice(1, 4).filter((id) => this.completed.has(id)).length;
  }
  open(id: StageId) {
    const n = stages.indexOf(id);
    return n === 0 || this.completed.has(stages[n - 1]);
  }
  get next() {
    return stages.find((id) => this.open(id) && !this.completed.has(id));
  }
  earned = new Set<string>();
  bought = new Set<string>();
  session = false;
  get unlocked() {
    return this.earned.size >= 3;
  }
  get balance() {
    return this.earned.size - cost(this.bought);
  }
  store?: Pick<Storage, "getItem" | "setItem">;
  constructor(store?: Pick<Storage, "getItem" | "setItem">) {
    this.store = store;
    if (!store) return;
    try {
      const raw = store.getItem(storageKey);
      if (raw === null) return;
      const data = JSON.parse(raw);
      if (
        data?.version !== 1 ||
        !Array.isArray(data.earned) ||
        !data.earned.every((id: unknown) => typeof id === "string")
      )
        throw Error();
      if (
        data.completed !== undefined &&
        (!Array.isArray(data.completed) ||
          data.completed.some((x: unknown) => typeof x !== "string"))
      )
        throw Error();
      this.completed = new Set(
        stages.filter((id) => data.completed?.includes(id)),
      );
      this.earned = new Set(goals.filter((id) => data.earned.includes(id)));
      if (
        !Array.isArray(data.bought) ||
        data.bought.some((v: unknown) => typeof v !== "string")
      )
        throw Error();
      const ids = new Set<string>(data.bought);
      if (!issue(ids, this.earned.size)) this.bought = ids;
      if (this.earned.has("gate_escape") && !this.completed.has("gate_07")) {
        this.completed.add("gate_07");
        this.save();
      }
    } catch {
      this.session = true;
    }
  }
  save() {
    if (!this.store || this.session) return;
    try {
      this.store.setItem(
        storageKey,
        JSON.stringify({
          version: 1,
          completed: [...this.completed],
          earned: [...this.earned],
          bought: [...this.bought],
        }),
      );
    } catch {
      this.session = true;
    }
  }
  apply(ids: Set<string>) {
    if (issue(ids, this.earned.size)) return false;
    this.bought = new Set(ids);
    this.save();
    return true;
  }
  record(g: Game, r: Range) {
    const id = g.mission?.id ?? "gate_07";
    const first = g.stage === 3 && this.open(id) && !this.completed.has(id);
    if (first) this.completed.add(id);
    if (g.mission) {
      if (first) this.save();
      return [];
    }
    const p = g.patrol;
    const done: Record<string, boolean> = {
      gate_escape: g.stage === 3,
      target_sweep: r.scored.size === 3,
      through_ring: g.broken,
      chain_reaction: g.chain.won,
      sentinel_clear: p.won,
      // The dock retains the latest combo after the district object is released.
      combo_four: p.mode !== "idle" && !p.district && p.combo.best >= 4,
      district_clear: p.cleared,
      environment_ko: !!p.district?.kills.length,
      silent_override: !!p.grid?.bonus,
    };
    const added = goals.filter((id) => done[id] && !this.earned.has(id));
    if (first || added.length) {
      for (const id of added) this.earned.add(id);
      this.save();
    }
    return added;
  }
}

export const bench = [3.8, 0, 13.8, 1.2, 1.45, 0.7];
export function available(g: Game, r: Range) {
  return (
    !g.patrol.active &&
    !r.stones.some((s) => s.state === "flight") &&
    ["locked", "stopped"].includes(g.chain.mode) &&
    !g.patrol.district?.trucks.some((t) => t.v.lengthSq()) &&
    ![g.patrol.district?.awning, g.patrol.district?.tower].some(
      (f) => f?.phase === "fall" || f?.phase === "warn",
    )
  );
}
