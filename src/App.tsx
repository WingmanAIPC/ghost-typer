import { ChartColumn, Feather, Ghost, Settings2, Volume2, VolumeX, Wind } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Breathe } from './components/Breathe';
import { SettingsPanel } from './components/SettingsPanel';
import { StatsPanel } from './components/StatsPanel';
import { Summary } from './components/Summary';
import { TypingLine, type TypingLineHandle } from './components/TypingLine';
import { Welcome } from './components/Welcome';
import type { Emotion } from './engine/emotions';
import { SessionTracker, formatDuration, type SessionRecord } from './engine/stats';
import { clearSessions, loadSessions, loadSettings, saveSession, saveSettings, type Settings } from './engine/storage';
import { scene } from './fx/scene';
import { resolveTheme, type ThemeName } from './sky/themes';

type Phase = 'welcome' | 'writing' | 'ending' | 'summary';
type Panel = null | 'stats' | 'settings' | 'breathe';

const PROMPTS = [
  'What’s weighing on you?',
  'Say the thing you can’t say out loud.',
  'What are you carrying today?',
  'Nobody is reading this. Let it out.',
  'What’s looping in your head?',
  'Start anywhere. Mid-sentence is fine.',
  'What do you need to put down?',
  'Type it messy. It won’t stay.',
];

