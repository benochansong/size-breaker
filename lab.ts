import { hud } from "./interface.ts";
import {
  goals,
  skills,
  cost,
  stats,
  issue,
  bench,
  available,
} from "./cores.ts";
import { Vector3 as V, RingGeometry, DoubleSide } from "three";
import {
  group,
  scene,
  box,
  cyan,
  ink,
  steel,
  label,
  arms,
  mesh,
} from "./world.ts";
import { dismiss, openLayer } from "./interface.ts";
import { forms, type Game } from "./game.ts";
import type { Range } from "./range.ts";

const names = [
  ["Gate 07 · Escape", "07번 탈출 패드 도착"],
  ["Range · Hit all three targets", "투척장 · 표적 3개 명중"],
  ["Range · Through the ring", "투척장 · 고리 너머 장갑판 파괴"],
  ["West dock · Chain reaction", "서쪽 하역장 · 연쇄 파괴"],
  ["East dock · Patrol victory", "동쪽 하역장 · 경비 실전 승리"],
  ["Patrol or practice · Combo ×4", "경비 실전 또는 연습 · 4연속"],
  ["District · Extract", "방파제 거리 · 회수 성공"],
  ["District · Environmental kill", "방파제 거리 · 환경 처치"],
  [
    "Relay · Both lasers, silent override",
    "제어기 · 광막 2개 무경보 통과 후 차단",
  ],
];
const nodes = [
  ["Extra cell", "확장 셀", "Glove capacity", "장갑 최대 충전", "2", "3"],
  ["Fast recharge", "고속 충전", "Time per cell", "한 칸 회복", "3s", "2s"],
  [
    "Quiet suit",
    "저소음 슈트",
    "Exposed MICRO detection",
    "노출된 초소형 감지",
    "0.8s",
    "1.2s",
  ],
  [
    "Wind resistance",
    "바람 저항",
    "Strong wind only (−20%)",
    "강풍 외력만 20% 감소",
    "1.65 m/s",
    "1.32 m/s",
  ],
  [
    "Quick landing",
    "빠른 착지 회복",
    "Recovery after slam",
    "내려찍기 후 회복",
    "0.35s",
    "0.20s",
  ],
  ["Aftershock", "충격 재사용", "Slam cooldown", "내려찍기 재사용", "4s", "3s"],
];
const $ = (id: string) => document.getElementById(id)!;
const table = group(scene, bench[0], 0, bench[2]);
box(table, ink, 0, 0.63, 0, 1.2, 1.26, 0.7);
box(table, cyan, 0, 1.28, 0, 1.2, 0.04, 0.7, true);
box(table, steel, 0, 1.38, 0, 1.2, 0.14, 0.7);
for (const side of [-1, 1]) {
  label(
    table,
    "⬡  CORE LAB",
    0,
    1.78,
    0.36 * side,
    2,
    0.41,
    "#60ffee",
  ).rotation.y = side < 0 ? Math.PI : 0;
  for (let j = -1; j <= 1; j++)
    box(
      table,
      cyan,
      j * 0.25,
      0.72,
      side * 0.355,
      0.08,
      0.44,
      0.02,
      true,
    ).rotation.z = -0.3;
}
export function nearLab(g: Game, look: V) {
  const v = new V(bench[0] - g.x, -0.2 - g.y, bench[2] - g.z);
  return (
    !g.patrol.active &&
    !g.attack &&
    !g.shift &&
    g.form === 1 &&
    v.length() < 2 &&
    v.normalize().dot(look) > 0.78
  );
}
const ripple = mesh(
  scene,
  new RingGeometry(0.985, 1, 100),
  cyan,
  0,
  0,
  0,
  true,
);
ripple.rotation.x = -Math.PI / 2;
ripple.material.side = DoubleSide;
const cuffs = arms.flatMap((a) =>
  [0.21, 0.27].map((r) => {
    const o = mesh(
      a,
      new RingGeometry(r - 0.024, r, 36),
      cyan,
      0,
      -0.63,
      0,
      true,
    );
    o.material.side = DoubleSide;
    return o;
  }),
);
import { trimWave } from "./effects.ts";
export function burstHud(g: Game, ko: boolean) {
  const p = g.patrol,
    b = p.burst,
    prep = !!b.until,
    age = p.time - b.flash;
  const room = prep && g.fits(g.x, g.y, g.z, forms[2]);
  ripple.visible = p.active && age >= 0 && age < 0.42 && b.used;
  ripple.position.copy(
    prep ? new V(g.x, g.y + 0.025, g.z) : b.origin.clone().setY(0.04),
  );
  ripple.scale.setScalar(prep ? 7 : (7 * age) / 0.42);
  if (ripple.visible) trimWave(ripple, g, ripple.scale.x);
  ripple.material.color.setHex(prep && !room ? 0xff6045 : cyan);
  for (const o of cuffs) {
    o.visible = prep;
    o.rotation.y = p.time * 5;
  }
  const tr = (e: string, k: string) => (ko ? k : e);
  $("burst").hidden =
    !p.active ||
    p.practice ||
    !!p.outside ||
    !!p.grid?.inside(g) ||
    (!!g.mission?.atlas && g.mission.atlas.mode !== "fight");
  hud(
    "burst",
    tr("SIZE BURST", "크기 폭발") +
      "  /  " +
      (!b.unlocked
        ? g.cores.unlocked
          ? tr("Next battle", "다음 전투부터")
          : tr("Locked", "잠김") + " " + g.cores.earned.size + "/3"
        : b.used
          ? tr("Used", "사용 완료")
          : prep
            ? (room ? "✓ 3" : tr("× No space", "× 공간 부족")) +
              " · " +
              Math.max(0, b.until - p.time).toFixed(1) +
              "s"
            : tr("Ready · 1 → G → 3", "준비 가능 · 1 → G → 3")),
  );
}
let close: () => void;
export function cancelLab() {
  close?.();
}
export function openLab(
  g: Game,
  r: Range,
  ko: boolean,
  readonly: boolean,
  finish: () => void,
  switchLanguage: () => void,
) {
  const c = g.cores,
    el = $("lab");
  const tr = (e: string, k: string) => (ko ? k : e);
  let lang = +ko,
    detail = "",
    tab = 0,
    draft = new Set(c.bought),
    msg = "";
  const locked = readonly || !available(g, r);
  close = () => {
    dismiss();
    finish();
  };
  const button = (
    key: string,
    title: string,
    active = false,
    disabled = false,
  ) =>
    '<button data-op="' +
    key +
    '" class="' +
    (active ? "on" : "") +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    title +
    "</button>";
  function render() {
    const total = c.earned.size,
      remaining = total - cost(draft);
    let body = "";
    if (tab === 1)
      body = goals
        .map(
          (id, i) =>
            '<div class="goal ' +
            (c.earned.has(id) ? "on" : "") +
            '">' +
            (c.earned.has(id) ? "✓" : "○") +
            " 0" +
            (i + 1) +
            "　" +
            names[i][lang] +
            "</div>",
        )
        .join("");
    else
      body = [
        ["CONTROL", "장갑 제어"],
        ["INFILTRATION", "초소형 잠입"],
        ["IMPACT", "거대 전투"],
      ]
        .map((branch, j) => {
          let html = "<article><h3>" + branch[lang] + "</h3>";
          for (let i = 2 * j; i < 2 * j + 2; i++) {
            const id = skills[i],
              n = nodes[i],
              on = draft.has(id),
              had = c.bought.has(id);
            const status =
              on && i % 2 === 0 && draft.has(skills[i + 1])
                ? tr("Refund tier 2 first", "2단계부터 환불")
                : on
                  ? had
                    ? tr("Owned · Refund", "구매함 · 환불")
                    : tr("Selected · Undo", "선택함 · 취소")
                  : i % 2 && !draft.has(skills[i - 1])
                    ? tr("Requires ", "선행 ") + skills[i - 1]
                    : remaining < Number(id[1])
                      ? tr("Need cores", "코어 부족")
                      : tr("Select", "선택");
            html += button(
              id,
              "<small>" +
                id +
                "　⬡ " +
                id[1] +
                (i % 2 ? "　" + skills[i - 1] + " → " + id : "") +
                "</small><b>" +
                n[lang] +
                "</b>" +
                n[lang + 2] +
                "<br>" +
                (locked || (had && on)
                  ? n[had ? 5 : 4]
                  : n[had ? 5 : 4] + " → " + n[had ? 4 : 5]) +
                "<em>" +
                (locked ? (on ? "✓" : "—") : status) +
                "</em>",
              on,
              locked,
            );
          }
          return html + "</article>";
        })
        .join("");
    el.innerHTML =
      '<div class="labPanel"><div class="labHead"><strong>⬡ ' +
      tr("CORE LAB", "코어 연구실") +
      "</strong><span>" +
      tr("Available", "사용 가능") +
      " " +
      c.balance +
      " → " +
      remaining +
      "　/　" +
      tr("Earned", "획득") +
      " " +
      total +
      "/9</span>" +
      button("english", (!ko ? "✓ " : "") + "English") +
      button("korean", (ko ? "✓ " : "") + "한국어") +
      "</div><p>" +
      tr("SIZE BURST", "크기 폭발") +
      " · " +
      (c.unlocked
        ? tr("Unlocked", "해금 완료")
        : tr(
            "Complete " + (3 - total) + " more objectives",
            "목표 " + (3 - total) + "개 더 달성",
          )) +
      "　1 → G → 3 · " +
      tr(
        "3 objectives permanently unlock this skill",
        "목표 3개로 영구 해금 · 잔액 무관",
      ) +
      "</p>" +
      button("tree", tr("Skills", "기술"), !tab) +
      button("goals", tr("Objectives", "목표"), !!tab) +
      '<div class="labGrid">' +
      body +
      '</div><p class="labNote">' +
      (locked
        ? tr("Read only", "읽기 전용")
        : msg ||
          tr("Draft", "미리보기") +
            "　" +
            ([...draft].join(" + ") || "—") +
            "　" +
            tr("Refund", "반환") +
            " " +
            cost(new Set([...c.bought].filter((id) => !draft.has(id))))) +
      '</p><div class="labActions">' +
      (detail && tab === 0
        ? '<span class="detail">' +
          detail +
          " · " +
          nodes[skills.indexOf(detail)][lang + 2] +
          "　" +
          nodes[skills.indexOf(detail)][4 + Number(c.bought.has(detail))] +
          " → " +
          nodes[skills.indexOf(detail)][4 + Number(draft.has(detail))] +
          "</span>"
        : "") +
      (locked ? "" : button("reset", tr("Free respec", "전체 재배분"))) +
      button("cancel", tr("Esc · Cancel", "Esc · 취소")) +
      (locked ? "" : button("apply", tr("Apply", "적용"), true)) +
      "</div></div>";
  }
  el.onclick = (e) => {
    const id = (e.target as HTMLElement).closest("button")?.dataset.op;
    if (!id) return;
    msg = "";
    if (id === "cancel") return close();
    if (id === "english" || id === "korean") {
      if ((id === "korean") === ko) return;
      switchLanguage();
      ko = !ko;
      lang = +ko;
    }
    if (skills.includes(id)) detail = id;
    if (id === "reset") detail = "";
    if (id === "goals" || id === "tree") tab = +(id === "goals");
    else if (!locked) {
      if (id === "apply" && c.apply(draft)) {
        g.buffs = stats(c.bought);
        r.configure(g);
        return close();
      }
      if (id === "reset") {
        draft.clear();
        tab = 0;
      }
      if (skills.includes(id)) {
        const next = new Set(draft),
          removing = next.has(id);
        if (removing) next.delete(id);
        else next.add(id);
        const error = issue(next, c.earned.size);
        if (!error) draft = next;
        else
          msg =
            error === "shortage"
              ? tr("Not enough cores", "코어 부족")
              : removing
                ? tr("Refund tier 2 first", "2단계부터 환불하세요")
                : tr("Select tier 1 first", "1단계를 먼저 선택하세요");
      }
    }
    render();
    el.querySelector<HTMLElement>('[data-op="' + id + '"]')?.focus();
  };
  render();
  openLayer("lab");
}
export function reason(ids: string[], ko: boolean) {
  return ids.map((id) => names[goals.indexOf(id)][+ko]).join(" / ");
}
