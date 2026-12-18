export type Pairs = Record<string, readonly string[]>;
export function translate(dict: Pairs, key: string, ko: boolean) {
  const pair = Object.hasOwn(dict, key) ? dict[key] : undefined;
  const text = pair?.[+ko];
  if (text?.trim()) return text;
  console.warn("[i18n] Missing " + (ko ? "ko" : "en") + " translation", key);
  return pair?.[0] || (ko ? "목표를 확인하세요" : "Check the objective");
}
export const signs: Pairs = {
  range: ["RANGE", "투척장"],
  rangeLeft: ["← RANGE", "← 투척장"],
  ring: ["RING", "고리"],
  gate: ["G A T E", "철 문"],
  sector: ["SECTOR  07", "07 구역"],
  exit: ["EXIT", "탈출"],
  sentinel: ["SENTINEL", "경비 로봇"],
  patrol: ["PATROL   /   05", "경비 구역   /   05"],
  patrolLeft: ["05   PATROL  →", "05   경비 구역  →"],
  intro: ["05  /  PATROL", "05  /  경비 구역"],
  lab: ["⬡  CORE LAB", "⬡  코어 연구실"],
  relay: ["⚡ RELAY", "⚡ 제어기"],
  auto: ["AUTO", "자동"],
  chain: ["CHAIN   /   04", "연쇄 파괴   /   04"],
  west: ["←  CHAIN  04", "←  연쇄 파괴  04"],
  line: ["04   /   CHAIN", "04   /   연쇄 파괴"],
  iron: ["03   /   IRONWORKS", "03   /   철강 산업단지"],
  switch: ["ON", "전원"],
  checkpoint: ["CP", "복귀 지점"],
  micro: ["MICRO", "초소형"],
  hatch: ["MICRO    ↓", "초소형    ↓"],
  pipe: ["MICRO   →   B", "초소형   →   B"],
  low: ["01     /     5 M     × TITAN", "01   /   5 m   거대화 금지"],
};
