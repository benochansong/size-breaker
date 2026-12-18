import { liftDetail } from "./forklift.ts";
import { signal, paintEffects, blocked } from "./effects.ts";
import { graphics, quality } from "./look.ts";
import { drawDuct } from "./duct.ts";
import { phase, strong } from "./grid.ts";
import { drawDistrict } from "./street.ts";
import { nearPort } from "./district.ts";
import { tuning } from "./combo.ts";
import { drawPatrol } from "./guards.ts";
import { inside } from "./patrol.ts";
import { Chain, canRestore } from "./chain.ts";
import { drawYard } from "./yard.ts";
import { challenge } from "./challenge.ts";
import { Range } from "./range.ts";
import { training, impact, sight, clearRange } from "./training.ts";
import * as T from "three";
import { Game, dt, clamp } from "./game.ts";
import {
  scene,
  renderer,
  cam,
  renderWorld,
  box,
  steel,
  orange,
} from "./world.ts";
import { campaignText, chooser, status } from "./campaign.ts";
import { drawCity } from "./city.ts";
import { Mission } from "./mission.ts";
import { Cores, available, stages, type StageId } from "./cores.ts";
import { openLab, cancelLab, nearLab, reason, burstHud } from "./lab.ts";
let storage: Storage | undefined;
try {
  storage = window.localStorage;
} catch {}
const cores = new Cores(storage);
if (!storage) cores.session = true;
function setting(key: string, value?: string) {
  try {
    if (value !== undefined) storage?.setItem(key, value);
    return storage?.getItem(key);
  } catch {
    return null;
  }
}
let rewardTime = 0,
  rewards: string[] = [],
  unlockNotice = false;
const $ = (id: string) => document.getElementById(id)!;
const initial = quality.findIndex((q) => q === setting("graphics"));
graphics.level = initial < 0 ? 1 : initial;
graphics.reduced = setting("reduced") === "on";
$("quality").onclick = () => {
  graphics.level = (graphics.level + 1) % 3;
  setting("graphics", quality[graphics.level]);
  show();
};
$("reduced").onclick = () => {
  graphics.reduced = !graphics.reduced;
  setting("reduced", graphics.reduced ? "on" : "off");
  show();
};
const canvas = renderer.domElement,
  menu = document.querySelector("main")!;
let range = new Range(),
  picked: ReturnType<Range["candidate"]>;
let g = new Game(cores),
  mode = "title",
  ko = setting("lang") === "ko",
  sound = setting("audio") !== "off",
  shake = setting("shake") !== "off";
