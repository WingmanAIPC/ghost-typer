import { SoundEngine } from '../audio/sound';
import type { Emotion } from '../engine/emotions';
import { SkyRenderer } from '../sky/SkyRenderer';
import { PALETTES, blendPalette, clonePalette, type Palette, type ThemeName } from '../sky/themes';
import { spawnGhost } from './ghosts';
import { Particles } from './particles';
import { Weather } from './weather';

interface Mount {
  sky: HTMLCanvasElement;
  particles: HTMLCanvasElement;
  ghosts: HTMLElement;
  flash: HTMLElement;
}

/**
 * Owns the animated world (sky, weather, particles, sound) and its frame loop.
 * React talks to it through the small set of methods below.
 */
class Scene {
  readonly weather = new Weather();
  readonly sound = new SoundEngine();
  private sky: SkyRenderer | null = null;
  private particles: Particles | null = null;
  private ghosts: HTMLElement | null = null;
  private flashEl: HTMLElement | null = null;
  private raf = 0;
  private last = 0;
  private time = Math.random() * 100;
  private palette: Palette = clonePalette(PALETTES.night);
  private target: Palette = PALETTES.night;
  private paletteReady = false;
  calm = false;
  breath = 0;
  wpm = 0;
  hasWebGL = true;

  mount(m: Mount) {
    this.sky = SkyRenderer.create(m.sky);
    this.hasWebGL = !!this.sky;
    this.particles = new Particles(m.particles);
    this.ghosts = m.ghosts;
    this.flashEl = m.flash;
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      this.frame(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  unmount() {
    cancelAnimationFrame(this.raf);
  }

  setTheme(name: ThemeName) {
    this.target = PALETTES[name];
    if (!this.paletteReady) {
      this.palette = clonePalette(this.target);
      this.paletteReady = true;
    }
  }

  private frame(now: number) {
    const dtMs = Math.min(100, now - this.last);
    this.last = now;
    const dt = dtMs / 1000;
    this.time += dt * (this.calm ? 0.6 : 1);
    this.sky?.reportFrame(dtMs);

    this.palette = blendPalette(this.palette, this.target, 1 - Math.exp(-dt * 0.8));

    const w = this.weather;
    const ev = w.update(dt, this.wpm, this.calm);
    if (ev.lightning) this.onLightning(ev.lightning.power);
    const v = w.v;

    if (this.flashEl) this.flashEl.style.opacity = String(Math.min(0.22, w.flash * 0.22));

    this.sky?.render({
      time: this.time,
      wind: w.wind,
      storm: v.storm,
      rain: v.rain,
      fog: v.fog,
      warm: v.warm,
      clear: v.clear,
      turb: v.turb,
      flash: w.flash,
      flashPos: w.flashPos,
      breath: this.breath,
      glow: v.glow,
      palette: this.palette,
    });

    if (this.particles) {
      this.particles.rain = Math.max(0, v.rain * 1.1 + v.storm * 0.5 - 0.1);
      this.particles.wind = w.windSpeed;
      this.particles.update(dt);
      this.particles.draw();
    }

    this.sound.setAmbience(w.windSpeed * 6 + v.turb * 0.4, this.particles?.rain ?? 0, this.time);
  }

  private onLightning(power: number) {
    this.sound.thunder(power);
  }

  /** A word was completed (space pressed). */
  commit(emotion: Emotion, intensity: number) {
    const ev = this.weather.impulse(emotion, intensity, !this.calm);
    if (ev.lightning) this.onLightning(ev.lightning.power);
  }

  key() {
    this.sound.key();
  }

  /** A word leaves the line and drifts into the sky. */
  release(text: string, rect: DOMRect, emotion: Emotion) {
    if (!this.ghosts) return;
    spawnGhost(this.ghosts, text, rect, emotion, { wind: this.weather.windSpeed, calm: this.calm, particles: this.particles });
    this.sound.chime(emotion);
  }

  /** Let go of everything at once. */
  letGo() {
    this.weather.letGo();
    this.sound.swell();
  }
}

export const scene = new Scene();
