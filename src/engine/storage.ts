import type { ThemeSetting } from '../sky/themes';
import { FEELINGS, type Feeling } from './emotions';
import type { SessionRecord } from './stats';

export type Linger = 'instant' | 'brief' | 'gentle' | 'sentence';
export type FontChoice = 'serif' | 'mono' | 'sans';

export interface Settings {
  theme: ThemeSetting;
  linger: Linger;
  font: FontChoice;
  sound: boolean;
  ambience: boolean;
  keySounds: boolean;
  chimes: boolean;
  volume: number;
  showHud: boolean;
  moodCheck: boolean;
  calmVisuals: boolean;
}

export const LINGER_MS: Record<Linger, number> = {
  instant: 120,
  brief: 1600,
  gentle: 4200,
  sentence: Infinity,
};

const SETTINGS_KEY = 'ghosttyper:v1:settings';
const SESSIONS_KEY = 'ghosttyper:v1:sessions';

export function defaultSettings(): Settings {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return {
    theme: 'auto',
    linger: 'brief',
    font: 'serif',
    sound: false,
    ambience: true,
    keySounds: true,
    chimes: true,
    volume: 0.6,
    showHud: true,
    moodCheck: true,
    calmVisuals: !!reduced,
  };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...defaultSettings(), ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return defaultSettings();
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: settings just won't persist */
  }
}

export function loadSessions(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Insert or update a session (sessions are saved more than once as they progress). */
export function saveSession(rec: SessionRecord): SessionRecord[] {
  const list = loadSessions().filter((s) => s.id !== rec.id);
  list.push(rec);
  list.sort((a, b) => a.start - b.start);
  const trimmed = list.slice(-1000);
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(trimmed));
  } catch {
    /* ignore */
  }
  return trimmed;
}

export function clearSessions() {
  localStorage.removeItem(SESSIONS_KEY);
}

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export interface Aggregates {
  sessions: number;
  words: number;
  activeMs: number;
  streak: number;
  bestWpm: number;
  recentAvgWpm: number;
  avgRelief: number | null;
  reliefCount: number;
  feelings: Record<Feeling, number>;
  daily: { label: string; date: Date; words: number }[];
}

export function aggregate(sessions: SessionRecord[], days = 14): Aggregates {
  const feelings = Object.fromEntries(FEELINGS.map((f) => [f, 0])) as Record<Feeling, number>;
  let words = 0;
  let activeMs = 0;
  let bestWpm = 0;
  let reliefSum = 0;
  let reliefCount = 0;
  const byDay = new Map<string, number>();

  for (const s of sessions) {
    words += s.words;
    activeMs += s.activeMs;
    if (s.activeMs > 20000) bestWpm = Math.max(bestWpm, s.peakWpm);
    if (s.moodBefore != null && s.moodAfter != null) {
      reliefSum += s.moodBefore - s.moodAfter;
      reliefCount++;
    }
    for (const f of FEELINGS) feelings[f] += s.feelings?.[f] ?? 0;
    const k = dayKey(s.start);
    byDay.set(k, (byDay.get(k) ?? 0) + s.words);
  }

  const recent = sessions.filter((s) => s.avgWpm > 0).slice(-10);
  const recentAvgWpm = recent.length ? Math.round(recent.reduce((a, s) => a + s.avgWpm, 0) / recent.length) : 0;

  // Streak: consecutive days with a session, ending today (or yesterday).
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  if (!byDay.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  while (byDay.has(dayKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const daily: Aggregates['daily'] = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  for (let i = 0; i < days; i++) {
    daily.push({
      label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      date: new Date(d),
      words: byDay.get(dayKey(d.getTime())) ?? 0,
    });
    d.setDate(d.getDate() + 1);
  }

  return {
    sessions: sessions.length,
    words,
    activeMs,
    streak,
    bestWpm,
    recentAvgWpm,
    avgRelief: reliefCount ? reliefSum / reliefCount : null,
    reliefCount,
    feelings,
    daily,
  };
}

export function formatLong(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  return `${h}h ${mins % 60}m`;
}
