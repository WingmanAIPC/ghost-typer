import { FEELINGS, type Emotion, type Feeling } from './emotions';

export interface SessionRecord {
  id: string;
  start: number;
  end: number;
  activeMs: number;
  words: number;
  chars: number;
  avgWpm: number;
  peakWpm: number;
  corrections: number;
  longestBurstMs: number;
  flow: number;
  moodBefore: number | null;
  moodAfter: number | null;
  feelings: Record<Feeling, number>;
  series: number[];
}

const WINDOW = 6000;
const PAUSE = 4000;
const BURST_GAP = 2000;

const emptyFeelings = (): Record<Feeling, number> =>
  Object.fromEntries(FEELINGS.map((f) => [f, 0])) as Record<Feeling, number>;

/**
 * Tracks one writing session. Only numbers are kept — never the words.
 */
export class SessionTracker {
  readonly id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  readonly startedAt = Date.now();
  private firstInputAt = 0;
  private lastInputAt = 0;
  private burstStart = 0;
  private charTimes: number[] = [];
  private lastSampleAt = 0;
  activeMs = 0;
  chars = 0;
  words = 0;
  corrections = 0;
  peakWpm = 0;
  longestBurstMs = 0;
  feelings = emptyFeelings();
  series: number[] = [];
  moodBefore: number | null = null;
  moodAfter: number | null = null;

  get started() {
    return this.firstInputAt > 0;
  }

  private touch(now: number) {
    if (!this.firstInputAt) {
      this.firstInputAt = now;
      this.burstStart = now;
    } else {
      const gap = now - this.lastInputAt;
      if (gap < PAUSE) this.activeMs += gap;
      if (gap > BURST_GAP) {
        this.longestBurstMs = Math.max(this.longestBurstMs, this.lastInputAt - this.burstStart);
        this.burstStart = now;
      }
    }
    this.lastInputAt = now;
  }

  addChars(n: number, now = performance.now()) {
    this.touch(now);
    this.chars += n;
    for (let i = 0; i < n; i++) this.charTimes.push(now);
    const cutoff = now - WINDOW;
    while (this.charTimes.length && this.charTimes[0] < cutoff) this.charTimes.shift();
    const live = this.liveWpm(now);
    if (now - this.burstStart >= 4000 && live > this.peakWpm) this.peakWpm = live;
  }

  addCorrection(now = performance.now()) {
    this.touch(now);
    this.corrections++;
  }

  addWord(emotion: Emotion) {
    this.words++;
    if (emotion !== 'neutral') this.feelings[emotion]++;
  }

  /** Rolling words-per-minute over the last few seconds (1 word = 5 characters). */
  liveWpm(now = performance.now()) {
    if (!this.firstInputAt) return 0;
    const typing = now - this.lastInputAt < BURST_GAP;
    const win = typing ? Math.min(WINDOW, Math.max(1500, now - this.burstStart)) : WINDOW;
    let count = 0;
    for (let i = this.charTimes.length - 1; i >= 0 && this.charTimes[i] > now - win; i--) count++;
    return count / 5 / (win / 60000);
  }

  get avgWpm() {
    return this.activeMs > 3000 ? this.chars / 5 / (this.activeMs / 60000) : 0;
  }

  get flow() {
    const span = this.lastInputAt - this.firstInputAt;
    return span > 0 ? Math.min(1, this.activeMs / span) : 0;
  }

  /** Sample the live speed for the session graph; call every second or so. */
  sample(now = performance.now()) {
    if (!this.firstInputAt || now - this.lastSampleAt < 2000) return;
    if (now - this.lastInputAt > PAUSE) return;
    this.lastSampleAt = now;
    this.series.push(Math.round(this.liveWpm(now)));
  }

  toRecord(): SessionRecord {
    const longest = Math.max(this.longestBurstMs, this.lastInputAt - this.burstStart);
    return {
      id: this.id,
      start: this.startedAt,
      end: Date.now(),
      activeMs: Math.round(this.activeMs),
      words: this.words,
      chars: this.chars,
      avgWpm: Math.round(this.avgWpm),
      peakWpm: Math.round(Math.max(this.peakWpm, this.avgWpm)),
      corrections: this.corrections,
      longestBurstMs: Math.round(longest),
      flow: Math.round(this.flow * 100) / 100,
      moodBefore: this.moodBefore,
      moodAfter: this.moodAfter,
      feelings: { ...this.feelings },
      series: downsample(this.series, 60),
    };
  }
}

export function downsample(xs: number[], max: number): number[] {
  if (xs.length <= max) return [...xs];
  const out: number[] = [];
  const step = xs.length / max;
  for (let i = 0; i < max; i++) {
    const a = Math.floor(i * step);
    const b = Math.max(a + 1, Math.floor((i + 1) * step));
    let s = 0;
    for (let j = a; j < b; j++) s += xs[j];
    out.push(Math.round(s / (b - a)));
  }
  return out;
}

export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}:${String(sec).padStart(2, '0')}`;
  return `0:${String(sec).padStart(2, '0')}`;
}
