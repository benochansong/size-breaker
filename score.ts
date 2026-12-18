// Original synthesis. A patch combines damped partials, swept tones and filtered noise.
// All delays and reflections are baked into a single voice, including the late steel tail.
type Layer = [
  hz: number,
  endHz: number,
  seconds: number,
  level: number,
  delay?: number,
  noise?: number,
  attack?: number,
];
const tau = Math.PI * 2;
export function bake(c: BaseAudioContext, layers: Layer[], loop = false) {
  const rate = 24000,
    size = Math.ceil(rate * Math.max(...layers.map((l) => l[2] + (l[4] ?? 0))));
  const buffer = c.createBuffer(1, size, rate),
    data = buffer.getChannelData(0);
  let seed = 179;
  for (const [f, to, d, v, start = 0, noise = 0, attack = 0.003] of layers) {
    let p = 0,
      low = 0;
    for (
      let i = 0, j = Math.round(start * rate);
      i < d * rate && j < size;
      i++, j++
    ) {
      const t = i / rate,
        u = t / d;
      p +=
        (tau *
          (f +
            (to - f) *
              (loop ? 0.5 - 0.5 * Math.cos(tau * u) : 1 - (1 - u) ** 3))) /
        rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      low += (seed / 2147483648 - 1 - low) * noise;
      const env = loop
        ? 0.78 - 0.22 * Math.cos(tau * u)
        : Math.min(1, t / attack) * (1 - u) ** 2;
      data[j] += v * env * (noise ? low : Math.sin(p));
    }
  }
  if (loop)
    for (let i = 0; i < 120; i++) {
      const a = i / 120;
      data[i] *= a;
      data[size - 1 - i] *= a;
    }
  return buffer;
}
export type Surface =
  | "rubber"
  | "steel"
  | "glass"
  | "concrete"
  | "wood"
  | "armor"
  | "truck";