const SKY_ICON: Record<string, string> = {
  storm: '⛈', rain: '🌧', fog: '🌫', warm: '☀', clear: '✦', still: '☁',
};

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [phase, setPhase] = useState<Phase>('welcome');
  const [panel, setPanel] = useState<Panel>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>(loadSessions);
  const [summary, setSummary] = useState<SessionRecord | null>(null);
  const [mood, setMood] = useState<number | null>(null);
  const [theme, setTheme] = useState<ThemeName>(() => resolveTheme(settings.theme));
  const [hud, setHud] = useState({ wpm: 0, words: 0, ms: 0, sky: 'still sky', skyKey: 'still' });
  const [typing, setTyping] = useState(false);
  const [lineEmpty, setLineEmpty] = useState(true);
  const [promptIdx, setPromptIdx] = useState(() => Math.floor(Math.random() * PROMPTS.length));
  const [noWebGL, setNoWebGL] = useState(false);

  const tracker = useRef(new SessionTracker());
  const lastInput = useRef(0);
  const lineRef = useRef<TypingLineHandle>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);
  const partRef = useRef<HTMLCanvasElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);

  // Mount the animated world once.
  useEffect(() => {
    scene.mount({ sky: skyRef.current!, particles: partRef.current!, ghosts: ghostRef.current!, flash: flashRef.current! });
    setNoWebGL(!scene.hasWebGL);
    return () => scene.unmount();
  }, []);

  // Settings → scene, sound and storage.
  useEffect(() => {
    saveSettings(settings);
    scene.calm = settings.calmVisuals;
    scene.sound.setPrefs({ enabled: settings.sound, ambience: settings.ambience, keys: settings.keySounds, chimes: settings.chimes, volume: settings.volume });
  }, [settings]);

  // Theme (auto follows the clock).
  useEffect(() => {
    const apply = () => setTheme(resolveTheme(settings.theme));
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => window.clearInterval(id);
  }, [settings.theme]);
  useEffect(() => scene.setTheme(theme), [theme]);

  const patch = useCallback((p: Partial<Settings>) => {
    if (p.sound) scene.sound.ensure(); // inside the click gesture
    setSettings((s) => ({ ...s, ...p }));
  }, []);

  // Live HUD and session sampling.
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = tracker.current;
      const now = performance.now();
      const wpm = t.liveWpm(now);
      scene.wpm = wpm;
      t.sample(now);
      const sky = scene.weather.describe();
      setHud({ wpm: Math.round(wpm), words: t.words, ms: t.activeMs, sky: sky.label, skyKey: sky.key });
      setTyping(now - lastInput.current < 2200);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  // After the line has been empty a while, offer a gentle prompt (and rotate it).
  const [promptReady, setPromptReady] = useState(false);
  useEffect(() => {
    setPromptReady(false);
    if (!lineEmpty) return;
    const show = window.setTimeout(() => setPromptReady(true), 5000);
    const id = window.setInterval(() => setPromptIdx((i) => (i + 1) % PROMPTS.length), 10000);
    return () => {
      window.clearTimeout(show);
      window.clearInterval(id);
    };
  }, [lineEmpty]);

  // Keep stats safe if the tab is closed mid-session.
  const persist = useCallback(() => {
    const t = tracker.current;
    if (t.words > 0) setSessions(saveSession(t.toRecord()));
  }, []);
  useEffect(() => {
    const id = window.setInterval(() => phase === 'writing' && persist(), 15_000);
    const onHide = () => document.visibilityState === 'hidden' && persist();
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [phase, persist]);

  const onInput = useCallback(() => {
    lastInput.current = performance.now();
    if (settings.sound) scene.sound.ensure();
    setPhase((p) => (p === 'welcome' ? 'writing' : p));
  }, [settings.sound]);

  const endSession = useCallback(() => {
    if (phase !== 'writing') return;
    const left = lineRef.current?.releaseAll() ?? 0;
    scene.letGo();
    setPhase('ending');
    window.setTimeout(() => {
      const t = tracker.current;
      const rec = t.toRecord();
      if (rec.words > 0) {
        setSessions(saveSession(rec));
        setSummary(rec);
        setPhase('summary');
      } else {
        tracker.current = new SessionTracker();
        tracker.current.moodBefore = mood;
        setPhase('welcome');
      }
    }, left * 95 + 1500);
  }, [phase, mood]);

  const newSession = useCallback(() => {
    tracker.current = new SessionTracker();
    setSummary(null);
    setMood(null);
    setPanel(null);
    setPhase('welcome');
  }, []);

  const onMoodAfter = (v: number) => {
    const t = tracker.current;
    t.moodAfter = v;
    if (summary) {
      const rec = { ...summary, moodAfter: v };
      setSummary(rec);
      setSessions(saveSession(rec));
    }
  };

  // Global keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (panel) setPanel(null);
      else if (phase === 'writing') endSession();
      else if (phase === 'summary') newSession();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, phase, endSession, newSession]);

  const inputActive = !panel && (phase === 'welcome' || phase === 'writing');
  const placeholder = phase === 'welcome' ? 'Start typing…' : lineEmpty && promptReady && !typing ? PROMPTS[promptIdx] : null;
  const togglePanel = (p: Exclude<Panel, null>) => setPanel((cur) => (cur === p ? null : p));

  return (
    <div
      className={`app theme-${theme} font-${settings.font} ${typing ? 'is-typing' : ''} ${noWebGL ? 'no-webgl' : ''} ${settings.calmVisuals ? 'calm' : ''} phase-${phase} ${panel ? 'panel-open' : ''}`}
      onPointerDown={(e) => {
        if (inputActive && !(e.target as HTMLElement).closest('button, input, a, label, .panel')) {
          window.setTimeout(() => lineRef.current?.focus(), 0);
        }
      }}
    >
      <canvas ref={skyRef} className="sky" aria-hidden="true" />
      <canvas ref={partRef} className="particles" aria-hidden="true" />
      <div className="veil" aria-hidden="true" />
      <div ref={flashRef} className="flash" aria-hidden="true" />
      <div ref={ghostRef} className="ghost-layer line-font" aria-hidden="true" />

      <header className="chrome top">
        <div className="brand">
          <Ghost size={18} strokeWidth={1.6} />
          <span>Ghost Typer</span>
        </div>
        <nav className="tools">
          {phase === 'writing' && (
            <button type="button" className="chip letgo" onClick={endSession} title="End session (Esc)">
              <Feather size={14} /> Let it all go
            </button>
          )}
          <button type="button" className={`icon-btn ${panel === 'breathe' ? 'on' : ''}`} onClick={() => togglePanel('breathe')} aria-label="Breathe" title="Breathe">
            <Wind size={18} strokeWidth={1.6} />
          </button>
          <button type="button" className={`icon-btn ${panel === 'stats' ? 'on' : ''}`} onClick={() => togglePanel('stats')} aria-label="Stats" title="Stats">
            <ChartColumn size={18} strokeWidth={1.6} />
          </button>
          <button type="button" className={`icon-btn ${panel === 'settings' ? 'on' : ''}`} onClick={() => togglePanel('settings')} aria-label="Settings" title="Settings">
            <Settings2 size={18} strokeWidth={1.6} />
          </button>
          <button type="button" className="icon-btn" onClick={() => patch({ sound: !settings.sound })} aria-label={settings.sound ? 'Mute' : 'Turn sound on'} title={settings.sound ? 'Mute' : 'Sound on'}>
            {settings.sound ? <Volume2 size={18} strokeWidth={1.6} /> : <VolumeX size={18} strokeWidth={1.6} />}
          </button>
        </nav>
      </header>

      {settings.showHud && (phase === 'writing' || phase === 'ending') && (
        <div className="hud" aria-live="off">
          <span><b>{hud.wpm}</b> wpm</span>
          <span><b>{hud.words}</b> {hud.words === 1 ? 'word' : 'words'} released</span>
          <span><b>{formatDuration(hud.ms)}</b></span>
          <span className="hud-sky">{SKY_ICON[hud.skyKey]} {hud.sky}</span>
        </div>
      )}

      <Welcome
        visible={phase === 'welcome' && !panel}
        returning={sessions.length > 0}
        mood={mood}
        moodCheck={settings.moodCheck}
        sound={settings.sound}
        onMood={(v) => {
          setMood(v);
          tracker.current.moodBefore = v;
          lineRef.current?.focus();
        }}
        onToggleSound={() => patch({ sound: !settings.sound })}
      />

      <TypingLine
        ref={lineRef}
        active={inputActive}
        linger={settings.linger}
        placeholder={placeholder}
        onInput={onInput}
        onChars={(n) => tracker.current.addChars(n)}
        onCorrection={() => tracker.current.addCorrection()}
        onRelease={(emotion: Emotion) => tracker.current.addWord(emotion)}
        onEmptyChange={setLineEmpty}
      />

      <footer className="chrome bottom">
        {phase === 'summary' ? null : (
          <p className="hints">
            <span><kbd>space</kbd> sends a word skyward</span>
            <span><kbd>enter</kbd> lets the whole line go</span>
            <span><kbd>esc</kbd> ends the session</span>
          </p>
        )}
      </footer>

      {phase === 'summary' && summary && !panel && (
        <div className="overlay">
          <Summary
            record={summary}
            moodCheck={settings.moodCheck}
            onMoodAfter={onMoodAfter}
            onAgain={newSession}
            onBreathe={() => setPanel('breathe')}
            onStats={() => setPanel('stats')}
          />
        </div>
      )}

      {panel === 'stats' && (
        <div className="overlay" onPointerDown={(e) => e.target === e.currentTarget && setPanel(null)}>
          <StatsPanel
            sessions={sessions}
            onClose={() => setPanel(null)}
            onClear={() => {
              clearSessions();
              setSessions([]);
            }}
          />
        </div>
      )}
      {panel === 'settings' && (
        <div className="overlay right" onPointerDown={(e) => e.target === e.currentTarget && setPanel(null)}>
          <SettingsPanel settings={settings} onChange={patch} onClose={() => setPanel(null)} />
        </div>
      )}
      {panel === 'breathe' && <Breathe onClose={() => setPanel(null)} />}
    </div>
  );
}
