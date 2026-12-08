import type { Emotion } from '../engine/emotions';
import type { Particles } from './particles';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface GhostOpts {
  wind: number;
  calm: boolean;
  particles: Particles | null;
}

const MIST_COLOR: Record<Emotion, string> = {
  neutral: 'rgba(236,240,255,0.5)',
  anger: 'rgba(255,150,110,0.45)',
  sadness: 'rgba(170,195,255,0.5)',
  anxiety: 'rgba(205,190,255,0.5)',
  calm: 'rgba(210,255,240,0.45)',
  joy: 'rgba(255,225,150,0.5)',
  release: 'rgba(255,250,235,0.6)',
};

type Frame = Keyframe & { transform: string };

/**
 * Lift a word off the writing line: it breaks into letters that drift up into
 * the clouds and dissolve into mist. Each feeling moves a little differently.
 */
export function spawnGhost(layer: HTMLElement, text: string, rect: DOMRect, emotion: Emotion, opts: GhostOpts) {
  const vh = window.innerHeight;
  const wrap = document.createElement('div');
  wrap.className = `ghost emo-${emotion}`;
  wrap.style.left = `${rect.left}px`;
  wrap.style.top = `${rect.top}px`;
  wrap.style.height = `${rect.height}px`;
  layer.appendChild(wrap);

  const letters = Array.from(text);
  const spans = letters.map((ch) => {
    const s = document.createElement('span');
    s.className = 'ghost-letter';
    s.textContent = ch;
    wrap.appendChild(s);
    return s;
  });

  const windPx = opts.wind * 900;
  const n = spans.length;
  const animations: Animation[] = [];

  spans.forEach((span, i) => {
    let frames: Frame[];
    let duration: number;
    let easing = 'cubic-bezier(.4,.1,.35,1)';
    const delay = i * 38 + rand(0, 90);
    let dx = windPx + rand(-36, 36);
    let dy = -(vh * 0.3 + rand(0, vh * 0.22));
    const rot = rand(-35, 35);

    if (opts.calm) {
      duration = 1600;
      frames = [
        { transform: 'translate(0,0)', opacity: 1 },
        { transform: `translate(0px, -40px)`, opacity: 0 },
      ];
    } else {
      switch (emotion) {
        case 'anger': {
          duration = rand(2100, 2800);
          dy *= 1.25;
          const j = () => `${rand(-4, 4).toFixed(1)}px`;
          frames = [
            { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
            { offset: 0.03, transform: `translate(${j()}, ${j()}) rotate(0deg) scale(1.08)`, opacity: 1, filter: 'blur(0px)' },
            { offset: 0.06, transform: `translate(${j()}, ${j()}) rotate(0deg) scale(1.08)`, opacity: 1, filter: 'blur(0px)' },
            { offset: 0.09, transform: `translate(${j()}, ${j()}) rotate(0deg) scale(1.08)`, opacity: 1, filter: 'blur(0px)' },
            { offset: 0.12, transform: `translate(${j()}, ${j()}) rotate(0deg) scale(1.05)`, opacity: 1, filter: 'blur(0px)' },
            { offset: 0.55, transform: `translate(${dx * 0.5}px, ${dy * 0.55}px) rotate(${rot * 0.6}deg) scale(0.8)`, opacity: 0.75, filter: 'blur(1.5px)' },
            { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.4)`, opacity: 0, filter: 'blur(5px)' },
          ];
          easing = 'cubic-bezier(.5,0,.3,1)';
          break;
        }
        case 'sadness': {
          duration = rand(4800, 6000);
          dx *= 0.4;
          dy *= 0.85;
          frames = [
            { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
            { offset: 0.18, transform: `translate(0px, 14px) rotate(${rot * 0.05}deg) scale(0.98)`, opacity: 0.9, filter: 'blur(0.5px)' },
            { offset: 0.6, transform: `translate(${dx * 0.5}px, ${dy * 0.45}px) rotate(${rot * 0.3}deg) scale(0.86)`, opacity: 0.72, filter: 'blur(1.5px)' },
            { transform: `translate(${dx}px, ${dy}px) rotate(${rot * 0.5}deg) scale(0.7)`, opacity: 0, filter: 'blur(8px)' },
          ];
          easing = 'ease-in-out';
          break;
        }
        case 'anxiety': {
          duration = rand(2600, 3300);
          const phase = rand(0, Math.PI * 2);
          frames = [];
          const steps = 8;
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            const r = 6 + t * 46;
            const a = phase + t * Math.PI * 3.2;
            frames.push({
              offset: t,
              transform: `translate(${(Math.cos(a) * r + dx * t).toFixed(1)}px, ${(Math.sin(a) * r * 0.6 + dy * t).toFixed(1)}px) rotate(${(rot * 2 * t).toFixed(1)}deg) scale(${(1 - t * 0.45).toFixed(2)})`,
              opacity: t < 0.15 ? 1 : 1 - (t - 0.15) / 0.85,
              filter: `blur(${(t * 6).toFixed(1)}px)`,
            });
          }
          easing = 'linear';
          break;
        }
        case 'calm': {
          duration = rand(6000, 7200);
          dx = dx * 0.5 + rand(-10, 10);
          frames = [
            { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
            { offset: 0.5, transform: `translate(${dx * 0.4}px, ${dy * 0.45}px) rotate(${rot * 0.15}deg) scale(0.95)`, opacity: 0.82, filter: 'blur(1px)' },
            { transform: `translate(${dx}px, ${dy}px) rotate(${rot * 0.3}deg) scale(0.85)`, opacity: 0, filter: 'blur(9px)' },
          ];
          easing = 'ease-in-out';
          break;
        }
        case 'joy': {
          duration = rand(3400, 4200);
          dy *= 1.2;
          frames = [
            { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
            { offset: 0.1, transform: `translate(0px, -12px) rotate(${rot * 0.1}deg) scale(1.18)`, opacity: 1, filter: 'blur(0px)' },
            { offset: 0.55, transform: `translate(${dx * 0.5}px, ${dy * 0.55}px) rotate(${rot * 0.7}deg) scale(0.95)`, opacity: 0.85, filter: 'blur(0.6px)' },
            { transform: `translate(${dx}px, ${dy}px) rotate(${rot * 1.2}deg) scale(0.6)`, opacity: 0, filter: 'blur(5px)' },
          ];
          break;
        }
        case 'release': {
          duration = rand(2000, 2600);
          dx = (i - (n - 1) / 2) * rand(14, 30) + windPx * 0.5;
          dy *= 1.5;
          frames = [
            { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
            { offset: 0.12, transform: `translate(${dx * 0.08}px, -16px) rotate(0deg) scale(1.3)`, opacity: 1, filter: 'blur(0px)' },
            { transform: `translate(${dx}px, ${dy}px) rotate(${rot * 1.5}deg) scale(0.5)`, opacity: 0, filter: 'blur(6px)' },
          ];
          easing = 'cubic-bezier(.2,.6,.2,1)';
          break;
        }
        default: {
          duration = rand(3600, 4800);
          frames = [
            { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1, filter: 'blur(0px)' },
            { offset: 0.15, transform: `translate(${dx * 0.04}px, ${dy * 0.06}px) rotate(${rot * 0.1}deg) scale(1.02)`, opacity: 1, filter: 'blur(0px)' },
            { offset: 0.6, transform: `translate(${dx * 0.55}px, ${dy * 0.6}px) rotate(${rot * 0.6}deg) scale(0.88)`, opacity: 0.78, filter: 'blur(1.2px)' },
            { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.7)`, opacity: 0, filter: 'blur(7px)' },
          ];
        }
      }
    }

    animations.push(span.animate(frames, { duration, delay, easing, fill: 'both' }));

    // Letters dissolve into mist about two-thirds of the way up.
    const p = opts.particles;
    if (p && !opts.calm) {
      window.setTimeout(() => {
        const r = span.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        p.mist(cx, cy, MIST_COLOR[emotion], 1, 8);
        if (emotion === 'anger' && Math.random() < 0.6) p.embers(cx, cy, 2, 10);
        if (emotion === 'joy' && Math.random() < 0.5) p.sparks(cx, cy, 1, 10);
      }, delay + duration * 0.55);
    }
  });

  // Word-level effects at lift-off.
  const p = opts.particles;
  if (p && !opts.calm) {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (emotion === 'anger') p.embers(cx, cy, 6 + n, rect.width);
    if (emotion === 'joy') p.sparks(cx, cy, 3 + Math.ceil(n / 2), rect.width);
    if (emotion === 'sadness') p.tears(cx, cy + rect.height * 0.3, 2, rect.width);
    if (emotion === 'release') p.burst(cx, cy);
  }

  Promise.allSettled(animations.map((a) => a.finished)).then(() => wrap.remove());
}
