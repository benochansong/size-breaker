import type { Game } from "./game.ts";
import { bindings } from "./bindings.ts";
export { bindings };
const $ = (id: string) => document.getElementById(id)!;
const active = () => document.activeElement as HTMLElement | null;
const focusable = (el: HTMLElement) =>
  Array.from(el.querySelectorAll<HTMLElement>("button:enabled,input")).filter(
    (x) => x.getClientRects().length,
  );
export function layer() {
  return document.querySelector<HTMLElement>(".layer:not([hidden])");
}
let origin: HTMLElement | null = null;
export function openLayer(id: string) {
  origin = active();
  document.querySelector("main")!.inert = true;
  $(id).hidden = false;
  focusable($(id))[0]?.focus();
}
export function dismiss() {
  const current = layer();
  if (current) current.hidden = true;
  document.querySelector("main")!.inert = false;
  origin?.focus();
  origin = null;
}
export function navigate(e: KeyboardEvent) {
  const root = layer();
  if (!root) return false;
  const list = focusable(root),
    ix = list.indexOf(active()!);
  const vertical = e.key === "ArrowDown" || e.key === "ArrowUp";
  if (e.key === "Tab" || (vertical && active()?.tagName !== "INPUT")) {
    e.preventDefault();
    const step = e.shiftKey || e.key === "ArrowUp" ? -1 : 1;
    const item = list[(ix + step + list.length) % list.length];
    item?.focus();
    if (vertical && item?.dataset.stage) item.click();
  }
  return true;
}
type Setting = (k: string, v?: string) => string | null | undefined;
const factors = [90, 100, 115];
export class Preferences {
  tab = 0;
  guide = false;
  scale = 1;
  sensitivity = 100;
  teach = true;
  ko = false;
  constructor(
    private save: Setting,
    private switchLanguage: () => void,
    done: boolean,
  ) {
    this.teach =
      save("tutorial") === "on" || (!done && save("tutorial") !== "off");
    const i = factors.indexOf(Number(save("hudScale")));
    this.scale = i < 0 ? 1 : i;
    const sense = $("sens") as HTMLInputElement;
    sense.value = save("sensitivity") || "100";
    this.sensitivity = Number(sense.value);
    sense.oninput = () => {
      this.sensitivity = Number(sense.value);
      save("sensitivity", sense.value);
      $("sValue").textContent = sense.value + "%";
    };
    $("scale").onclick = () => {
      this.scale = (this.scale + 1) % 3;
      save("hudScale", String(factors[this.scale]));
      this.paint(this.ko);
    };
    $("tutorial").onclick = () => {
      this.teach = !this.teach;
      save("tutorial", this.teach ? "on" : "off");
      this.paint(this.ko);
    };
    $("closePanel").onclick = dismiss;
    $("prefEn").onclick = () => {
      if (this.ko) switchLanguage();
    };
    $("prefKo").onclick = () => {
      if (!this.ko) switchLanguage();
    };
    ["display", "mixer", "access"].forEach(
      (id, i) =>
        ($(id).onclick = () => {
          this.tab = i;
          this.paint(this.ko);
        }),
    );
    for (const id of ["guide", "settings"])
      $(id).onclick = () => {
        this.guide = id === "guide";
        this.tab = 0;
        this.paint(this.ko);
        openLayer("panel");
      };
  }
  paint(ko: boolean) {
    this.ko = ko;
    const t = (a: string, b: string) => (ko ? b : a);
    document.documentElement.style.setProperty(
      "--scale",
      String(factors[this.scale] / 100),
    );
    const labels: Record<string, string> = {
      settings: t("Settings", "설정"),
      guide: t("Controls", "조작법"),
      display: t("Display", "화면"),
      mixer: t("Sound", "소리"),
      access: t("Controls & accessibility", "조작·접근성"),
      language: t("Language", "언어"),
      closePanel: t("Esc · Back", "Esc · 돌아가기"),
      sensLabel: t("Mouse sensitivity", "마우스 감도"),
      sValue: this.sensitivity + "%",
      scale: t("HUD scale", "HUD 배율") + "　" + factors[this.scale] + "%",
      tutorial: this.teach
        ? t("Skip first mission guide", "첫 플레이 안내 건너뛰기")
        : t("Replay first mission guide", "첫 플레이 안내 다시 보기"),
      loss: t("Leave this mission?", "현재 임무를 떠날까요?"),
      scope: t(
        "This run and checkpoint will be lost. Cores and completions are saved.",
        "이번 시도의 진행과 체크포인트가 사라집니다. 코어와 완료 기록은 유지됩니다.",
      ),
      cancel: t("Stay", "취소"),
      leave: t("Leave & start", "이동하기"),
    };
    for (const [id, text] of Object.entries(labels)) $(id).textContent = text;
    $("panelTitle").textContent = labels[this.guide ? "guide" : "settings"];
    $("preferences").hidden = this.guide;
    $("instructions").hidden = !this.guide;
    ["screenOptions", "levels", "accessOptions"].forEach(
      (id, i) => ($(id).hidden = i !== this.tab),
    );
    ["display", "mixer", "access"].forEach((id, i) =>
      $(id).setAttribute("aria-pressed", String(this.tab === i)),
    );
    if (!this.guide) return;
    const k = (key: string) => key.replace(/^Key|^Digit|Left$/g, ""),
      u = k(bindings.use),
      q = k(bindings.shrink),
      f = k(bindings.grow),
      l = t("LMB", "좌클릭"),
      r = t("RMB", "우클릭");
    const cards = [
      [
        t("Move & resize", "이동·변신"),
        [
          bindings.walk.map(k).join("") + " · " + t("Mouse", "마우스"),
          t("Move and look", "이동과 시점"),
        ],
        [k(bindings.jump), t("Jump", "점프")],
        [
          bindings.size.map(k).join(" / "),
          t("MICRO · HUMAN · TITAN", "초소형 · 일반 · 거대"),
        ],
        [
          "Esc / " + k(bindings.reset),
          t("Pause / restart stage", "일시정지 / 임무 초기화"),
        ],
      ],
      [
        t("Objects", "물체 조작"),
        [u, t("Pick up, drop or use", "집기·내려놓기·작동")],
        [
          r + " + " + q + " / " + f,
          t("Hold aim, shrink / grow", "조준 유지 후 축소 / 확대"),
        ],
        [l, t("Hold to charge, release to throw", "눌러 충전하고 놓아서 투척")],
        [f, t("Enlarge in flight within 1 s", "투척 1초 안에 공중 확대")],
      ],
      [
        t("Combat", "전투"),
        [l, t("Punch or slam in the air", "주먹 또는 공중 내려찍기")],
        [k(bindings.dash[0]), t("Dash as HUMAN", "일반 크기로 돌진")],
        [
          k(bindings.practice),
          t("Combo practice at patrol", "경비 구역에서 콤보 연습"),
        ],
        [
          "1 → " + k(bindings.burst) + " → 3",
          t("Size Burst within 4 s", "4초 안에 크기 폭발"),
        ],
      ],
      [
        t("Infiltration", "잠입"),
        [
          "1",
          t("Follow the cyan vent lights", "청록 유도등을 따라 정비구 진입"),
        ],
        [u, t("Hold 0.6 s at relay or latch", "회로·잠금쇠 앞에서 0.6초 유지")],
        [
          t("GO", "통과"),
          t("Cross while the beam is off", "광막이 꺼지면 통과"),
        ],
        [
          t("LOW", "약풍"),
          t("Wait in a side recess for low wind", "옆 홈에서 약풍까지 대기"),
        ],
      ],
    ];
    $("instructions").innerHTML = cards
      .map(
        ([title, ...rows]) =>
          "<article><h3>" +
          title +
          "</h3>" +
          rows
            .map((row) => "<p><kbd>" + row[0] + "</kbd> " + row[1] + "</p>")
            .join("") +
          "</article>",
      )
      .join("");
  }
}
export function tutorial(g: Game, ko: boolean) {
  const t = (a: string, b: string) => (ko ? b : a);
  if (!g.stage) {
    if (!g.passed) {
      if (g.form === 0)
        return t(
          "Follow the lights through the vent",
          "유도등을 따라 정비구 통과",
        );
      if (!g.stride && !g.changes)
        return t(
          "WASD + mouse · Find the vent right of 07",
          "WASD와 마우스 · 07 오른쪽 정비구 찾기",
        );
      return Math.hypot(g.x - 9, g.z - 1) < 2
        ? t("1 · Shrink at the vent", "1 · 정비구 앞에서 축소")
        : t("Move to the vent right of 07", "07 오른쪽 정비구로 이동");
    }
    if (g.form !== 1)
      return g.z > -1.5
        ? t("Clear the vent before growing", "정비구 밖의 넓은 곳으로 이동")
        : t("2 · Return to HUMAN", "2 · 일반 크기로 복귀");
    return g.near
      ? t("E · Shut down the shield", "E · 방어막 해제")
      : t("Approach the terminal", "단말기로 이동");
  }
  if (g.stage === 1)
    return (
      (g.form === 2
        ? t("Face 07 · Left click to punch", "07 정면에서 좌클릭으로 타격")
        : t("3 · Grow in the courtyard", "공터에서 3으로 거대화")) +
      "　" +
      g.hits +
      "/2"
    );
  return t(
    "Return to the blue extraction pad",
    "푸른 화살표를 따라 탈출 패드로 귀환",
  );
}

// Resolve competing hints before touching the DOM. Only trusted internal markup is used.
const pending = new Map<string, string>();
const prior = new Map<string, string>();
export function hud(id: string, value: string) {
  pending.set(id, value);
}
export function flushHud() {
  for (const [id, value] of pending) {
    if (prior.get(id) === value) continue;
    const node = $(id);
    if (id === "glove" || id === "challenge") node.innerHTML = value;
    else node.textContent = value;
    prior.set(id, value);
  }
  pending.clear();
}