const strings: Record<string, string[]> = {
  gridSpace: [
    "Transform in the open beyond the hatch",
    "출구의 넓은 바닥에서 변신하세요",
  ],
  alarmPad: ["Alarm · Press movement again", "경보 · 이동 키를 다시 누르세요"],
  laser: ["× STOP", "× 정지"],
  go: ["→ GO", "→ 통과"],
  warning: ["! Restarting", "! 재가동 예고"],
  fanHigh: ["≋ Strong wind · Shelter right", "≋ 강풍 · 오른쪽 홈으로"],
  fanLow: ["→ Light wind · Run", "→ 약풍 · 전진"],
  weapons: ["⊕ Weapons", "⊕ 사격 차단"],
  drive: ["⚙ Drive", "⚙ 구동 차단"],
  hatch: ["E · Open hatch", "E · 정비구 열기"],
  westCam: ["E · Warehouse camera", "E · 창고 관측"],
  eastCam: ["E · Junction camera", "E · 교차로 관측"],
  leaveCam: ["E · Back to relay", "E · 관측 종료"],
  relay: ["← Relay · Orange cable", "← 주황선 따라 제어기로"],
  pickOne: ["Hold E · Choose one", "E 유지 · 하나만 선택"],
  alive: ["remaining", "대 생존"],
  camHint: [
    "North · circuits / East · cameras / West · hatch",
    "북쪽 회로 / 동쪽 관측 / 서쪽 출구",
  ],
  gridExit: ["← West hatch · E", "← 서쪽 정비구 · E"],
  gridTitle: ["UNDER THE GRID", "제어기 잠입"],
  skipGrid: ["Bypassed", "우회"],
  noCut: ["No override", "회로 미차단"],
  alarms: ["Alarms", "경보"],
  silent: ["Silent bonus", "무경보 보너스"],
  restoreGrid: ["! Restoring", "! 복구 임박"],
  district: ["BREAKWATER DISTRICT", "방파제 거리"],
  enter: ["E   Enter Breakwater District", "E   방파제 거리 진입"],
  portWin: ["DISTRICT CLEAR", "방파제 거리 완료"],
  portLoss: ["MISSION FAILED", "거리 임무 실패"],
  intro: [
    "Defeat both guards → blue beacon north",
    "로봇 2대 제압 → 북쪽 파란 회수등",
  ],
  environment: ["Environmental kills", "환경 처치"],
  buildings: ["Structures down", "붕괴 구조물"],
  truck: ["Truck", "화물차"],
  awning: ["Awning", "차양"],
  tower: ["Tower", "신호탑"],
  optional: [
    "Optional · Knock out a guard with a truck or collapse",
    "선택 · 차량이나 붕괴로 로봇 제압",
  ],
  extract: [
    "Reach the blue beacon to the north",
    "북쪽 파란 회수 지점으로 이동",
  ],
  escapePort: ["Esc · Return to dock", "Esc · 하역장 복귀"],
  practice: ["COMBO PRACTICE", "콤보 연습"],
  practiceWin: ["COMBO CLEAR", "콤보 연습 완료"],
  choose: [
    "E   Patrol    /    C   Combo Practice · No movement or fire",
    "E   실전    /    C   콤보 연습 · 로봇 이동 및 사격 꺼짐",
  ],
  stat: ["Score", "점수"],
  record: ["Best score", "최고 점수"],
  peak: ["Best combo", "최고 연속"],
  combo: ["Combo", "연속"],
  dash: ["Shift  Dash", "Shift  돌진"],
  slam: ["Air LMB  Slam", "공중 좌클릭  내려찍기"],
  ready: ["Ready", "준비"],
  lockedMove: ["Locked", "잠김"],
  recover: ["Recovering", "공격 회복"],
  queued: ["Queued", "예약됨"],
  guide0: [
    "Aim at the first barrel with RMB and press Q",
    "빈손 우클릭으로 앞쪽 포신을 조준하고 Q",
  ],
  guide1: [
    "Release RMB and dash toward the robot with Shift",
    "우클릭을 놓고 로봇을 향해 Shift 돌진",
  ],
  guide2: ["Space   Jump", "Space   점프"],
  guide3: ["3   Become TITAN in midair", "3   공중 거대화"],
  guide4: ["LMB   Slam on landing", "좌클릭   착지 내려찍기"],
  guide5: [
    "Turn right and finish with a TITAN punch",
    "오른쪽 로봇에게 접근해 거대 주먹으로 마무리",
  ],
  guideDrop: ["E   Put the stone down first", "E   먼저 돌 내려놓기"],
  guideCharge: ["Wait for glove recharge", "장갑 충전을 기다리세요"],
  guideSlam: ["Slam queued • Wait for impact", "내려찍기 예약 · 착지 대기"],
  guideRetry: ["C   Reset combo practice", "C   콤보 연습 다시 시작"],
  combatKeys: [
    "Shift  Dash   ·   Space  Jump   ·   3  TITAN   ·   Air LMB  Slam   ·   Esc  Pause   ·   R  Reset",
    "Shift 돌진  ·  Space 점프  ·  3 거대화  ·  공중 좌클릭 내려찍기  ·  Esc 일시정지  ·  R 초기화",
  ],
  patrol: ["SENTINEL PATROL", "경비 구역"],
  startPatrol: ["E   Activate sentinels", "E   경비 훈련 시작"],
  disabled: ["Q   Shrink barrel", "Q   포신 축소"],
  silenced: ["Barrel disabled • 5 s", "포신 축소 · 5초"],
  warm: ["Activating sentinels", "로봇 기동 중"],
  exitWarning: [
    "Outside zone • Training ends in 3 s",
    "구역 이탈 · 3초 후 훈련 종료",
  ],
  combat: [
    "RMB + Q  Shrink barrel   /   3  TITAN",
    "우클릭 + Q 포신 축소   /   3 거대화",
  ],
  hide: ["Hide under the pipe", "배관 아래로 숨으세요"],
  smash: ["Close in and punch • LMB", "접근 후 좌클릭으로 타격"],
  hp: ["HP", "체력"],
  kills: ["Destroyed", "파괴"],
  retry: ["Retry", "다시 도전"],
  back: ["Return to dock", "하역장으로 복귀"],
  patrolwin: ["ZONE CLEAR", "경비 구역 완료"],
  patrolloss: ["DEFEATED", "훈련 실패"],
  patrolleft: ["OUT OF ZONE", "구역 이탈"],
  chain: ["CHAIN REACTION", "연쇄 파괴"],
  chainGoal: [
    "Break the orange lock with a boulder → Drum breaks both walls",
    "바위로 주황 지지대 파괴 → 드럼으로 차단벽 2개 파괴",
  ],
  chainWin: ["Chain complete • 3/3", "연쇄 파괴 성공 · 3/3"],
  restore: ["E  Restore yard", "E  훈련장 복구"],
  restored: ["Yard restored", "훈련장 복구 완료"],
  restoreFirst: [
    "Restore the yard, then hit the lock first",
    "훈련장을 복구하고 지지대부터 맞히세요",
  ],
  enlarge: ["Press F after throwing", "던진 뒤 F로 키우세요"],
  glance: ["Hit the orange lock head-on", "주황색 지지대 정면을 노리세요"],
  weakDrum: [
    "Drum stopped • Restore the yard",
    "드럼 정지 · 훈련장을 복구하세요",
  ],
  sandbox: [
    "Free practice • Restore to retry",
    "자유 실험 · 복구 후 재도전하세요",
  ],
  aimLock: [
    "Full power • Aim at the teal diamond",
    "최대 충전 · 청록 마름모를 조준하세요",
  ],
  glove: ["GLOVE", "장갑"],
  tight: ["Not enough space", "공간 부족"],
  empty: ["Glove recharging", "장갑 충전 중"],
  early: [
    "Grow the stone after it clears the ring",
    "고리를 통과한 뒤 확대하세요",
  ],
  late: ["Press F before impact", "장갑판에 닿기 전에 F를 누르세요"],
  center: ["Aim through the center of the ring", "고리 중앙으로 던지세요"],
  miss: ["Aim higher at full charge", "최대 충전 후 조금 높게 조준하세요"],
  victory: ["Through the Ring complete", "고리 너머 성공"],
  now: ["F NOW", "지금 F"],
  ring: ["THROUGH THE RING", "고리 너머"],
  done: ["Complete", "성공"],
  skip: ["Incomplete", "미완료"],
  shrink: ["Q Shrink", "Q 축소"],
  grow: ["F Enlarge", "F 확대"],
  find: ["Aim at the crate with RMB", "빈손 우클릭으로 상자 조준"],
  fetch: ["Get a stone from RANGE", "RANGE에서 돌 집기"],
  line: ["At the + line, aim at the teal diamond", "+ 선에서 청록 마름모 조준"],
  air: ["F Enlarge", "F 공중 확대"],
  pick: ["E  Pick up", "E  집기"],
  drop: ["E  Put down", "E  내려놓기"],
  blocked: ["Not enough room ahead", "앞 공간이 좁습니다"],
  training: ["Optional training · Targets", "선택 훈련 · 표적"],
  power: ["Power", "충전"],
  score: ["Targets hit", "명중한 표적"],
  throw: [
    "RMB  Aim  ·  Hold LMB to charge, release to throw  ·  E  Put down  ·  Esc  Pause  ·  R  Reset",
    "우클릭 조준  ·  좌클릭 길게 충전 후 놓아 투척  ·  E 내려놓기  ·  Esc 일시정지  ·  R 초기화",
  ],
  play: ["Play", "시작"],
  pause: ["PAUSED", "일시정지"],
  resume: ["Resume", "계속하기"],
  win: ["EXTRACTED", "탈출 성공"],
  again: ["Retry", "다시 하기"],
  space: ["Move to a wider area", "더 넓은 곳으로 이동하세요"],
  near: ["Move closer to the terminal", "단말기에 접근하세요"],
  human: ["Switch to HUMAN • 2", "2번으로 HUMAN 전환"],
  open: ["Shield disabled", "방어막 해제"],
  locked: [
    "Locked • Enter the MICRO vent",
    "잠금 유지 · MICRO 정비구로 진입하세요",
  ],
  titan: ["Switch to TITAN • 3", "3번으로 TITAN 전환"],
  crack: ["Armor cracked • One more hit", "장갑 균열 · 한 번 더 타격하세요"],
  vent: ["Enter the vent as MICRO • 1", "1번 MICRO로 정비구 침투"],
  terminal: ["Disable shield • HUMAN + E", "HUMAN으로 단말기 작동 · E"],
  gate: ["Break Gate 07 • TITAN + LMB", "TITAN으로 07번 문 파괴 · 좌클릭"],
  exit: ["Return to the exit pad", "탈출 패드로 귀환"],
  keys: [
    "WASD  Move    ·    Mouse  Look    ·    Space  Jump    ·    E  Use    ·    LMB  Punch    ·    Esc  Pause    ·    R  Reset",
    "WASD 이동  ·  마우스 시점  ·  Space 점프  ·  E 작동  ·  좌클릭 주먹  ·  Esc 일시정지  ·  R 초기화",
  ],
  use: ["E   Disable shield", "E   방어막 해제"],
  audio: ["Sound", "소리"],
  shake: ["Shake", "흔들림"],
  changes: ["Size changes", "변신 횟수"],
  time: ["Time", "소요 시간"],
  error: ["Click again to capture mouse", "다시 클릭해 마우스를 잠그세요"],
};
const t = (k: string) => strings[k]?.[+ko] ?? campaignText(k, ko);
let audio: AudioContext | undefined,
  master: GainNode,
  hum: GainNode,
  roll: GainNode,
  wheel: OscillatorNode;
