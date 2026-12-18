import {
  theme,
  bed,
  beat,
  instrument,
  patch,
  type Style,
  type Surface,
} from "./score.ts";
export const defaults = [80, 52, 49, 85, 85];
export type Mix = { levels: number[]; small: boolean; enabled: boolean };
export type Pos = { x: number; y: number; z: number };
type Voice = {
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
  filter: BiquadFilterNode;
  key: string;
  rank: number;
  bus: number;
  end: number;
};
function ramp(p: AudioParam, value: number, t: number, d = 0.025) {
  p.cancelScheduledValues(t);
  p.setValueAtTime(p.value, t);
  p.linearRampToValueAtTime(value, t + d);
}
export class Mixer {
  master: GainNode;
  groups: GainNode[] = [];
  private ducks: GainNode[] = [];
  private bass: BiquadFilterNode;
  private punch: BiquadFilterNode;
  private cache = new Map<string, AudioBuffer>();
  private variants = new Map<string, number>();
  voices = new Set<Voice>();
  loops = new Map<string, Voice>();
  used = new Set<string>();
  peak = 0;
  beatIndex = 0;
  next = 0;
  duckUntil = 0;
  head: Pos = { x: 0, y: 0, z: 0 };
  yaw = 0;
  constructor(
    readonly ctx: BaseAudioContext,
    m: Mix,
  ) {
    const c = ctx;
    this.master = c.createGain();
    this.bass = c.createBiquadFilter();
    this.bass.type = "lowshelf";
    this.bass.frequency.value = 95;
    this.punch = c.createBiquadFilter();
    this.punch.type = "peaking";
    this.punch.frequency.value = 190;
    this.punch.Q.value = 0.78;
    const limiter = c.createWaveShaper();
    limiter.curve = Float32Array.from({ length: 8193 }, (_, i) => {
      const x = (i - 4096) / 4096,
        a = Math.abs(x);
      return (
        Math.sign(x) *
        (a < 0.66 ? a : 0.66 + 0.21 * Math.tanh((a - 0.66) / 0.21))
      );
    });
    this.master
      .connect(this.bass)
      .connect(this.punch)
      .connect(limiter)
      .connect(c.destination);
    for (let i = 0; i < 4; i++) {
      const group = c.createGain(),
        duck = c.createGain();
      this.groups.push(group);
      this.ducks.push(duck);
      duck.connect(group).connect(this.master);
    }
    this.apply(m, true);
  }
  apply(m: Mix, first = false) {
    const adjust = (p: AudioParam, v: number) => {
      if (first) p.value = v;
      else ramp(p, v, this.ctx.currentTime);
    };
    adjust(this.master.gain, m.enabled ? m.levels[0] / 100 : 0);
    this.groups.forEach((g, i) => adjust(g.gain, m.levels[i + 1] / 100));
    adjust(this.bass.gain, m.small ? -12 : 0);
    adjust(this.punch.gain, m.small ? 4 : 0);
  }
  duck() {
    const t = this.ctx.currentTime;
    this.duckUntil = t + 0.38;
    for (const b of this.ducks.slice(0, 2)) {
      ramp(b.gain, 0.595, t, 0.018);
      b.gain.setValueAtTime(0.595, t + 0.18);
      b.gain.linearRampToValueAtTime(1, t + 0.38);
    }
  }
  private stop(o: Voice) {
    if (!this.voices.delete(o)) return;
    if (this.loops.get(o.key) === o) this.loops.delete(o.key);
    o.src.onended = null;
    o.src.stop();
    for (const node of [o.src, o.gain, o.pan, o.filter]) node.disconnect();
  }
  clear(prefix = "") {
    for (const o of this.voices) if (o.key.startsWith(prefix)) this.stop(o);
    if (!prefix) {
      this.next = this.ctx.currentTime;
      this.beatIndex = 0;
      for (const b of this.ducks) ramp(b.gain, 1, this.ctx.currentTime);
      this.used.clear();
    }
  }
  private start(
    bus: number,
    key: string,
    sample: string,
    rank: number,
    amp: number,
    rate: number,
    pan: number,
    when: number,
    loop = false,
    material: Surface = "steel",
  ) {
    const c = this.ctx;
    if (loop && this.loops.size >= 16) return;
    if (!loop) {
      const group = Array.from(this.voices).filter(
        (o) => !o.src.loop && (bus === 0 ? o.bus === 0 : o.bus !== 0),
      );
      const limit = bus === 0 ? 20 : bus === 3 ? 24 : 20;
      if (group.length >= limit) {
        const weakest = group.reduce((a, b) => (a.rank <= b.rank ? a : b));
        if (weakest.rank > rank || (bus !== 3 && weakest.bus === 3)) return;
        this.stop(weakest);
      }
      if (bus > 0)
        this.peak = Math.max(this.peak, Math.min(24, group.length + 1));
    }
    const src = c.createBufferSource(),
      gain = c.createGain(),
      stereo = c.createStereoPanner(),
      filter = c.createBiquadFilter();
    const id = bus + sample + material;
    let buffer = this.cache.get(id);
    if (!buffer) {
      buffer = loop
        ? bed(c, sample)
        : bus === 0
          ? instrument(c, sample)
          : patch(c, sample, material);
      this.cache.set(id, buffer);
    }
    src.buffer = buffer;
    src.loop = loop;
    src.playbackRate.value = rate;
    filter.frequency.value = Math.min(19500, c.sampleRate * 0.45);
    gain.gain.value = amp;
    stereo.pan.value = pan;
    src.connect(filter).connect(stereo).connect(gain).connect(this.ducks[bus]);
    const o = {
      src,
      gain,
      pan: stereo,
      filter,
      key,
      rank,
      bus,
      end: when + buffer.duration / rate,
    };
    this.voices.add(o);
    if (loop) this.loops.set(key, o);
    src.onended = () => this.stop(o);
    src.start(when);
    return o;
  }
  spatial(at?: Pos) {
    if (!at) return { level: 1, pan: 0 };
    const dx = at.x - this.head.x,
      dz = at.z - this.head.z,
      d = Math.hypot(dx, dz, at.y - this.head.y);
    return {
      level: 1 / (1 + d * 0.065),
      pan:
        (0.91 * (Math.cos(this.yaw) * dx - Math.sin(this.yaw) * dz)) /
        Math.max(0.25, Math.hypot(dx, dz)),
    };
  }
  play(
    name: string,
    key = name,
    at?: Pos,
    volume = 0.38,
    material: Surface = "steel",
    alert = false,
    priority = 2,
  ) {
    const { level, pan } = this.spatial(alert ? undefined : at);
    const i = ((this.variants.get(name) ?? -1) + 1) % 3;
    this.variants.set(name, i);
    const rate = alert ? 1 : [1, 0.937, 1.065][i];
    if (alert) this.duck();
    return this.start(
      alert ? 3 : 2,
      key,
      name,
      alert ? 10 : priority + level,
      volume * level,
      rate,
      pan,
      this.ctx.currentTime,
      false,
      material,
    );
  }
  sustain(
    key: string,
    sample: string,
    volume: number,
    rate = 1,
    at?: Pos,
    blocked = false,
    bus = 1,
  ) {
    this.used.add(key);
    const t = this.ctx.currentTime;
    const o =
      this.loops.get(key) ??
      this.start(bus, key, sample, 5, 0, rate, 0, t, true);
    if (!o) return;
    const { level, pan } = this.spatial(at);
    o.gain.gain.setTargetAtTime(
      volume * level * (blocked ? 0.45 : 1),
      t,
      0.035,
    );
    o.pan.pan.setTargetAtTime(pan, t, 0.03);
    o.filter.frequency.setTargetAtTime(blocked ? 620 : 16000, t, 0.07);
    o.src.playbackRate.setTargetAtTime(rate, t, 0.02);
  }
  prune() {
    for (const [k, v] of this.loops) if (!this.used.has(k)) this.stop(v);
    this.used.clear();
  }
  themeNote(i: number) {
    this.start(
      0,
      "ending",
      "gate_07/" + theme[i],
      1,
      0.46,
      1,
      0,
      this.ctx.currentTime,
    );
  }
  music(style: Style, intensity: number) {
    const now = this.ctx.currentTime;
    if (this.next < now - 0.08) this.next = now;
    while (this.next <= now + 0.11) {
      const at = Math.max(this.next, now);
      beat(style, this.beatIndex++, intensity, (id, delay, pan) => {
        this.start(0, "music", id, 1, 0.225, 1, pan, at + delay);
      });
      this.next += 0.5;
    }
  }
}