const resonances = {
  rubber: 132,
  steel: 642,
  glass: 1670,
  concrete: 228,
  wood: 347,
  armor: 908,
  truck: 385,
};
export function patch(
  c: BaseAudioContext,
  name: string,
  material: Surface = "steel",
) {
  const f = resonances[material],
    hard = ["glass", "steel", "armor", "truck"].includes(material);
  const ring: Layer = [f, f * 0.98, hard ? 0.34 : 0.095, 0.24, 0.012];
  const snap: Layer = [0, 0, 0.08, 0.42, 0, 0.82];
  const sub: Layer = [145, 42, 0.52, 0.54];
  const wash: Layer = [0, 0, 0.67, 0.65, 0, 0.08];
  const ping = (hz: number, d = 0.35): Layer => [hz, hz, d, 0.34];
  const bank: Record<string, Layer[]> = {
    micro: [
      [0, 0, 0.066, 0.56, 0, 0.68],
      [3100, 2170, 0.038, 0.15, 0.012],
      [f * 2, f * 2, 0.06, 0.12],
    ],
    boot: [[175, 98, 0.14, 0.38], snap, ring, [1630, 1010, 0.079, 0.12, 0.072]],
    titan: [
      sub,
      [83, 36, 0.94, 0.31],
      wash,
      ring,
      [162, 145, 1.02, 0.27, 0.17],
      [314, 295, 0.7, 0.12, 0.26],
    ],
    grow: [[340, 49, 0.71, 0.41], snap, [600, 110, 0.56, 0.22, 0.045]],
    shrink: [
      [0, 0, 0.34, 0.52, 0, 0.27, 0.22],
      [480, 1440, 0.31, 0.22, 0.05],
      [1620, 1620, 0.13, 0.35, 0.25],
    ],
    denied: [
      [272, 128, 0.12, 0.26],
      [170, 120, 0.07, 0.21, 0.09],
    ],
    swing: [[0, 0, 0.23, 0.6, 0, 0.15, 0.08]],
    rush: [
      [0, 0, 0.36, 0.8, 0, 0.12, 0.07],
      [350, 75, 0.3, 0.17],
    ],
    hit: [snap, ring, [f * 0.46, f * 0.44, 0.21, 0.24]],
    heavy: [sub, ring, snap, [f * 0.5, f * 0.47, 0.46, 0.26, 0.06]],
    shatter: [
      sub,
      wash,
      snap,
      [f, f * 0.31, 0.68, 0.32, 0.06],
      [0, 0, 0.47, 0.31, 0.2, 0.5],
    ],
    wood: [
      [340, 88, 0.16, 0.43],
      snap,
      [0, 0, 0.25, 0.44, 0.065, 0.71],
      [470, 220, 0.16, 0.25, 0.11],
    ],
    collapse: [
      sub,
      wash,
      [74, 38, 1.48, 0.38, 0.13],
      [0, 0, 0.54, 0.38, 0.24, 0.3],
      [430, 185, 0.42, 0.22, 0.18],
    ],
    burst: [
      [68, 180, 0.37, 0.36],
      sub,
      [0, 0, 0.82, 0.65, 0.04, 0.18],
      [410, 920, 0.52, 0.17, 0.035],
    ],
    pulse: [[1120, 85, 0.28, 0.41], snap, [210, 60, 0.21, 0.27]],
    vent: [
      [0, 0, 0.48, 0.6, 0, 0.55],
      [860, 110, 0.32, 0.21],
    ],
    open: [ping(587), [880, 880, 0.43, 0.27, 0.105]],
    cut: [[1300, 300, 0.29, 0.3], snap],
    trip: [[490, 211, 0.41, 0.39], snap],
    warning: [ping(980, 0.12), [980, 980, 0.14, 0.31, 0.14]],
    laser: [ping(1340, 0.14), ping(670, 0.28)],
    go: [[640, 390, 0.25, 0.27]],
    ready: [ping(1175, 0.18), [1760, 1760, 0.26, 0.29, 0.065]],
    pick: [ping(883, 0.11), snap],
    clock: [ping(932, 0.1)],
    A: [ping(587)],
    B: [ping(880)],
    alarm: [
      [510, 1140, 0.35, 0.32],
      [512, 1142, 0.38, 0.2, 0.1],
    ],
    win: [
      ping(294, 0.95),
      [440, 440, 0.83, 0.23, 0.14],
      [587, 587, 0.7, 0.27, 0.26],
    ],
    power: [
      [550, 56, 1.12, 0.31],
      [0, 0, 0.81, 0.37, 0.29, 0.14],
      [123, 76, 0.68, 0.23, 0.58],
    ],
    hinge: [[221, 102, 0.7, 0.2], [560, 289, 0.45, 0.13, 0.18], wash],
  };
  return bake(c, bank[name] ?? bank.hit);
}
export function bed(c: BaseAudioContext, name: string) {
  const bank: Record<string, Layer[]> = {
    sea: [
      [0, 0, 3, 0.93, 0, 0.053],
      [0, 0, 3, 0.13, 0, 0.42],
    ],
    wind: [
      [0, 0, 2, 0.74, 0, 0.14],
      [246, 249, 2, 0.045],
    ],
    engine: [
      [59, 61, 2, 0.3],
      [118, 122, 2, 0.13],
      [0, 0, 2, 0.4, 0, 0.045],
    ],
    electric: [
      [100, 100, 2, 0.18],
      [201, 201, 2, 0.12],
      [302, 302, 2, 0.06],
    ],
    furnace: [
      [0, 0, 2, 1, 0, 0.065],
      [47, 50, 2, 0.18],
      [0, 0, 2, 0.2, 0, 0.64],
    ],
    chain: [
      [0, 0, 0.25, 0.45, 0, 0.38],
      [292, 332, 0.25, 0.12],
      [174, 170, 0.25, 0.17],
    ],
    pump: [
      [71, 73, 1, 0.26],
      [147, 147, 1, 0.14],
      [0, 0, 1, 0.55, 0, 0.055],
    ],
    charge: [
      [304, 312, 0.5, 0.26],
      [608, 624, 0.5, 0.12],
      [0, 0, 0.5, 0.18, 0, 0.4],
    ],
    roll: [
      [62, 66, 0.25, 0.29],
      [118, 122, 0.25, 0.17],
      [0, 0, 0.25, 0.82, 0, 0.095],
    ],
    flight: [
      [0, 0, 0.5, 0.45, 0, 0.22],
      [760, 808, 0.5, 0.15],
    ],
    draw: [
      [435, 437, 1, 0.12],
      [872, 874, 1, 0.08],
      [0, 0, 1, 0.64, 0, 0.15],
    ],
  };
  return bake(c, bank[name] ?? bank.engine, true);
}
// D A C E, 120 bpm, four bars. Bass moves through Dm, Bb, F and C.
export const theme = [293.665, 440, 523.251, 659.255];
export type Style =
  | "gate_07"
  | "prism_lab"
  | "ironworks"
  | "skyline_link"
  | "atlas_07"
  | "coolant"
  | "chase";
