import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { FontChoice, Linger, Settings } from '../engine/storage';
import type { ThemeSetting } from '../sky/themes';

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, children, hint }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; hint?: string }) {
  return (
    <label className="toggle">
      <span>
        {children}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="setting-row">
      <div className="setting-label">
        {label}
        {hint && <small>{hint}</small>}
      </div>
      {children}
    </div>
  );
}

export function SettingsPanel({ settings: s, onChange, onClose }: Props) {
  return (
    <section className="panel settings" role="dialog" aria-label="Settings">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Make it yours</p>
          <h2>Settings</h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings"><X size={18} /></button>
      </header>

      <Row label="Sky" hint="Auto follows the time of day">
        <Segmented<ThemeSetting>
          label="Sky"
          value={s.theme}
          onChange={(theme) => onChange({ theme })}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'day', label: 'Day' },
            { value: 'dusk', label: 'Dusk' },
            { value: 'night', label: 'Night' },
          ]}
        />
      </Row>

      <Row label="Words float away" hint="How long each word stays on the line">
        <Segmented<Linger>
          label="Words float away"
          value={s.linger}
          onChange={(linger) => onChange({ linger })}
          options={[
            { value: 'instant', label: 'Instantly' },
            { value: 'brief', label: 'After a breath' },
            { value: 'gentle', label: 'Slowly' },
            { value: 'sentence', label: 'Each sentence' },
          ]}
        />
      </Row>

      <Row label="Lettering">
        <Segmented<FontChoice>
          label="Lettering"
          value={s.font}
          onChange={(font) => onChange({ font })}
          options={[
            { value: 'serif', label: 'Journal' },
            { value: 'sans', label: 'Clean' },
            { value: 'mono', label: 'Typist' },
          ]}
        />
      </Row>

      <div className="setting-group">
        <Toggle checked={s.sound} onChange={(sound) => onChange({ sound })}>Sound</Toggle>
        <div className={`sub ${s.sound ? '' : 'disabled'}`}>
          <Toggle checked={s.ambience} onChange={(ambience) => onChange({ ambience })} hint="Wind, rain and distant thunder">Ambience</Toggle>
          <Toggle checked={s.keySounds} onChange={(keySounds) => onChange({ keySounds })} hint="Soft taps as you type">Typing sounds</Toggle>
          <Toggle checked={s.chimes} onChange={(chimes) => onChange({ chimes })} hint="A note for every word that floats away">Chimes</Toggle>
          <label className="slider">
            <span>Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => onChange({ volume: Number(e.target.value) })} />
          </label>
        </div>
      </div>

      <div className="setting-group">
        <Toggle checked={s.showHud} onChange={(showHud) => onChange({ showHud })} hint="Speed, words and time while you write">Live stats</Toggle>
        <Toggle checked={s.moodCheck} onChange={(moodCheck) => onChange({ moodCheck })} hint="Note how heavy you feel before and after">Mood check-in</Toggle>
        <Toggle checked={s.calmVisuals} onChange={(calmVisuals) => onChange({ calmVisuals })} hint="Less motion, no lightning flashes">Calmer visuals</Toggle>
      </div>

      <p className="fineprint">
        Ghost Typer never stores or sends what you write. Words exist only on screen until they float away.
        Session numbers (speed, word counts, mood check-ins) are kept in this browser’s local storage and nowhere else.
      </p>
    </section>
  );
}
