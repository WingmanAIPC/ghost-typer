type Kind = 'mist' | 'ember' | 'spark' | 'drop' | 'mote';

interface P {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  grow: number;
  alpha: number;
  color: string;
  seed: number;
}

interface Drop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

const MAX_PARTICLES = 900;
const MAX_DROPS = 260;

/** 2D canvas layer for mist, embers, sparkles, rain and drifting motes. */
export class Particles {
  private ctx: CanvasRenderingContext2D;
  private list: P[] = [];
  private drops: Drop[] = [];
  private sprites = new Map<string, HTMLCanvasElement>();
  private w = 0;
  private h = 0;
  private dpr = 1;
  private time = 0;
  rain = 0;
  wind = 0;
  motes = true;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < 26; i++) this.spawnMote(true);
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w !== this.w || h !== this.h || dpr !== this.dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
  }

  /** Soft round sprite, tinted, cached per colour. */
  private sprite(color: string): HTMLCanvasElement {
    let s = this.sprites.get(color);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 64;
    const c = s.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color);
    g.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.45)'));
    g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    this.sprites.set(color, s);
    return s;
  }

  private add(p: Omit<P, 'seed'>) {
    if (this.list.length >= MAX_PARTICLES) this.list.shift();
    this.list.push({ ...p, seed: Math.random() * 1000 });
  }

  private spawnMote(anywhere = false) {
    this.add({
      kind: 'mote',
      x: Math.random() * (this.w || window.innerWidth),
      y: anywhere ? Math.random() * (this.h || window.innerHeight) : (this.h || window.innerHeight) + 10,
      vx: (Math.random() - 0.5) * 6,
      vy: -4 - Math.random() * 10,
      life: anywhere ? Math.random() * 20 : 0,
      max: 22 + Math.random() * 18,
      size: 0.8 + Math.random() * 1.6,
      grow: 0,
      alpha: 0.15 + Math.random() * 0.3,
      color: 'rgba(255,255,255,1)',
    });
  }

  mist(x: number, y: number, color = 'rgba(235,240,255,0.5)', count = 1, spread = 10) {
    for (let i = 0; i < count; i++) {
      this.add({
        kind: 'mist',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        vx: (Math.random() - 0.5) * 14 + this.wind * 30,
        vy: -10 - Math.random() * 18,
        life: 0,
        max: 1.8 + Math.random() * 1.6,
        size: 6 + Math.random() * 8,
        grow: 10 + Math.random() * 10,
        alpha: 0.16 + Math.random() * 0.14,
        color,
      });
    }
  }

  embers(x: number, y: number, count = 8, spread = 30) {
    for (let i = 0; i < count; i++) {
      this.add({
        kind: 'ember',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 50,
        vy: -50 - Math.random() * 90,
        life: 0,
        max: 1.4 + Math.random() * 1.6,
        size: 1.5 + Math.random() * 2.5,
        grow: 0,
        alpha: 1,
        color: Math.random() < 0.5 ? 'rgba(255,140,60,1)' : 'rgba(255,190,90,1)',
      });
    }
  }

  sparks(x: number, y: number, count = 6, spread = 40) {
    for (let i = 0; i < count; i++) {
      this.add({
        kind: 'spark',
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 50,
        life: 0,
        max: 1.2 + Math.random() * 1.4,
        size: 3 + Math.random() * 4,
        grow: 0,
        alpha: 1,
        color: 'rgba(255,226,150,1)',
      });
    }
  }

  tears(x: number, y: number, count = 3, spread = 30) {
    for (let i = 0; i < count; i++) {
      this.add({
        kind: 'drop',
        x: x + (Math.random() - 0.5) * spread,
        y,
        vx: 0,
        vy: 20 + Math.random() * 30,
        life: 0,
        max: 1.2 + Math.random() * 0.8,
        size: 2 + Math.random() * 1.5,
        grow: 0,
        alpha: 0.8,
        color: 'rgba(170,200,255,1)',
      });
    }
  }

  burst(x: number, y: number) {
    this.mist(x, y, 'rgba(255,250,235,0.6)', 8, 90);
    this.sparks(x, y, 10, 160);
  }

  update(dt: number) {
    this.time += dt;
    const list = this.list;
    let motes = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life += dt;
      if (p.life >= p.max) {
        list.splice(i, 1);
        continue;
      }
      switch (p.kind) {
        case 'mist':
          p.vx *= 1 - dt * 0.6;
          p.vy *= 1 - dt * 0.4;
          p.size += p.grow * dt;
          break;
        case 'ember':
          p.vx += Math.sin(this.time * 6 + p.seed) * 40 * dt + this.wind * 40 * dt;
          p.vy -= 10 * dt;
          break;
        case 'spark':
          p.vy *= 1 - dt * 1.2;
          p.vx *= 1 - dt * 1.2;
          break;
        case 'drop':
          p.vy += 520 * dt;
          break;
        case 'mote':
          motes++;
          p.vx += Math.sin(this.time * 0.3 + p.seed) * 2 * dt + this.wind * 8 * dt;
          if (p.y < -10 || p.x < -20 || p.x > this.w + 20) p.life = p.max;
          break;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    if (this.motes) while (motes++ < 26) this.spawnMote();

    // Rain
    const want = Math.round(Math.min(1, this.rain) * MAX_DROPS);
    while (this.drops.length < want) {
      this.drops.push({ x: Math.random() * (this.w + 200) - 100, y: -Math.random() * this.h, speed: 900 + Math.random() * 500, len: 10 + Math.random() * 16 });
    }
    const slant = 0.12 + this.wind * 2.2;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += d.speed * dt;
      d.x += d.speed * slant * dt;
      if (d.y > this.h + 20 || d.x > this.w + 40) {
        if (this.drops.length > want) {
          this.drops.splice(i, 1);
        } else {
          d.y = -20 - Math.random() * 80;
          d.x = Math.random() * (this.w + 200) - 200;
        }
      }
    }
  }

  draw() {
    this.resize();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    // Rain streaks
    if (this.drops.length) {
      const slant = 0.12 + this.wind * 2.2;
      ctx.strokeStyle = 'rgba(205,220,255,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of this.drops) {
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * slant, d.y - d.len);
      }
      ctx.stroke();
    }

    for (const p of this.list) {
      const t = p.life / p.max;
      switch (p.kind) {
        case 'mist': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = p.alpha * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t);
          const s = p.size;
          ctx.drawImage(this.sprite(p.color), p.x - s, p.y - s, s * 2, s * 2);
          break;
        }
        case 'ember': {
          ctx.globalCompositeOperation = 'lighter';
          const flick = 0.6 + 0.4 * Math.sin(this.time * 30 + p.seed);
          ctx.globalAlpha = (1 - t) * flick;
          const s = p.size * 4;
          ctx.drawImage(this.sprite('rgba(255,120,50,0.9)'), p.x - s, p.y - s, s * 2, s * 2);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'spark': {
          ctx.globalCompositeOperation = 'lighter';
          const tw = 0.5 + 0.5 * Math.sin(this.time * 14 + p.seed);
          ctx.globalAlpha = (1 - t) * tw;
          const s = p.size * (1 - t * 0.5);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
          ctx.drawImage(this.sprite('rgba(255,220,140,0.8)'), p.x - s, p.y - s, s * 2, s * 2);
          break;
        }
        case 'drop': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = p.alpha * (1 - t);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size * 0.6, p.size * 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'mote': {
          ctx.globalCompositeOperation = 'lighter';
          const fade = Math.min(1, p.life / 3, (p.max - p.life) / 3);
          ctx.globalAlpha = p.alpha * fade * (0.6 + 0.4 * Math.sin(this.time * 1.3 + p.seed));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
