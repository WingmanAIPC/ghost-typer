import { CloudFog, CloudLightning, CloudRain, Download, Feather, Sun, Sunrise, Trash, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FEELINGS, WEATHER_OF, type Feeling } from '../engine/emotions';
import { formatDuration, type SessionRecord } from '../engine/stats';
import { aggregate, formatLong } from '../engine/storage';
import { BarList, ColumnChart, LineChart } from './charts';
import { moodLabel } from './Mood';

const FEELING_ICON: Record<Feeling, typeof Sun> = {
  anger: CloudLightning,
  sadness: CloudRain,
  anxiety: CloudFog,
  calm: Sunrise,
  joy: Sun,
  release: Feather,
};

interface Props {
  sessions: SessionRecord[];
  onClose: () => void;
  onClear: () => void;
}

export function StatsPanel({ sessions, onClose, onClear }: Props) {
  const agg = useMemo(() => aggregate(sessions), [sessions]);
  const [confirm, setConfirm] = useState(false);
  const recent = sessions.slice(-30);
  const list = [...sessions].reverse().slice(0, 12);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ app: 'ghost-typer', exported: new Date().toISOString(), sessions }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ghost-typer-stats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <section className="panel stats" role="dialog" aria-label="Your stats">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Your sky so far</p>
          <h2>Stats</h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close stats"><X size={18} /></button>
      </header>

      {sessions.length === 0 ? (
        <p className="empty">No sessions yet. Write something and let it go. Your stats will gather here, and only here.</p>
      ) : (
        <>
          <div className="tiles six">
            <div className="tile"><span className="tile-label">Words released</span><span className="tile-value">{agg.words.toLocaleString()}</span></div>
            <div className="tile"><span className="tile-label">Sessions</span><span className="tile-value">{agg.sessions}</span></div>
            <div className="tile"><span className="tile-label">Time writing</span><span className="tile-value">{formatLong(agg.activeMs)}</span></div>
            <div className="tile"><span className="tile-label">Day streak</span><span className="tile-value">{agg.streak}</span></div>
            <div className="tile"><span className="tile-label">Average speed</span><span className="tile-value">{agg.recentAvgWpm}<small> wpm</small></span></div>
            <div className="tile"><span className="tile-label">Best speed</span><span className="tile-value">{agg.bestWpm}<small> wpm</small></span></div>
          </div>

          {agg.avgRelief != null && (
            <div className="relief-card">
              <span className="relief-num">{Math.abs(agg.avgRelief).toFixed(1)}</span>
              <span className="relief-text">
                {agg.avgRelief > 0
                  ? 'steps lighter, on average, by the end of a session than at the start'
                  : agg.avgRelief < 0
                    ? 'steps heavier on average by the end of a session. Getting things out can stir them up first; the breathing exercise can help'
                    : 'steps of change on average between the start and end of a session'}{' '}
                <em>({agg.reliefCount} check-in{agg.reliefCount === 1 ? '' : 's'})</em>
              </span>
            </div>
          )}

          <div className="grid2">
            <div className="chart-block">
              <p className="chart-title">Words released <span>last 14 days</span></p>
              <ColumnChart
                label="Words released per day over the last 14 days"
                data={agg.daily.map((d) => ({ label: d.label, title: d.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }), value: d.words }))}
              />
            </div>
            <div className="chart-block">
              <p className="chart-title">Average speed <span>wpm · last {recent.length} sessions</span></p>
              <LineChart
                values={recent.map((s) => s.avgWpm)}
                titles={recent.map((s) => new Date(s.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}
                unit="wpm"
                label="Average typing speed per session"
              />
            </div>
          </div>

          <div className="chart-block">
            <p className="chart-title">Your weather <span>words that stirred each kind of sky, all time</span></p>
            <BarList
              rows={FEELINGS.map((f) => {
                const Icon = FEELING_ICON[f];
                return { key: f, icon: <Icon size={15} strokeWidth={1.6} />, label: WEATHER_OF[f].name, value: agg.feelings[f] };
              })}
            />
          </div>

          <div className="chart-block">
            <p className="chart-title">Recent sessions</p>
            <table className="sessions">
              <thead>
                <tr><th>When</th><th>Words</th><th>Time</th><th>Avg</th><th>Top</th><th>Mood</th></tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td>{new Date(s.start).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                    <td>{s.words.toLocaleString()}</td>
                    <td>{formatDuration(s.activeMs)}</td>
                    <td>{s.avgWpm}</td>
                    <td>{s.peakWpm}</td>
                    <td>{s.moodBefore != null || s.moodAfter != null ? `${moodLabel(s.moodBefore)} → ${moodLabel(s.moodAfter)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="panel-foot">
            <button type="button" className="btn ghost" onClick={exportJson}><Download size={15} /> Export stats</button>
            {confirm ? (
              <span className="confirm">
                Erase all stats? This can’t be undone.
                <button type="button" className="btn danger" onClick={() => { onClear(); setConfirm(false); }}>Erase</button>
                <button type="button" className="btn ghost" onClick={() => setConfirm(false)}>Keep</button>
              </span>
            ) : (
              <button type="button" className="btn ghost" onClick={() => setConfirm(true)}><Trash size={15} /> Clear stats</button>
            )}
          </footer>
        </>
      )}
    </section>
  );
}
