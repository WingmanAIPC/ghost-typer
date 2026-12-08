import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { scene } from '../fx/scene';

type Step = { label: string; secs: number; from: number; to: number };

const PATTERNS: Record<'soften' | 'box', { name: string; steps: Step[]; cycles: number }> = {
  soften: {
    name: 'In 4 · Out 6',
    cycles: 6,
    steps: [
      { label: 'Breathe in', secs: 4, from: 0, to: 1 },
      { label: 'Breathe out', secs: 6, from: 1, to: 0 },
    ],
  },
  box: {
    name: 'Box 4 · 4 · 4 · 4',
    cycles: 4,
    steps: [
      { label: 'Breathe in', secs: 4, from: 0, to: 1 },
      { label: 'Hold', secs: 4, from: 1, to: 1 },
      { label: 'Breathe out', secs: 4, from: 1, to: 0 },
      { label: 'Hold', secs: 4, from: 0, to: 0 },
    ],
  },
};

const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

export function Breathe({ onClose }: { onClose: () => void }) {
  const [pattern, setPattern] = useState<keyof typeof PATTERNS>('soften');
  const [label, setLabel] = useState('Get comfortable');
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const circle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = PATTERNS[pattern];
    const cycleSecs = p.steps.reduce((a, s) => a + s.secs, 0);
    const lead = 2;
    const start = performance.now();
    let raf = 0;
    setDone(false);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = (now - start) / 1000 - lead;
      let v = 0;
      if (t < 0) {
        setLabel('Get comfortable');
        v = 0;
      } else if (t >= cycleSecs * p.cycles) {
        setLabel('Nicely done');
        setDone(true);
        v = 0;
      } else {
        const cycle = Math.floor(t / cycleSecs);
        let into = t - cycle * cycleSecs;
        setCount(cycle + 1);
        for (const s of p.steps) {
          if (into < s.secs) {
            setLabel(s.label);
            v = s.from + (s.to - s.from) * ease(into / s.secs);
            break;
          }
          into -= s.secs;
        }
      }
      scene.breath = v;
      if (circle.current) circle.current.style.transform = `scale(${0.55 + v * 0.45})`;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      scene.breath = 0;
    };
  }, [pattern]);

  return (
    <section className="breathe" role="dialog" aria-label="Breathing exercise">
      <button type="button" className="icon-btn close" onClick={onClose} aria-label="End breathing"><X size={18} /></button>
      <div className="breath-stage">
        <div className="breath-circle" ref={circle} />
        <p className="breath-label" aria-live="polite">{label}</p>
      </div>
      <p className="breath-meta">
        {done ? 'Take that feeling with you.' : count > 0 ? `Breath ${count} of ${PATTERNS[pattern].cycles}` : ' '}
      </p>
      <div className="segmented small" role="radiogroup" aria-label="Breathing pattern">
        {(Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={pattern === k} className={pattern === k ? 'on' : ''} onClick={() => setPattern(k)}>
            {PATTERNS[k].name}
          </button>
        ))}
      </div>
      {done && <button type="button" className="btn primary" onClick={onClose}>Back to the sky</button>}
    </section>
  );
}