function init() {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.connect(audio.destination);
    roll = audio.createGain();
    roll.gain.value = 0;
    roll.connect(master);
    wheel = audio.createOscillator();
    wheel.type = "triangle";
    wheel.connect(roll);
    wheel.start();
    hum = audio.createGain();
    hum.gain.value = 0;
    hum.connect(master);
    const o = audio.createOscillator();
    o.type = "triangle";
    o.frequency.value = 59;
    o.connect(hum);
    o.start();
  }
  master.gain.value = +sound;
  void audio.resume();
}
const yardSounds = new Set<OscillatorNode>();
function yardFx(e: string) {
  const play = (
    f: number,
    d: number,
    v: number,
    w: OscillatorType = "triangle",
  ) => {
    const o = tone(f, d, v, w);
    if (o) {
      yardSounds.add(o);
      o.addEventListener("ended", () => yardSounds.delete(o));
    }
  };
  if (e === "scratch") play(990, 0.16, 0.09);
  if (e === "lock") {
    play(710, 0.36, 0.15);
    play(1470, 0.2, 0.08);
  }
  if (e === "land" || e === "buffer") play(84, 0.56, 0.36);
  if (e === "A" || e === "B") {
    play(280, 0.12, 0.095, "sawtooth");
    play(128, 0.32, 0.22);
    play(580, 0.067, 0.068, "square");
  }
  if (e === "chainWin") {
    play(1320, 0.75, 0.12);
    play(1760, 0.65, 0.1);
  }
}
function hushYard() {
  if (roll) roll.gain.value = 0;
  for (const o of yardSounds) o.stop();
  yardSounds.clear();
}
const playing = new Set<OscillatorNode>();
function tone(
  freq: number,
  duration = 0.26,
  vol = 0.16,
  type: OscillatorType = "sine",
) {
  if (!audio || !sound) return;
  const a = audio,
    o = a.createOscillator(),
    gain = a.createGain(),
    now = a.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, now);
  o.frequency.exponentialRampToValueAtTime(freq * 0.43, now + duration);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  playing.add(o);
  o.onended = () => playing.delete(o);
  o.connect(gain);
  gain.connect(master);
  o.start();
  o.stop(now + duration);
  return o;
}
const parts = Array.from({ length: 12 }, (_, i) => ({
  m: box(scene, i < 12 ? steel : 0xe1ba90, 0, 0, 0, 1, 1, 1),
  v: new T.Vector3(),
  life: 0,
}));
function fx(e: string) {
  signal(g, range, e);
  if (e === "charge") tone(780, 0.55);
  if (e === "stomp") tone(75, 0.65);
  if (e === "sweep") tone(290, 0.32);
  if (e === "burst") {
    tone(67, 0.74, 0.39, "triangle");
    tone(135, 0.35, 0.18);
  }
  if (e === "laserCue") tone(1060, 0.13, 0.09);
  if (e === "trip") {
    clear();
    tone(210, 0.36, 0.13, "square");
  }
  if (e === "tires") tone(265, 0.42, 0.09, "sawtooth");
  if (e === "creak") tone(170, 1.1, 0.12, "triangle");
  if (e === "scrape") tone(410, 0.76, 0.08, "square");
  if (e === "crash" || e === "collapse")
    tone(e === "crash" ? 93 : 49, 0.7, 0.36, "triangle");
  if (e === "rush") tone(270, 0.18, 0.1, "triangle");
  if (e === "shoulder") {
    tone(112, 0.25, 0.38, "triangle");
    tone(330, 0.11, 0.12, "sawtooth");
  }
  if (e === "slam") {
    tone(85, 0.65, 0.55, "triangle");
    tone(54, 0.42, 0.32);
  }
  if (e === "boot") {
    tone(210, 0.8);
    tone(640, 0.68);
  }
  if (e === "alarm") tone(1120, 0.37, 0.11, "square");
  if (e === "scan") tone(790, 0.5, 0.07);
  if (e === "chargeBot") tone(480, 0.86, 0.11, "triangle");
  if (e === "cut") tone(1820, 0.26, 0.14, "triangle");
  if (e === "pulse") tone(850, 0.19, 0.07, "sawtooth");
  if (e === "wound") tone(135, 0.25, 0.18);
  if (e === "wreck") {
    tone(90, 0.66, 0.43, "triangle");
    tone(370, 0.24, 0.09, "sawtooth");
  }
  if (e === "through") tone(1590, 0.21);
  if (e === "grow" || e === "impact" || e === "armor")
    tone(96, 0.52, 0.46, "triangle");
  if (e === "armor") {
    tone(642, 0.55);
    tone(1230, 0.5);
  }
  if (e === "ping") {
    impact(range);
    tone(1320, 0.4, 0.18, "triangle");
    tone(1950, 0.31);
  }
  if (e === "pick") tone(610, 0.14);
  if (e === "complete") {
    tone(1550, 0.84);
    tone(2100, 0.7);
  }
  if (e === "break" || e === "step") {
    tone(e === "step" ? 82 : 98, 0.65, 0.55, "triangle");
    parts.forEach(({ m, v }, i) => {
      if (e === "step") return;
      m.position.set(((i % 4) - 1.5) * 3, Math.floor(i / 4) * 4.6 + 2.3, 0);
      m.scale.set(2.97, 4.55, 0.52);
      v.set(
        (Math.random() - 0.5) * 10,
        Math.random() * 6,
        (Math.random() - 0.5) * 14,
      );
      parts[i].life = 1.4;
      m.rotation.set(0, 0, 0);
    });
  }
  if (["block", "metal", "break"].includes(e)) {
    tone(324, 0.61, 0.24, "triangle");
    tone(805, 0.45, 0.13);
  }
  if (e === "shift") tone(540, 0.36);
  if (e === "open" || e === "win") {
    tone(1320, 0.65);
    tone(990, 0.72);
  }
  if (e === "swing") tone(155, 0.18);
}
const keys = new Set<string>();
function clear() {
  g.mission?.atlas?.cancel();
  g.patrol.combo.cancelInput();
  g.patrol.grid?.cancel();
  keys.clear();
  range.cancel();
}
function lab() {
  const resume = mode === "run";
  if (resume) pause();
  openLab(g, range, ko, !resume && mode === "pause", () => {
    if (mode === "title") range.configure(g, true);
    show();
    if (resume) $("play").click();
  });
}
$("labOpen").onclick = lab;
function show() {
  $("quality").textContent =
    (ko ? "그래픽　" : "Graphics　") +
    (ko ? ["낮음", "보통", "높음"] : ["Low", "Medium", "High"])[graphics.level];
  $("reduced").textContent = ko
    ? "효과 줄이기 " + (graphics.reduced ? "켜짐" : "꺼짐")
    : "Reduced Effects " + (graphics.reduced ? "ON" : "OFF");
  $("labOpen").textContent = ko ? "⬡ 코어 연구실" : "⬡ Core Lab";
  const end = mode === "win",
    title = mode === "title";
  menu.hidden = mode === "run";
  $("hud").hidden = !menu.hidden;
  menu.classList.toggle("short", !title);
  document.documentElement.lang = ko ? "ko" : "en";
  const p = g.patrol,
    c = p.combo;
  if (!title)
    document.querySelector("h1")!.textContent = t(
      p.district && p.complete
        ? p.mode === "win"
          ? "portWin"
          : "portLoss"
        : mode === "patrolwin" && p.practice
          ? "practiceWin"
          : mode,
    );
  $("play").textContent = t(title ? "play" : end ? "again" : "resume");
  $("back").hidden = !g.patrol.complete && !(p.district && mode === "pause");
  $("back").textContent = t("back");
  $("retryGrid").hidden = !(p.grid && mode === "pause");
  $("retryGrid").textContent = t("retry");
  if (g.patrol.complete) $("play").textContent = t("retry");
  $("result").innerHTML = g.patrol.complete
    ? p.district
      ? [
          t("district") + " · " + t("kills") + " " + p.kills + "/2",
          t("environment") +
            " " +
            p.district.kills.length +
            " " +
            p.district.kills.map((k) => t(k.source)).join(" / "),
          t("buildings") +
            " " +
            p.district.count +
            "/2 · " +
            t("stat") +
            " " +
            c.score,
          t(p.grid!.choice ?? (p.grid!.progress ? "noCut" : "skipGrid")) +
            (p.grid!.progress
              ? " · " +
                t("alarms") +
                " " +
                p.grid!.alarms +
                " · " +
                t("silent") +
                " " +
                (p.grid!.bonus ? "✓" : "×")
              : ""),
        ].join("<br>")
      : t(p.practice ? "practice" : "patrol") +
        "  ·  " +
        t("kills") +
        "  " +
        p.kills +
        "/2<br>" +
        t("stat") +
        " " +
        c.score +
        "  ·  " +
        t("peak") +
        " ×" +
        c.best +
        "<br>" +
        t("record") +
        " " +
        p.records[+p.practice]
    : end
      ? t("time") +
        " " +
        g.time.toFixed(2) +
        " s<br>" +
        t("changes") +
        " " +
        g.changes +
        "<br>" +
        t("score") +
        " " +
        range.scored.size +
        "/3<br>" +
        t("ring") +
        " · " +
        t(g.broken ? "done" : "skip") +
        "<br>" +
        t("chain") +
        " · " +
        t(g.chain.won ? "done" : "skip") +
        "<br>" +
        t("patrol") +
        " · " +
        t(g.patrol.won ? "done" : "skip") +
        " · " +
        t("record") +
        " " +
        p.records[0] +
        "<br>" +
        t("practice") +
        " · " +
        t("record") +
        " " +
        p.records[1] +
        "<br>" +
        t("district") +
        " · " +
        t(p.cleared ? "done" : "skip")
      : "";
  const m = g.mission,
    failed = mode === "failure";
  document.querySelector("header")!.innerHTML =
    "<i></i>" + (m ? t(m.id) : "GATE 07");
  $("back").hidden ||= !!m;
  for (const name of ["continue", "campaign", "stageAgain", "nextStage"])
    $(name).textContent = t(name);
  $("continue").hidden = !title;
  $("cpRestart").hidden = !(mode === "pause" && m?.atlas && m.checkpoint);
  $("cpRestart").textContent = t("retryCP");
  $("stageAgain").hidden = !failed;
  $("nextStage").hidden = !end || !!m?.atlas;
  if (m?.sky) $("nextStage").textContent = t("finalBattle");
  if (m && (end || failed)) {
    document.querySelector("h1")!.textContent = t(end ? "cityWin" : "failure");
    $("play").textContent = t(failed ? "retryCP" : "stageAgain");
    $("stageAgain").hidden = !failed;
    $("result").innerHTML =
      g.time.toFixed(2) +
      " s<br>" +
      (ko ? "재시도 " : "Retries ") +
      m.retries +
      "<br>" +
      (ko ? "도시 블록 복구 " : "City blocks restored ") +
      cores.repaired +
      "/3";
  }
  if (m?.atlas && end) {
    document.querySelector("h1")!.textContent = ko
      ? "작전 완료"
      : "CAMPAIGN CLEAR";
    $("play").textContent = ko ? "보스 재도전" : "Retry boss";
    $("result").innerHTML +=
      "<br>" +
      cores.completed.size +
      "/5 · " +
      [...new Set(m.atlas.methods)].map((k) => t("via" + k)).join(" + ");
  }
  for (const [id, on] of [
    ["audio", sound],
    ["shake", shake],
  ] as const)
    $(id).textContent =
      t(id) + " " + (ko ? (on ? "켜짐" : "꺼짐") : on ? "ON" : "OFF");
  $("ko").className = ko ? "active" : "";
  $("en").className = !ko ? "active" : "";
  $("keys").textContent = t("keys");
}
for (const id of ["ko", "en", "audio", "shake"])
  $(id).onclick = () => {
    if (id === "audio") {
      sound = !sound;
      setting("audio", sound ? "on" : "off");
      if (audio) master.gain.value = +sound;
    } else if (id === "shake") {
      shake = !shake;
      setting("shake", shake ? "on" : "off");
    } else {
      setting("lang", id);
      ko = id === "ko";
    }
    show();
  };
