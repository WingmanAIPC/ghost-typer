import type { Emotion } from '../engine/emotions';

type Channel = 'storm' | 'rain' | 'fog' | 'warm' | 'clear' | 'turb' | 'gust' | 'glow';

const HALF_LIFE: Record<Channel, number> = {
  storm: 11,
  rain: 13,
  fog: 11,
  warm: 10,
  clear: 9,
  turb: 8,
  gust: 2.2,
  glow: 1.6,
};

const CHANNELS = Object.keys(HALF_LIFE) as Channel[];

export interface WeatherEvents {
  lightning: { x: number; y: number; power: number } | null;
}

/**
 * The emotional weather. Words push channels up; everything decays back to a
 * quiet sky on its own, the way a feeling passes if you let it.
 */
export class Weather {
  /** target values (pushed by words, decaying) */
  t: Record<Channel, number> = { storm: 0, rain: 0, fog: 0, warm: 0, clear: 0, turb: 0, gust: 0, glow: 0 };
  /** smoothed values (what the sky actually shows) */
  v: Record<Channel, number> = { storm: 0, rain: 0, fog: 0, warm: 0, clear: 0, turb: 0, gust: 0, glow: 0 };

  wind: [number, number] = [0, 0];
  windSpeed = 0.02;
  flash = 0;
  flashPos: [number, number] = [0.5, 0.8];
  private flashQueue: { at: number; power: number }[] = [];
  private clock = 0;
  private energy = 0;

  impulse(emotion: Emotion, intensity = 1, allowFlash = true): WeatherEvents {
    const t = this.t;
    const i = intensity;
    let lightning: WeatherEvents['lightning'] = null;
    switch (emotion) {
      case 'anger':
        t.storm += 0.2 * i;
        t.turb += 0.06 * i;
        t.clear *= 0.7;
        if (allowFlash && t.storm > 0.55 && Math.random() < 0.3 * i) lightning = this.strike(0.8);
        break;
      case 'sadness':
        t.rain += 0.2 * i;
        t.storm += 0.025 * i;
        t.warm *= 0.8;
        break;
      case 'anxiety':
        t.fog += 0.16 * i;
        t.turb += 0.22 * i;
        break;
      case 'calm':
        t.clear += 0.24 * i;
        t.storm *= 0.82;
        t.fog *= 0.82;
        t.turb *= 0.75;
        break;
      case 'joy':
        t.warm += 0.24 * i;
        t.clear += 0.07 * i;
        t.rain *= 0.85;
        break;
      case 'release':
        t.gust = 1;
        t.glow = 1;
        t.storm *= 0.45;
        t.rain *= 0.5;
        t.fog *= 0.45;
        t.turb *= 0.4;
        t.clear += 0.3;
        break;
      default:
        break;
    }
    for (const c of CHANNELS) t[c] = Math.min(1, t[c]);
    return { lightning };
  }

  /** A big exhale: clear most of the sky. */
  letGo() {
    this.impulse('release', 1);
    this.t.clear = Math.min(1, this.t.clear + 0.5);
    this.t.storm *= 0.3;
    this.t.rain *= 0.3;
    this.t.fog *= 0.3;
  }

  private strike(power: number): WeatherEvents['lightning'] {
    const x = 0.15 + Math.random() * 0.7;
    const y = 0.6 + Math.random() * 0.35;
    this.flashPos = [x, y];
    this.flashQueue.push({ at: this.clock, power }, { at: this.clock + 0.11, power: power * 0.55 });
    if (Math.random() < 0.5) this.flashQueue.push({ at: this.clock + 0.26, power: power * 0.35 });
    return { x, y, power };
  }

  /**
   * @param wpm current typing speed, which drives the wind
   */
  update(dt: number, wpm: number, calm: boolean): WeatherEvents {
    this.clock += dt;
    const t = this.t;
    for (const c of CHANNELS) {
      t[c] *= Math.pow(0.5, dt / HALF_LIFE[c]);
      // Ease the visible value toward the target (faster rise than fall).
      const rate = t[c] > this.v[c] ? 2.2 : 0.9;
      this.v[c] += (t[c] - this.v[c]) * (1 - Math.exp(-rate * dt));
    }

    const targetEnergy = Math.min(1, wpm / 110);
    this.energy += (targetEnergy - this.energy) * (1 - Math.exp(-1.5 * dt));

    const v = this.v;
    this.windSpeed = 0.018 + this.energy * 0.05 + v.gust * 0.22 + v.storm * 0.035 + v.turb * 0.03;
    if (calm) this.windSpeed *= 0.6;
    this.wind[0] += this.windSpeed * dt;
    this.wind[1] += this.windSpeed * 0.22 * dt;

    let lightning: WeatherEvents['lightning'] = null;
    if (!calm && v.storm > 0.42) {
      const chancePerSec = (v.storm - 0.38) * 0.45;
      if (Math.random() < chancePerSec * dt) lightning = this.strike(0.5 + v.storm * 0.5);
    }

    // Flash envelope
    this.flash *= Math.exp(-dt * 14);
    while (this.flashQueue.length && this.flashQueue[0].at <= this.clock) {
      const f = this.flashQueue.shift()!;
      this.flash = Math.max(this.flash, calm ? f.power * 0.25 : f.power);
    }
    return { lightning };
  }

  /** Energy 0..1 from typing speed (smoothed). */
  get typingEnergy() {
    return this.energy;
  }

  /** A short description of the sky right now, for the HUD. */
  describe(): { key: 'storm' | 'rain' | 'fog' | 'warm' | 'clear' | 'still'; label: string } {
    const v = this.v;
    const entries: ['storm' | 'rain' | 'fog' | 'warm' | 'clear', number][] = [
      ['storm', v.storm],
      ['rain', v.rain],
      ['fog', Math.max(v.fog, v.turb * 0.8)],
      ['warm', v.warm],
      ['clear', v.clear],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    const [key, val] = entries[0];
    if (val < 0.15) return { key: 'still', label: 'still sky' };
    const labels = {
      storm: val > 0.55 ? 'storm overhead' : 'clouds darkening',
      rain: val > 0.55 ? 'steady rain' : 'light rain',
      fog: val > 0.55 ? 'restless wind' : 'mist rolling in',
      warm: val > 0.55 ? 'golden light' : 'warming',
      clear: val > 0.55 ? 'clear skies' : 'clearing',
    } as const;
    return { key, label: labels[key] };
  }
}