export function instrument(c: BaseAudioContext, id: string) {
  const [style, index] = id.split("/");
  const f = Number(index);
  const voices: Record<string, Layer[]> = {
    gate_07: [
      [f, f, 0.74, 0.42],
      [f * 2.71, f * 2.71, 0.31, 0.14],
      [f * 4.11, f * 4.11, 0.13, 0.07],
    ],
    prism_lab: [
      [f, f, 1, 0.33, 0, 0, 0.023],
      [f * 2, f * 2, 0.56, 0.14],
      [f * 1.005, f * 1.005, 0.49, 0.2, 0.23],
    ],
    ironworks: [
      [f / 2, f / 2, 0.39, 0.43],
      [f, f, 0.27, 0.23],
      [0, 0, 0.08, 0.18, 0, 0.34],
    ],
    skyline_link: [
      [f, f, 1.49, 0.29, 0, 0, 0.11],
      [f * 0.75, f * 0.75, 1.41, 0.24, 0, 0, 0.14],
      [f * 1.003, f * 1.003, 1.4, 0.15, 0.08, 0, 0.16],
    ],
    atlas_07: [
      [f / 2, f / 2, 0.72, 0.38],
      [f / 4, f / 4, 0.91, 0.33],
      [f * 1.41, f * 1.41, 0.15, 0.2],
    ],
    coolant: [
      [f / 2, f / 2, 0.41, 0.29],
      [f / 2, f / 2, 0.38, 0.18, 0.22],
      [91, 53, 0.25, 0.22],
    ],
    chase: [
      [f * 2, f * 2, 0.17, 0.24],
      [f, f, 0.22, 0.3],
    ],
    bass: [
      [f, f, 0.57, 0.45],
      [f * 2, f * 2, 0.38, 0.17],
    ],
    drum: [
      [146, 48, 0.32, 0.52],
      [0, 0, 0.07, 0.29, 0, 0.39],
      [710, 520, 0.098, 0.13],
    ],
    hat: [
      [0, 0, 0.13, 0.36, 0, 0.9],
      [1880, 1850, 0.072, 0.065],
    ],
  };
  return bake(c, voices[style]);
}
export function beat(
  style: Style,
  n: number,
  intensity: number,
  play: (id: string, offset: number, pan: number) => void,
) {
  const i = n % 16,
    k = i % 4;
  const melody = [0, -1, 1, 2, 3, -1, 2, -1, 0, 1, -1, 2, 3, 2, 1, -1];
  const note = melody[i];
  if (note >= 0) play(style + "/" + theme[note], 0, k % 2 ? 0.32 : -0.32);
  if (style === "chase" && k % 2 === 0)
    play(style + "/" + theme[(i + 1) % 4], 0.25, 0.4);
  if (k === 0 || (intensity >= 1 && k === 2) || (intensity === 2 && k === 3))
    play("bass/" + [73.416, 58.27, 87.307, 65.406][i >> 2], 0, 0);
  if (intensity || style === "ironworks") play("hat/0", 0.25, 0.31);
  if (intensity === 2 || (style === "atlas_07" && k % 2 === 0))
    play("drum/0", 0, 0);
}
