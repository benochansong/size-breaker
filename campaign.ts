import { stages, type Cores, type StageId } from "./cores.ts";
import { X, offsetAt } from "./mission.ts";
import type { Game } from "./game.ts";
import type { Range } from "./range.ts";
const $ = (id: string) => document.getElementById(id)!;
const labels: Record<string, string[]> = {
  atlas_07: ["ATLAS-07", "움직이는 요새"],
  finalBattle: ["Final Battle", "최종 결전"],
  viaq: ["Barrel Q", "포신 축소"],
  viarock: ["Boulder", "확대 바위"],
  viaburst: ["Size Burst", "크기 폭발"],
  uncontrolled: [
    "Control lost · Returning to full size",
    "제어 상실 · 원래 크기로 복귀",
  ],
  penalty: ["Arc hit · −3 s", "광막 접촉 · −3초"],
  chargeOnly: ["Q during charge", "충전할 때 Q"],
  putDown: ["E · Drop the stone", "E · 돌 내려놓기"],
  gate_07: ["GATE 07", "07번 하역장"],
  prism_lab: ["PRISM LAB", "지하 광학 연구소"],
  ironworks: ["IRONWORKS", "철강 산업단지"],
  skyline_link: ["SKYLINE LINK", "고층 연결로"],
  campaign: ["Campaign", "캠페인"],
  nextStage: ["Next stage", "다음 스테이지"],
  continue: ["Continue", "계속하기"],
  stageAgain: ["Restart stage", "처음부터"],
  retryCP: ["Retry checkpoint", "체크포인트 재시도"],
  failure: ["TRY AGAIN", "재도전"],
  cityWin: ["BLOCK RESTORED", "블록 복구 완료"],
  liftExit: ["Reach the blue exit", "파란 출구로 이동"],
  crawl: ["1 · Cross under the crate", "1 · 상자 아래 정비로 통과"],
  keepOn: [
    "2 + E · Latch the relay on the right",
    "2 + E · 오른쪽 유지 스위치 작동",
  ],
  raiseBox: ["RMB + F · Block the beam", "우클릭 + F · 광선 차단"],
  lowerBox: ["RMB + Q · Clear beam B", "우클릭 + Q · B 광선 통과"],
  raiseOne: ["RMB + F · Block beam A", "우클릭 + F · A 광선 차단"],
  collect: ["HUMAN + E · Recover the block", "HUMAN + E · 블록 회수"],
  throwGap: ["Throw through the moving slot → F", "움직이는 틈으로 투척 → F"],
  bridge: ["Lock broken · Bridge lowering", "잠금 파괴 · 다리 하강 중"],
  crossBridge: ["Cross the bridge on the right", "오른쪽 다리로 이동"],
  clamps: ["3 · Strike both yellow anchors", "3 · 노란 고정구 2개 파괴"],
  standBack: ["Clear the carrier · Lowering", "운반대 아래에서 벗어나세요"],
  powerOn: ["E · Power the pipe on the right", "E · 오른쪽 비상 전원 복구"],
  pipe: ["1 · Cross the service pipe", "1 · 통신 배관 횡단"],
  lineUp: ["2 · Cross the yellow line", "2 · 노란 전투 시작선 통과"],
  defend: ["Disable both sentinels", "경비 로봇 두 대 제압"],
  saved: ["Checkpoint saved", "체크포인트 기록"],
  earlyGap: ["Expand after the slot", "틈을 지난 뒤 확대하세요"],
  lateGap: ["Press F before impact", "장갑판에 닿기 전에 F를 누르세요"],
  steelHit: ["Hit the steel shutter", "철판에 맞았습니다"],
  loadError: [
    "Could not load · Retry or select a stage",
    "불러오기 실패 · 재시도 또는 스테이지 선택",
  ],
};
export const campaignText = (k: string, ko: boolean) => labels[k]?.[+ko] ?? k;
export function chooser(c: Cores, ko: boolean, select: (id: StageId) => void) {
  const root = $("campaignPanel");
  const text = (en: string, kr: string) => (ko ? kr : en);
  const desc = [
    text("Breach the steel gate", "정비구 침투와 철문 파괴"),
    text("Resize optical shields", "상자 크기로 광선 제어"),
    text("Throw through moving steel", "이동 틈 통과와 공중 확대"),
    text("Cross the pipe and secure the roof", "배관 횡단과 옥상 방어선 돌파"),
    text("Breach the moving fortress", "흉갑 파괴와 기계 내부 침투"),
  ];
  root.innerHTML =
    "<div><small>SIZE BREAKER　/　CITY RECOVERY</small><h2>" +
    text("Campaign", "캠페인") +
    "　" +
    c.completed.size +
    "/5　" +
    text("City ", "도시 ") +
    c.repaired +
    '/3</h2><div class="route">' +
    stages
      .map(
        (id, i) =>
          "<button " +
          (c.open(id) ? "" : "disabled") +
          ' data-stage="' +
          id +
          '"><small>0' +
          (i + 1) +
          "</small><b>" +
          campaignText(id, ko) +
          "</b><p>" +
          desc[i] +
          "</p><strong>" +
          (c.completed.has(id)
            ? text("✓ Recovered", "✓ 완료")
            : c.open(id)
              ? text("▶ Start", "▶ 시작")
              : text("Complete ", "선행 완료 · ") +
                campaignText(stages[i - 1], ko)) +
          "</strong></button>",
      )
      .join("") +
    "</div><p>" +
    text(
      "Stage completions are saved. Checkpoints last only for this run.",
      "완료 기록은 저장되며 중간 지점은 이번 플레이에만 유지됩니다.",
    ) +
    '</p><button id="closeMap">Esc　' +
    text("Back", "돌아가기") +
    "</button></div>";
  root.hidden = false;
  root.onclick = (e) => {
    const button = (e.target as HTMLElement).closest("button");
    if (!button || button.disabled) return;
    root.hidden = true;
    if (button.dataset.stage) select(button.dataset.stage as StageId);
  };
}
export function status(g: Game, r: Range, ko: boolean, selected: boolean) {
  const m = g.mission!;
  const tx = (id: string) => campaignText(id, ko),
    p = g.patrol;
  $("clock").textContent =
    tx(m.id) +
    "  /  " +
    g.time.toFixed(1) +
    " s" +
    (m.checkpoint ? "  ✓ CP" : "");
  if (m.atlas) return bossHud(g, r, ko);
  if (!p.active) $("objective").textContent = tx(m.goal(g));
  let aim = m.stand;
  if (m.collected) aim = m.exit;
  else if (m.lab)
    aim = m.ready(g)
      ? m.stand
      : m.nearSwitch(g) || (!m.checkpoint && g.z < 3)
        ? m.fixed[m.fixed.length - 2]
        : g.crate;
  else if (m.iron)
    aim = !m.unlocked
      ? m.lock
      : !m.checkpoint
        ? [X + 8, 0, g.z > 8 ? 9 : -11]
        : (m.supports[0] ?? m.stand);
  else if (!m.powered) aim = m.fixed[4];
  else if (!m.checkpoint) aim = [X, 0, g.z > 5 ? 5 : -10];
  else if (!m.cleared) aim = [X, 0, -22];
  const dx = aim[0] - g.x,
    dz = aim[2] - g.z;
  const angle = Math.atan2(
    dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw),
    -dz * Math.cos(g.yaw) - dx * Math.sin(g.yaw),
  );
  const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    (8 + Math.round((angle * 4) / Math.PI)) % 8
  ];
  const hint = arrow + " " + Math.hypot(dx, dz).toFixed(1) + " m";
  $("pin").hidden = true;
  if (!p.active) $("training").textContent = hint;
  if (m.iron && !m.unlocked && !r.current(g) && !r.held)
    $("objective").textContent = ko
      ? "E 집기 · 최대 충전 → 틈 통과 → F"
      : "E pick up · Full charge → slot → F";
  if (m.sky && m.wind(g) && g.ttl <= 0)
    $("toast").textContent = ko
      ? "W + A · 옆바람에 맞서 이동"
      : "W + A · Push into the crosswind";
  if (!selected && !r.current(g) && !p.active)
    $("challenge").textContent = m.lab
      ? !m.checkpoint
        ? "5 m　× TITAN"
        : "A " +
          (m.blocked(g, 1) ? "● ✓" : "○ ×") +
          "　B " +
          (m.blocked(g, 2) ? "● ×" : "○ ✓")
      : m.iron
        ? !m.unlocked
          ? (offsetAt(g.time + 0.05) > offsetAt(g.time) ? "→ " : "← ") +
            offsetAt(g.time).toFixed(1) +
            " m"
          : m.health.join(" / ")
        : m.wind(g)
          ? ko
            ? "옆바람 →"
            : "Crosswind →"
          : "";
  if (
    g.ttl <= 0 &&
    !r.held &&
    (m.nearSwitch(g) || Math.hypot(g.x - m.stand[0], g.z - m.stand[2]) < 2)
  )
    $("toast").textContent = m.collected ? "" : tx(m.goal(g));
}
import { pads } from "./atlas.ts";
import { strong } from "./grid.ts";
function bossHud(g: Game, r: Range, ko: boolean) {
  const a = g.mission!.atlas!,
    p = g.patrol;
  const t = (en: string, kr: string) => (ko ? kr : en);
  const timer = Math.max(0, a.left).toFixed(1) + " s";
  const names = {
    fight:
      a.move === "charge"
        ? t("RMB + Q · Shrink the cannon", "우클릭 + Q · 포신 축소")
        : a.move === "sweep"
          ? t("Sweep · Duck with 1", "휘두르기 · 1로 회피")
          : a.move === "stomp"
            ? t("Stomp · Leave the circle", "발 구르기 · 원 밖으로 이동")
            : t(
                "Aim at the cannon or hit the orange pin",
                "포신 조준 또는 주황 핀에 바위 명중",
              ),
    kneel: t("3 · Approach the breastplate", "3 · 흉갑 정면 접근"),
    armor: t("TITAN · Punch the armor", "거대 주먹 · 흉갑 타격"),
    open: t("1 · Approach the ramp", "1 · 경사로 접근"),
    entry: t("MICRO · Enter the cyan hatch", "초소형 · 청록색 정비구 진입"),
    inside: t("Hold E · Release both locks", "E 유지 · 잠금쇠 두 개 해제"),
    vent: t("Coolant exhausted · Ejecting", "냉각 종료 · 안전 배출 중"),
    exit: t("Follow the ramp out to safety", "경사로를 따라 안전 발판으로"),
    shrink: t("2 · Follow ATLAS", "2 · 축소된 요새 추적"),
    run: t("Follow the charging pads", "충전 패드 추적"),
    pad: t("HUMAN · RMB + Q on the device", "일반 · 장치에 우클릭 + Q"),
    return: a.path.length
      ? t(
          "Control lost · Returning to full size",
          "제어 상실 · 원래 크기로 복귀",
        )
      : t("Clear the central platform", "중앙 정비대 안전선 밖으로"),
    grow: t("3 · Approach the core", "3 · 코어 정면 접근"),
    core: t("TITAN · Punch the exposed core", "거대 주먹 · 노출 코어 타격"),
    shield: t("Cooling · Dodge the stomp", "방열 중 · 발 구르기 회피"),
    won: "",
  };
  $("objective").textContent = names[a.mode];
  $("clock").textContent =
    "ATLAS-07　/　" + g.time.toFixed(1) + " s　 HP " + p.hp;
  $("pin").hidden = true;
  $("training").textContent =
    t("Armor ", "흉갑 ") +
    "◆".repeat(a.plates) +
    "◇".repeat(2 - a.plates) +
    "　A " +
    (a.seals[0] ? "✓" : "○") +
    "　B " +
    (a.seals[1] ? "✓" : "○") +
    "　" +
    t("Device", "장치") +
    (["return", "grow", "core", "shield", "won"].includes(a.mode)
      ? " ✓"
      : " ○") +
    "　" +
    t("Core", "코어") +
    (a.mode === "core" ? " ◎" : " ◇");
  let [x, z] =
    a.small && a.mode !== "return"
      ? pads[a.pad]
      : a.mode === "fight"
        ? [-6, 6]
        : a.mode === "inside"
          ? [a.seals[0] ? 3 : -3, 0]
          : a.mode === "entry"
            ? [0, 4]
            : [0, 8];
  if (a.mode === "inside" && g.z > 0.7) {
    x = 0;
    z = 0;
  }
  if (a.mode === "exit" && Math.abs(g.x - X) > 0.75) z = 0;
  const dx = x + X - g.x,
    dz = z - g.z;
  const ang = Math.atan2(dx, -dz) + g.yaw;
  const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    (Math.round((ang * 4) / Math.PI) + 8) % 8
  ];
  const range = arrow + " " + Math.hypot(dx, dz).toFixed(1) + " m";
  if (!r.current(g))
    $("challenge").textContent =
      a.mode === "inside"
        ? a.cooling.toFixed(1) +
          " s　 A ← " +
          (a.laser === "go"
            ? t("GO", "통과")
            : a.laser === "warning"
              ? t("WARN", "예고")
              : t("LIVE", "차단")) +
          "　B → " +
          (strong(a.age) ? t("GUST", "강풍") : t("LOW", "약풍"))
        : (a.mode === "run" || a.mode === "pad"
            ? "0" + (a.pad + 1) + " / 03　"
            : "") +
          range +
          (a.left > 0 ? "　" + timer : "");
  if (g.ttl <= 0) {
    if (a.selected)
      $("toast").textContent =
        a.mode === "fight" && a.move !== "charge"
          ? campaignText("chargeOnly", ko)
          : "Q　◎";
    if (a.mode === "inside" && a.nearby(g) >= 0)
      $("toast").textContent =
        t("Hold E ", "E 유지 ") + Math.floor((a.hold / 0.6) * 100) + "%";
    if (a.mode === "pad" && r.held)
      $("toast").textContent = campaignText("putDown", ko);
  }
}
