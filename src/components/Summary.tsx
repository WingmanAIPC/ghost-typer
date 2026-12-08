import { ChartColumn, Feather, Wind } from 'lucide-react';
import { FEELINGS, WEATHER_OF } from '../engine/emotions';
import { formatDuration, type SessionRecord } from '../engine/stats';
import { LineChart } from './charts';
import { MoodPicker, moodLabel } from './Mood';

interface Props {
  record: SessionRecord;
  moodCheck: boolean;
  onMoodAfter: (v: number) => void;
  onAgain: () => void;
  onBreathe: () => void;
  onStats: () => void;
}

/** A gentle sentence about the session's weather. */
function weatherStory(r: SessionRecord): string {
  const ranked = FEELINGS.map((f) => [f, r.feelings[f] ?? 0] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return 'A quiet, drifting sky. Sometimes words just need somewhere to go.';
  const top = ranked[0][0];
  const lines: Record<string, string> = {
    anger: 'A storm moved through, and you let it.',
    sadness: 'It rained for a while. Rain is how the sky lets go, too.',
    anxiety: 'The wind was restless. You gave it somewhere to blow.',
    calm: 'Mostly clear skies. You found some stillness.',
    joy: 'There was golden light in there. Keep some of that.',
    release: 'You let things go. The sky is lighter for it.',
  };
  let s = lines[top];
  const second = ranked[1]?.[0];
  if (second && (second === 'calm' || second === 'release') && top !== 'calm' && top !== 'release') s += ' Then it started to clear.';
  return s;
}

export function Summary({ record: r, moodCheck, onMoodAfter, onAgain, onBreathe, onStats }: Props) {
  const relief = r.moodBefore != null && r.moodAfter != null ? r.moodBefore - r.moodAfter : null;
  const feelings = FEELINGS.filter((f) => (r.feelings[f] ?? 0) > 0);

  return (
    <section className="panel summary" role="dialog" aria-label="Session summary">
      <p className="eyebrow">Released</p>
      <div className="hero">
        <span className="hero-num">{r.words.toLocaleString()}</span>
        <span className="hero-unit">{r.words === 1 ? 'word' : 'words'} into the sky</span>
      </div>
      <p className="story">{weatherStory(r)}</p>

      <div className="tiles">
        <div className="tile"><span className="tile-label">Writing time</span><span className="tile-value">{formatDuration(r.activeMs)}</span></div>
        <div className="tile"><span className="tile-label">Average speed</span><span className="tile-value">{r.avgWpm}<small> wpm</small></span></div>
        <div className="tile"><span className="tile-label">Top speed</span><span className="tile-value">{r.peakWpm}<small> wpm</small></span></div>
        <div className="tile"><span className="tile-label">Longest flow</span><span className="tile-value">{formatDuration(r.longestBurstMs)}</span></div>
      </div>

      {r.series.length > 2 && (
        <div className="chart-block">
          <p className="chart-title">Speed through the session <span>wpm</span></p>
          <LineChart values={r.series} unit="wpm" height={92} axis={false} label="Typing speed through this session" />
        </div>
      )}

      {feelings.length > 0 && (
        <p className="feelings-line">
          {feelings.map((f) => (
            <span key={f} className={`feel-chip emo-${f}`}>{WEATHER_OF[f].name} · {r.feelings[f]}</span>
          ))}
        </p>
      )}

      {moodCheck && (
        <div className="checkin after">
          {r.moodAfter == null ? (
            <>
              <p className="checkin-q">And how does your mind feel now?</p>
              <MoodPicker value={null} onPick={onMoodAfter} compact />
            </>
          ) : (
            <p className="relief">
              {r.moodBefore == null
                ? `Feeling ${moodLabel(r.moodAfter).toLowerCase()} now.`
                : relief! > 0
                  ? `${moodLabel(r.moodBefore)} → ${moodLabel(r.moodAfter)}. ${relief} ${relief === 1 ? 'step' : 'steps'} lighter.`
                  : relief === 0
                    ? `Still ${moodLabel(r.moodAfter).toLowerCase()}. That’s okay — some days take more than one session.`
                    : `${moodLabel(r.moodBefore)} → ${moodLabel(r.moodAfter)}. Getting it out can stir things up first. Try a minute of breathing.`}
            </p>
          )}
        </div>
      )}

      <div className="actions">
        <button type="button" className="btn primary" onClick={onAgain}><Feather size={16} /> Write again</button>
        <button type="button" className="btn" onClick={onBreathe}><Wind size={16} /> Breathe for a minute</button>
        <button type="button" className="btn" onClick={onStats}><ChartColumn size={16} /> Your stats</button>
      </div>
    </section>
  );
}