let pending: StageId | undefined;
function travel(id: StageId) {
  if (pending || !cores.open(id)) return;
  pending = id;
  $("play").click();
}
$("campaign").onclick = () => chooser(cores, ko, travel);
$("continue").onclick = () =>
  cores.next ? travel(cores.next) : $("campaign").click();
$("nextStage").onclick = () =>
  travel(stages[stages.indexOf(g.mission?.id ?? "gate_07") + 1]);
let retryBoss = false;
$("cpRestart").onclick = () => {
  retryBoss = true;
  $("play").click();
};
$("stageAgain").onclick = () => travel(g.mission!.id);
function reset(id: StageId = g.mission?.id ?? "gate_07", retry = false) {
  const old = g;

  returnDock = false;
  hushYard();
  clear();
  range = new Range();
  picked = undefined;
  clearRange();
  g = new Game(cores);
  range.configure(g, true);
  if (id !== "gate_07") {
    const m = new Mission(id);
    m.enter(g, range, retry && !!old.mission?.checkpoint, old.mission);
    if (retry) {
      m.retries = (old.mission?.retries ?? 0) + 1;
      g.time = old.time;
      m.tick(g, 0);
    }
  }
  if (roll) roll.gain.value = 0;
  drawCity(g, 0);
  rewardTime = 0;
  for (const p of parts) p.life = 0;
  bank = 0;
  for (const o of playing) o.stop();
  playing.clear();
  if (audio) hum.gain.value = 0;
}
let returnDock = false;
$("retryGrid").onclick = () => {
  g.patrol.finish("left");
  $("play").click();
};
$("back").onclick = () => {
  returnDock = true;
  $("play").click();
};
$("play").onclick = () => {
  init();
  canvas.requestPointerLock()?.catch(() => {
    pending = undefined;
    retryBoss = false;
    $("result").textContent = t("error");
  });
};
function pause() {
  if (mode !== "run") return;
  mode = "pause";
  bank = 0;
  clear();
  show();
  document.exitPointerLock();
  void audio?.suspend();
}
document.onpointerlockchange = () => {
  if (document.pointerLockElement === canvas) {
    try {
      if (retryBoss) reset("atlas_07", true);
      else if (pending) reset(pending);
      else if (mode === "win" || mode === "failure")
        reset(g.mission?.id, mode === "failure");
    } catch {
      document.exitPointerLock();
      reset("gate_07");
      mode = "pause";
      show();
      $("result").textContent = t("loadError");
      return;
    } finally {
      pending = undefined;
      retryBoss = false;
    }
    if (g.patrol.district && returnDock) g.patrol.finish("left");
    if (g.patrol.complete) {
      if (g.patrol.district) {
        for (const s of range.stones)
          if (s.state !== "held" && s.state !== "ready") range.home(s, g);
        for (const f of g.chain.debris) f.life = 0;
        clearRange();
        picked = undefined;
      }
      for (const o of playing) o.stop();
      if (returnDock) g.patrol.leave(g);
      else if (g.patrol.district) g.patrol.enter(g);
      else g.patrol.start(g, true);
      returnDock = false;
      bank = 0;
    }
    clear();
    mode = "run";
    prev = Math.max(prev, performance.now());
    show();
  } else pause();
};
window.onblur = pause;
window.onkeydown = (e) => {
  if (e.repeat || pending) return;
  if (!$("campaignPanel").hidden) {
    if (e.code === "Escape") $("campaignPanel").hidden = true;
    return;
  }
  if (!$("lab").hidden) {
    if (e.code === "Escape") cancelLab();
    return;
  }
  if (mode !== "run") {
    if (e.code === "KeyR" && mode !== "title") {
      reset();
      mode = "pause";
      show();
      void audio?.suspend();
    }
    return;
  }
  if (e.code === "Escape") return pause();
  if (e.code === "KeyR") return reset();
  const grid = g.patrol.grid;
  if (e.code === "KeyE" && g.mission?.use(g)) return;
  if (e.code === "KeyE" && grid?.use(g)) {
    keys.clear();
    return;
  }
  if (grid?.watch) return;
  keys.add(e.code);
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
    const key = (k: string) => +keys.has("Key" + k);
    g.patrol.combo.dash(
      g,
      key("D") - key("A"),
      key("W") - key("S"),
      !!range.held || range.aiming || range.charge !== null,
    );
    return;
  }
  if (e.code === "KeyC") {
    if (g.patrol.active && g.patrol.practice) {
      g.patrol.finish("left");
      clear();
      g.patrol.start(g, true, true);
    } else if (g.patrol.near(g, sight())) {
      if (g.form !== 1) return g.note("human");
      clear();
      g.patrol.start(g, false, true);
    }
    return;
  }
  if (e.code === "KeyF" || e.code === "KeyQ") {
    range.glove(g, e.code, range.selected(g, cam.position, sight()));
    return;
  }
  if (e.code === "KeyE") {
    if (nearLab(g, sight()) && available(g, range)) return lab();
    if (nearPort(g, sight())) {
      if (g.form !== 1) return g.note("human");
      clear();
      picked = undefined;
      g.patrol.enter(g);
      return;
    }
    if (g.patrol.near(g, sight())) {
      if (g.form !== 1) return g.note("human");
      g.patrol.start(g);
      g.yaw = g.face = -Math.PI / 2;
      g.pitch = 0.06;
      return;
    }
    if (canRestore(g, sight())) {
      hushYard();
      g.chain = new Chain(g.chain.attempt + 1, g.chain.won);
      g.note("restored");
      return;
    }
    range.use(g, picked);
    picked = undefined;
    return;
  }
  g.action(e.code);
  if (
    e.code.startsWith("Digit") &&
    !g.shift &&
    g.msg === "space" &&
    g.ttl === 2
  )
    blocked(g);
  if (g.shift) {
    range.drop(g);
    range.cancel();
  }
};
window.onkeyup = (e) => {
  keys.delete(e.code);
  if (e.code === "KeyE") g.mission?.atlas?.cancel();
  if (e.code === "KeyE" && g.patrol.grid?.holding) g.patrol.grid.cancel();
};
document.onmousemove = (e) => {
  if (mode === "run") {
    if (g.patrol.grid?.watch) return;
    g.yaw -= e.movementX * 0.0024;
    g.pitch = clamp(g.pitch + e.movementY * 0.0024, -1.2, 1.21);
  }
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onmousedown = (e) => {
  if (mode !== "run" || g.mission?.collecting) return;
  if (g.patrol.grid?.watch) return;
  if (!e.button) range.down(g);
  if (e.button === 2 && g.form === 1 && !g.shift && !g.patrol.combo.dashLeft)
    range.aiming = true;
};
window.onmouseup = (e) => {
  if (mode !== "run") return;
  if (!e.button) range.up(g, cam.position, sight());
  if (e.button === 2) range.aiming = false;
};
let prev = performance.now(),
  bank = 0;
function combatHud() {
  const p = g.patrol,
    c = p.combo,
    now = p.time;
  const time = (until: number) => Math.max(0, until - now).toFixed(1) + "s";
  const free = !g.attack && !c.slammed && now >= c.recover;
  const canDash =
    free &&
    !range.held &&
    !range.aiming &&
    !g.shift &&
    g.form === 1 &&
    !c.airborne(g);
  const canSlam =
    free &&
    ((g.form === 2 && !g.shift && c.airborne(g)) || c.airShift || c.waiting);
  $("chainCount").textContent = t("combo") + " ×" + c.count;
  $("chainScore").textContent = c.score + "  ·  " + t("peak") + " ×" + c.best;
  $("linkTime").style.width =
    (c.count ? (100 * Math.max(0, c.until - now)) / tuning.link : 0) + "%";
  $("dashTime").textContent =
    t("dash") +
    "   " +
    (now < c.dashReady
      ? time(c.dashReady)
      : t(canDash ? "ready" : "lockedMove"));
  $("slamTime").textContent =
    now < c.recover
      ? t("recover") + "   " + time(c.recover)
      : t("slam") +
        "   " +
        (now < c.slamReady
          ? time(c.slamReady)
          : t(c.queued ? "queued" : canSlam ? "ready" : "lockedMove"));
  if (!range.held) $("keys").textContent = t("combatKeys");
  if (!p.practice) return;
  let guide = "guide" + c.lesson;
  if (range.held) guide = "guideDrop";
  else if (c.queued || c.slammed) guide = "guideSlam";
  else if (c.lesson === 5 && p.bots[1].hp) guide = "guide5";
  else if (c.airShift || c.waiting || (g.form === 2 && c.airborne(g)))
    guide = "guide4";
  else if (c.airborne(g)) guide = "guide3";
  else if (!range.cells && !c.lesson) guide = "guideCharge";
  else if (g.form !== 1 || !p.bots[0].hp) guide = "guideRetry";
  $("training").textContent = t(guide);
}
let effectsFailed = false;
function frame(now: number) {
  const delta = clamp((now - prev) / 1000, 0, 0.1);
  prev = now;
  if (mode === "run") {
    bank += delta;
    const held = (k: string) => +keys.has("Key" + k);
    while (bank >= dt - 1e-9) {
      g.tick(held("D") - held("A"), held("W") - held("S"));
      range.tick(g);
      g.patrol.tick(g, dt);
      g.mission?.tick(g, dt);
      const unlocked = cores.unlocked;
      const added = cores.record(g, range);
      if (added.length) {
        rewardTime = 3.5;
        rewards = added;
        unlockNotice = !unlocked && cores.unlocked;
      }
      bank -= dt;
      g.events.splice(0).forEach(fx);
      g.chain.events.splice(0).forEach(yardFx);
      if (g.patrol.complete || g.mission?.failed || g.stage === 3) {
        bank = 0;
        break;
      }
      for (const p of parts)
        if (p.life > 0) {
          p.life -= dt;
          p.v.y -= 18 * dt;
          p.m.position.addScaledVector(p.v, dt);
          p.m.rotation.x += dt * 3;
          p.m.rotation.z += dt;
        }
    }
    if (roll) {
      const v = g.mission?.wind(g)
        ? 5
        : g.patrol.grid?.wind(g)
          ? strong(g.patrol.time)
            ? 7
            : 2
          : g.stage === 3
            ? 0
            : g.chain.speed;
      wheel.frequency.value = 46 + v * 10;
      roll.gain.value = Math.min(0.11, v * 0.017);
    }
    if (hum) hum.gain.value = g.form === 0 && g.stage !== 3 ? 0.045 : 0;
    if (g.mission?.failed) {
      mode = "failure";
      clear();
      show();
      document.exitPointerLock();
      void audio?.suspend();
    } else if (g.patrol.complete) {
      mode = "patrol" + g.patrol.mode;
      clear();
      show();
      document.exitPointerLock();
    } else if (g.stage === 3) {
      mode = "win";
      show();
      document.exitPointerLock();
      clear();
    }
  }
  let budget = 48 - g.chain.debris.filter((f) => f.life > 0).length;
  for (const p of parts) p.m.visible = p.life > 0 && budget-- > 0;
  drawYard(g.chain);
  renderWorld(g, mode === "title", range.zoom);
  picked = training(g, range, mode === "run" ? delta : 0);
  drawPatrol(g, range);
  drawDistrict(g);
  drawDuct(g, ko);
  drawCity(g, mode === "run" || mode === "win" ? delta : 0);
  if (mode !== "run") challenge(g, range, false);
  if (mode === "run") {
    const selected = range.selected(g, cam.position, sight());
    challenge(g, range, selected);
    const current = range.current(g);
    const air = current && g.form === 1 && !g.shift;
    const ready = air && range.clearSpace(g, current.p);
    const level = range.arenaSelected ? g.patrol.level : g.level;
    const hint = (idx: number, key: string) =>
      t(key) + (range.canResize(g, idx) && range.cells ? "" : " ×");
    const yard = g.x < -21 && g.z > 1;
    const nearLine = g.x > -17 && g.x < -9.5 && g.z > 14 && g.form === 1;
    $("glove").innerHTML =
      t("glove") +
      "　" +
      "◆".repeat(range.cells) +
      "◇".repeat(range.capacity - range.cells) +
      '　<progress max="' +
      range.interval +
      '" value="' +
      (range.cells === range.capacity ? range.interval : range.regen) +
      '"></progress>';
    $("challenge").innerHTML = air
      ? (ready && current.through && range.cells
          ? t("now")
          : t("air") + (ready && range.cells ? "" : " ×")) +
        "　" +
        (1 - current.age).toFixed(2) +
        " s"
      : selected
        ? hint(level - 1, "shrink") + "　" + hint(level + 1, "grow")
        : nearLine
          ? t("ring") +
            "<br>" +
            t(
              g.broken
                ? "done"
                : g.level === 2
                  ? "find"
                  : range.held
                    ? "line"
                    : "fetch",
            )
          : g.x < -5 && g.z > 14 && g.z < 20 && g.form === 1
            ? "↙ " + t("ring")
            : "";
    if (yard && !air)
      $("challenge").textContent = g.chain.invalid
        ? t("restoreFirst")
        : range.held
          ? t("aimLock")
          : g.chain.progress === 3
            ? t("done")
            : t("chainGoal");
    if (shake && !range.aiming && !range.held)
      cam.position.y +=
        Math.sin(now) *
        (g.patrol.shake +
          g.chain.shake * 0.55 +
          g.freeze * 1.5 +
          Math.max(0, 0.12 - range.breakAge) * 0.4);
    const goal =
      g.stage === 2
        ? "exit"
        : g.stage === 1
          ? "gate"
          : g.passed
            ? "terminal"
            : "vent";
    $("objective").textContent =
      t(goal) + (g.stage === 1 ? "   " + g.hits + "/2" : "");
    $("clock").textContent = "GATE 07   /   " + g.time.toFixed(1) + " s";
    $("toast").textContent = canRestore(g, sight())
      ? t("restore")
      : g.ttl > 0
        ? t(g.msg)
        : !g.stage && g.near
          ? t(g.form === 1 ? "use" : "human")
          : picked
            ? t("pick")
            : range.held
              ? t("drop")
              : "";
    $("training").textContent = yard
      ? t("chain") + "　" + g.chain.progress + "/3"
      : g.x > -15 && g.x < -3.4 && g.z > 1 && g.z < 21
        ? t("training") + " " + range.scored.size + "/3"
        : "";
    $("keys").textContent = t(range.held ? "throw" : "keys");
    $("hud").classList.toggle("holding", !!range.held);
    $("power").hidden = range.charge === null;
    $("power").firstElementChild!.setAttribute(
      "style",
      "width:" + range.power * 100 + "%",
    );
    $("power").lastElementChild!.textContent =
      t("power") + " " + Math.round(range.power * 100) + "%";
    const p = new T.Vector3(
      ...{
        vent: [9, 0.15, g.z > 1.2 ? 1.1 : -1.3],
        terminal: [9, 1.65, -4],
        gate: [0, 7, -1],
        exit: [0, 0.4, 21],
      }[goal],
    );
    const distance = p.distanceTo(new T.Vector3(g.x, g.y, g.z));
    const pin = $("pin");
    p.project(cam);
    pin.textContent =
      (p.z > 1 ? (p.x > 0 ? "◀ " : "▶ ") : "◆ ") + distance.toFixed(1) + " m";
    pin.style.left =
      clamp(p.z > 1 ? (p.x > 0 ? 5 : 95) : 50 + p.x * 50, 5, 95) + "%";
    pin.style.top =
      clamp(p.z > 1 ? 47 : (goal === "vent" ? 56 : 45) - p.y * 50, 19, 70) +
      "%";
    pin.hidden = yard || distance < 1.8 || nearLine || !!air;
    const battle = g.patrol;
    if (nearPort(g, sight()))
      $("toast").textContent = t(g.form === 1 ? "enter" : "human");
    else if (
      g.stage === 2 &&
      !battle.active &&
      Math.hypot(g.x - 6, g.z - 20) < 11
    )
      $("training").textContent = t("district") + " · HUMAN + E";
    if (battle.near(g, sight()))
      $("toast").textContent = t(g.form === 1 ? "choose" : "human");
    $("combo").hidden = !battle.active || !!battle.outside;
    if (battle.active) {
      pin.hidden = true;
      $("clock").textContent =
        t(
          battle.district
            ? "district"
            : battle.practice
              ? "practice"
              : "patrol",
        ) +
        "   /   " +
        (battle.time - (battle.practice ? 2 : 0)).toFixed(1) +
        " s";
      $("objective").textContent =
        t("hp") +
        " " +
        battle.hp +
        "   ·   " +
        t("kills") +
        " " +
        battle.kills +
        "/2";
      $("training").textContent = battle.outside
        ? t("exitWarning")
        : battle.time < 2
          ? t("warm")
          : t(
              g.form === 0
                ? "hide"
                : g.form === 2
                  ? "smash"
                  : range.held
                    ? "power"
                    : "combat",
            );
      if (battle.district) {
        $("training").textContent = t(
          battle.time < 3
            ? "intro"
            : battle.kills === 2
              ? "extract"
              : battle.district.kills.length
                ? "intro"
                : "optional",
        );
        if (!air && !range.barrel)
          $("challenge").innerHTML =
            t("environment") +
            " " +
            battle.district.kills.length +
            "  ·  " +
            t("buildings") +
            " " +
            battle.district.count +
            "/2<br>" +
            t("escapePort");
      }
      if (!battle.outside) combatHud();
      if (range.barrel && !air) $("challenge").textContent = t("disabled");
      const grid = battle.grid;
      if (grid) {
        const left = grid.until - battle.time,
          k = grid.focus(g);
        if (grid.inside(g)) {
          $("combo").hidden = true;
          $("clock").textContent = t("gridTitle");
          $("challenge").textContent = grid.watch
            ? t(grid.watch)
            : t("alarms") + " " + grid.alarms;
          $("training").textContent =
            g.z < -18
              ? t(grid.choice || g.x < 50.5 ? "gridExit" : "camHint")
              : g.x < 51.7
                ? t(strong(battle.time) ? "fanHigh" : "fanLow")
                : g.x < 55.5
                  ? [0, 1]
                      .map((i) => i + 1 + " " + t(phase(battle.time, i)))
                      .join("   ")
                  : t("relay");
          $("keys").textContent = grid.watch
            ? t("leaveCam")
            : t("gridTitle") + "  /  MICRO";
          if (g.ttl <= 0)
            $("toast").textContent = grid.watch
              ? t("leaveCam")
              : k === "weapons" || k === "drive"
                ? t(k) +
                  " 15s · " +
                  battle.living.length +
                  " " +
                  t("alive") +
                  " · " +
                  t("pickOne") +
                  " " +
                  Math.floor((grid.held / 0.6) * 100) +
                  "%"
                : k
                  ? t(k)
                  : !battle.living.length
                    ? t("extract")
                    : "";
        }
        if (battle.circuit)
          $("objective").textContent =
            t(battle.circuit) +
            " " +
            left.toFixed(1) +
            "s " +
            (left <= 3 ? t("restoreGrid") : "");
      }
    } else if (inside(g) && g.x < 29)
      $("training").textContent = t("patrol") + "  •  E";
    if (nearLab(g, sight()) && available(g, range))
      $("toast").textContent = "E  " + $("labOpen").textContent;
    if (g.mission) status(g, range, ko, selected);
    const sizes = ["MICRO", "HUMAN", "TITAN"]
      .map(
        (k, i) =>
          '<span class="' +
          (g.target === i ? "active" : "") +
          '">' +
          (i + 1) +
          "　" +
          k +
          "</span>",
      )
      .join("");
    if ($("sizes").innerHTML !== sizes) $("sizes").innerHTML = sizes;
  }
  burstHud(g, ko);
  if (mode !== "pause" && $("lab").hidden) rewardTime -= delta;
  $("session").textContent = cores.session
    ? ko
      ? "이 세션에서만 유지됩니다"
      : "Saved for this session only"
    : "";
  $("reward").textContent =
    rewardTime > 0 && $("lab").hidden
      ? (ko ? "코어 +" : "Core +") +
        rewards.length +
        " · " +
        reason(rewards, ko) +
        (unlockNotice
          ? ko
            ? " · 크기 폭발 해금"
            : " · SIZE BURST unlocked"
          : "")
      : "";
  liftDetail(g);
  if (!effectsFailed)
    try {
      paintEffects(g, range);
    } catch (err) {
      if (!effectsFailed) console.warn("VFX", err);
      effectsFailed = true;
    }
  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
range.configure(g, true);
show();
requestAnimationFrame(frame);
