import type { Emotion } from '../engine/emotions';

// D major pentatonic across a few octaves: nothing can sound wrong.
const SCALE = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];

export interface SoundPrefs {
  enabled: boolean;
  ambience: boolean;
  keys: boolean;
  chimes: boolean;
  volume: number;
}

/** Everything is synthesised with Web Audio: no files, nothing fetched. */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private rainGain!: GainNode;
  private chimeBus!: GainNode;
  private brown!: AudioBuffer;
  private white!: AudioBuffer;
  private prefs: SoundPrefs = { enabled: false, ambience: true, keys: true, chimes: true, volume: 0.6 };
  private noteIndex = 5;

  setPrefs(p: SoundPrefs) {
    this.prefs = p;
    if (p.enabled) this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(p.enabled ? p.volume : 0, now, 0.3);
    if (p.enabled && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Must run inside a user gesture the first time (browsers block autoplay). */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.prefs.enabled ? this.prefs.volume : 0;
    this.master.connect(ctx.destination);

    this.white = this.noiseBuffer(false);
    this.brown = this.noiseBuffer(true);

    // Wind: brown noise through a wandering band-pass.
    const wind = ctx.createBufferSource();
    wind.buffer = this.brown;
    wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 400;
    this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();

    // Rain: filtered white noise.
    const rain = ctx.createBufferSource();
    rain.buffer = this.white;
    rain.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(hp).connect(lp).connect(this.rainGain).connect(this.master);
    rain.start();

    // Chimes go through a soft feedback delay for space.
    this.chimeBus = ctx.createGain();
    this.chimeBus.gain.value = 1;
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.38;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2200;
    this.chimeBus.connect(this.master);
    this.chimeBus.connect(delay);
    delay.connect(damp).connect(fb).connect(delay);
    damp.connect(this.master);
  }

  private noiseBuffer(brown: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  /** Called every frame with the weather. */
  setAmbience(wind: number, rain: number, time: number) {
    if (!this.ctx || !this.prefs.enabled) return;
    const now = this.ctx.currentTime;
    const on = this.prefs.ambience ? 1 : 0;
    this.windGain.gain.setTargetAtTime(on * (0.05 + Math.min(1, wind) * 0.22), now, 0.5);
    this.windFilter.frequency.setTargetAtTime(280 + wind * 500 + Math.sin(time * 0.23) * 120 + Math.sin(time * 0.071) * 80, now, 0.6);
    this.rainGain.gain.setTargetAtTime(on * Math.min(1, rain) * 0.16, now, 0.6);
  }

  key() {
    if (!this.ctx || !this.prefs.enabled || !this.prefs.keys) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.white;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 1600;
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random() * 2, 0.06);
  }

  chime(emotion: Emotion) {
    if (!this.ctx || !this.prefs.enabled || !this.prefs.chimes) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Wander the scale gently; feelings pull the register up or down.
    this.noteIndex += Math.round((Math.random() - 0.5) * 4);
    const bias = emotion === 'sadness' ? -3 : emotion === 'joy' || emotion === 'release' ? 3 : emotion === 'anger' ? -4 : 0;
    this.noteIndex = Math.max(0, Math.min(SCALE.length - 1, this.noteIndex));
    const idx = Math.max(0, Math.min(SCALE.length - 1, this.noteIndex + bias));
    const f = SCALE[idx];
    const vol = emotion === 'anger' ? 0.035 : 0.05;
    for (const [mult, type, amp] of [
      [1, 'sine', 1],
      [2, 'triangle', 0.18],
      [3.01, 'sine', 0.06],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      o.connect(g).connect(this.chimeBus);
      o.start(t);
      o.stop(t + 2.7);
    }
  }

  /** A low swell for letting go of everything. */
  swell() {
    if (!this.ctx || !this.prefs.enabled || !this.prefs.chimes) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03, t + 0.6 + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      o.connect(g).connect(this.chimeBus);
      o.start(t + i * 0.12);
      o.stop(t + 4.7);
    });
  }

  thunder(power: number) {
    if (!this.ctx || !this.prefs.enabled || !this.prefs.ambience) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.35 + Math.random() * 1.1;
    const src = ctx.createBufferSource();
    src.buffer = this.brown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140 + power * 80;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * power, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.2 * power, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t, Math.random(), 3.3);
  }
}
