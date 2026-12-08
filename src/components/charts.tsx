import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Chart colours validated against the panel surface (#131830) with the dataviz checks. */
export const SERIES = '#7088e8';
export const SERIES_2 = '#c9923a';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const niceMax = (v: number) => {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
};

const fmt = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}K` : n.toLocaleString());

interface Tip {
  x: number;
  y: number;
  content: ReactNode;
}

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null;
  return (
    <div className="chart-tip" style={{ left: tip.x, top: tip.y }}>
      {tip.content}
    </div>
  );
}

/** Single-series columns (e.g. words per day). */
export function ColumnChart({ data, height = 150, label }: { data: { label: string; title: string; value: number }[]; height?: number; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<Tip | null>(null);
  const [hover, setHover] = useState(-1);
  const padL = 34;
  const padB = 22;
  const padT = 10;
  const max = niceMax(Math.max(...data.map((d) => d.value), 10));
  const plotW = Math.max(0, width - padL);
  const plotH = height - padB - padT;
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.min(24, band * 0.6);
  const ticks = [0, max / 2, max];

  return (
    <div className="chart" ref={ref} onPointerLeave={() => { setTip(null); setHover(-1); }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label}>
          {ticks.map((t) => {
            const y = padT + plotH - (t / max) * plotH;
            return (
              <g key={t}>
                <line x1={padL} x2={width} y1={y} y2={y} className="grid" />
                <text x={padL - 8} y={y + 4} className="axis" textAnchor="end">{fmt(Math.round(t))}</text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const h = (d.value / max) * plotH;
            const x = padL + i * band + (band - barW) / 2;
            const y = padT + plotH - h;
            const r = Math.min(4, h, barW / 2);
            const path = h > 0
              ? `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`
              : '';
            return (
              <g key={i}>
                {path && <path d={path} fill={SERIES} opacity={hover === -1 || hover === i ? 1 : 0.55} />}
                <text x={x + barW / 2} y={height - 6} className="axis" textAnchor="middle">{d.label}</text>
                <rect
                  x={padL + i * band}
                  y={padT}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${d.title}: ${d.value} words`}
                  onPointerMove={() => {
                    setHover(i);
                    setTip({ x: x + barW / 2, y: Math.max(padT, y) - 8, content: <><strong>{d.value.toLocaleString()}</strong> <span>words · {d.title}</span></> });
                  }}
                  onFocus={() => {
                    setHover(i);
                    setTip({ x: x + barW / 2, y: Math.max(padT, y) - 8, content: <><strong>{d.value.toLocaleString()}</strong> <span>words · {d.title}</span></> });
                  }}
                  onBlur={() => { setTip(null); setHover(-1); }}
                />
              </g>
            );
          })}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  );
}

/** Single-series line with a soft wash, a crosshair, and the last value labelled. */
export function LineChart({
  values,
  titles,
  unit,
  height = 150,
  label,
  axis = true,
}: {
  values: number[];
  titles?: string[];
  unit: string;
  height?: number;
  label: string;
  axis?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [idx, setIdx] = useState(-1);
  const padL = axis ? 34 : 4;
  const padR = 30;
  const padT = 12;
  const padB = axis ? 10 : 6;
  const max = niceMax(Math.max(...values, 10));
  const plotW = Math.max(0, width - padL - padR);
  const plotH = height - padT - padB;
  const n = values.length;
  const xAt = (i: number) => padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const yAt = (v: number) => padT + plotH - (v / max) * plotH;
  const pts = values.map((v, i) => [xAt(i), yAt(v)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = n ? `${line} L${pts[n - 1][0]},${padT + plotH} L${pts[0][0]},${padT + plotH} Z` : '';
  const ticks = [0, max / 2, max];

  const onMove = (clientX: number) => {
    const el = ref.current;
    if (!el || !n) return;
    const x = clientX - el.getBoundingClientRect().left;
    const i = n <= 1 ? 0 : Math.round(((x - padL) / plotW) * (n - 1));
    setIdx(Math.max(0, Math.min(n - 1, i)));
  };

  const last = n - 1;
  return (
    <div
      className="chart"
      ref={ref}
      tabIndex={0}
      aria-label={label}
      onPointerMove={(e) => onMove(e.clientX)}
      onPointerLeave={() => setIdx(-1)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setIdx((i) => Math.min(n - 1, i + 1));
        if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, (i < 0 ? n : i) - 1));
      }}
      onBlur={() => setIdx(-1)}
    >
      {width > 0 && n > 0 && (
        <svg width={width} height={height} role="img" aria-label={label}>
          <defs>
            <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={SERIES} stopOpacity="0.16" />
              <stop offset="1" stopColor={SERIES} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {axis &&
            ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={width - padR} y1={yAt(t)} y2={yAt(t)} className="grid" />
                <text x={padL - 8} y={yAt(t) + 4} className="axis" textAnchor="end">{Math.round(t)}</text>
              </g>
            ))}
          {!axis && <line x1={padL} x2={width - padR} y1={padT + plotH} y2={padT + plotH} className="grid" />}
          <path d={area} fill="url(#wash)" />
          <path d={line} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {idx >= 0 && (
            <>
              <line x1={pts[idx][0]} x2={pts[idx][0]} y1={padT} y2={padT + plotH} className="crosshair" />
              <circle cx={pts[idx][0]} cy={pts[idx][1]} r={5} fill={SERIES} className="dot" />
            </>
          )}
          {idx < 0 && (
            <>
              <circle cx={pts[last][0]} cy={pts[last][1]} r={4.5} fill={SERIES} className="dot" />
              <text x={pts[last][0] + 8} y={pts[last][1] + 4} className="endlabel">{values[last]}</text>
            </>
          )}
        </svg>
      )}
      {idx >= 0 && n > 0 && (
        <Tooltip
          tip={{
            x: pts[idx][0],
            y: pts[idx][1] - 12,
            content: <><strong>{values[idx]}</strong> <span>{unit}{titles?.[idx] ? ` · ${titles[idx]}` : ''}</span></>,
          }}
        />
      )}
    </div>
  );
}

/** Ranked horizontal bars with icons (one colour: the categories are not a scale). */
export function BarList({ rows }: { rows: { key: string; icon: ReactNode; label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  return (
    <ul className="barlist">
      {sorted.map((r) => (
        <li key={r.key} title={`${r.label}: ${r.value} words`}>
          <span className="barlist-label">{r.icon}{r.label}</span>
          <span className="barlist-track">
            {r.value > 0 && <span className="barlist-bar" style={{ width: `${(r.value / max) * 100}%`, background: SERIES }} />}
          </span>
          <span className="barlist-value">{r.value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}
