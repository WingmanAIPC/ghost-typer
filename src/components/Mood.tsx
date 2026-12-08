import { Cloud, CloudLightning, CloudRain, CloudSun, Sun } from 'lucide-react';

export const MOODS = [
  { value: 1, label: 'Clear', Icon: Sun },
  { value: 2, label: 'Hazy', Icon: CloudSun },
  { value: 3, label: 'Cloudy', Icon: Cloud },
  { value: 4, label: 'Heavy', Icon: CloudRain },
  { value: 5, label: 'Stormy', Icon: CloudLightning },
] as const;

export function MoodPicker({ value, onPick, compact = false }: { value: number | null; onPick: (v: number) => void; compact?: boolean }) {
  return (
    <div className={`mood-picker ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="How heavy does your mind feel?">
      {MOODS.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={`mood ${value === v ? 'on' : ''}`}
          onClick={() => onPick(v)}
        >
          <Icon size={compact ? 20 : 24} strokeWidth={1.5} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export function moodLabel(v: number | null) {
  return MOODS.find((m) => m.value === v)?.label ?? '—';
}
