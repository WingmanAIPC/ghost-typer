import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, type Ref } from 'react';
import { classify, type Emotion } from '../engine/emotions';
import { LINGER_MS, type Linger } from '../engine/storage';
import { scene } from '../fx/scene';

export interface TypingLineHandle {
  /** Send every word on the line skyward in a cascade. Returns how many words left. */
  releaseAll(): number;
  focus(): void;
  blur(): void;
}

interface Props {
  ref?: Ref<TypingLineHandle>;
  active: boolean;
  linger: Linger;
  placeholder: string | null;
  onInput: () => void;
  onChars: (n: number) => void;
  onCorrection: () => void;
  onRelease: (emotion: Emotion) => void;
  onEmptyChange?: (empty: boolean) => void;
}

interface Word {
  id: number;
  text: string;
  emotion: Emotion;
  releaseAt: number;
}

const SENTENCE_END = /[.!?…]["'”’)\]]*$/;

export function TypingLine(props: Props) {
  const { ref, active, placeholder } = props;
  const propsRef = useRef(props);
  propsRef.current = props;

  const taRef = useRef<HTMLTextAreaElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const prevX = useRef(new Map<string, number>());
  const model = useRef({ committed: [] as Word[], current: '' });
  const lastValue = useRef('');
  const lastWord = useRef('');
  const composing = useRef(false);
  const nextId = useRef(1);
  const wasEmpty = useRef(true);
  // Released words leave a gap that closes gently, so the line never jumps under a rising word.
  const departing = useRef<{ id: number; width: number }[]>([]);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  /** Snapshot where every word sits, then re-render; the layout effect glides them from there. */
  const rerender = useCallback(() => {
    const line = lineRef.current;
    if (line) {
      const base = line.offsetLeft;
      for (const [key, el] of els.current) prevX.current.set(key, base + el.offsetLeft);
    }
    bump();
  }, []);

  const serialize = () => {
    const { committed, current } = model.current;
    const head = committed.map((w) => w.text).join(' ');
    return committed.length ? `${head} ${current}` : current;
  };

  const syncTextarea = () => {
    const ta = taRef.current;
    const v = serialize();
    lastValue.current = v;
    if (ta && ta.value !== v) {
      ta.value = v;
      ta.setSelectionRange(v.length, v.length);
    }
  };

  const lingerMs = () => LINGER_MS[propsRef.current.linger];

  const cascade = (upTo: number, startDelay = 0) => {
    const now = performance.now();
    model.current.committed.forEach((w, k) => {
      if (k <= upTo) w.releaseAt = Math.min(w.releaseAt, now + startDelay + k * 95);
    });
  };

  const releaseWord = useCallback((w: Word) => {
    const el = els.current.get(String(w.id));
    const rect = el?.getBoundingClientRect();
    if (el) {
      departing.current.push({ id: w.id, width: el.offsetWidth });
      window.setTimeout(() => {
        departing.current = departing.current.filter((d) => d.id !== w.id);
        rerender();
      }, 700);
    }
    model.current.committed = model.current.committed.filter((x) => x.id !== w.id);
    els.current.delete(String(w.id));
    prevX.current.delete(String(w.id));
    if (!composing.current) syncTextarea();
    if (rect && rect.width > 0) scene.release(w.text, rect, w.emotion);
    propsRef.current.onRelease(w.emotion);
    rerender();
  }, [rerender]);

  const commitWords = (texts: string[], now: number) => {
    const out: Word[] = [];
    for (const text of texts) {
      const c = classify(text, lastWord.current);
      lastWord.current = text;
      out.push({ id: nextId.current++, text, emotion: c.emotion, releaseAt: now + lingerMs() });
      scene.commit(c.emotion, c.intensity);
    }
    return out;
  };

  const parse = (inputType = '') => {
    const ta = taRef.current;
    if (!ta || composing.current) return;
    const raw = ta.value;
    const now = performance.now();
    const delta = raw.length - lastValue.current.length;
    const newline = /[\r\n]/.test(raw);

    if (delta > 0) {
      if (inputType !== 'insertFromPaste') propsRef.current.onChars(Math.min(delta, 4));
      scene.key();
    } else if (delta < 0) {
      propsRef.current.onCorrection();
      scene.key();
    }
    if (raw.length) propsRef.current.onInput();

    const tokens = raw.split(/\s+/).filter(Boolean);
    const trailing = /\s$/.test(raw);
    const nextCommitted = trailing ? tokens : tokens.slice(0, -1);
    let nextCurrent = trailing ? '' : (tokens[tokens.length - 1] ?? '');
    if (nextCurrent.length > 32) {
      nextCommitted.push(nextCurrent);
      nextCurrent = '';
    }

    const old = model.current.committed;
    const kept: Word[] = [];
    let i = 0;
    for (; i < nextCommitted.length && i < old.length && old[i].text === nextCommitted[i]; i++) kept.push(old[i]);
    const added = commitWords(nextCommitted.slice(i), now);
    model.current.committed = [...kept, ...added];
    model.current.current = nextCurrent;

    if (newline) {
      if (nextCurrent) {
        model.current.committed.push(...commitWords([nextCurrent], now));
        model.current.current = '';
      }
      cascade(model.current.committed.length);
    } else if (propsRef.current.linger === 'sentence') {
      const list = model.current.committed;
      for (let k = list.length - 1; k >= 0; k--) {
        if (SENTENCE_END.test(list[k].text)) {
          cascade(k, 350);
          break;
        }
      }
    }

    syncTextarea();
    rerender();
  };

  // Release loop: words leave the line in order once their time is up.
  useEffect(() => {
    const id = window.setInterval(() => {
      const first = model.current.committed[0];
      if (first && performance.now() >= first.releaseAt) releaseWord(first);
    }, 50);
    return () => window.clearInterval(id);
  }, [releaseWord]);

  // When the linger setting changes, reschedule words already on the line.
  useEffect(() => {
    const now = performance.now();
    const ms = LINGER_MS[props.linger];
    model.current.committed.forEach((w, k) => {
      w.releaseAt = Number.isFinite(ms) ? now + Math.min(ms, 600) + k * 95 : Infinity;
    });
  }, [props.linger]);

  useImperativeHandle(ref, () => ({
    releaseAll() {
      const now = performance.now();
      const { current } = model.current;
      if (current) {
        model.current.committed.push(...commitWords([current], now));
        model.current.current = '';
      }
      const n = model.current.committed.length;
      cascade(n);
      syncTextarea();
      rerender();
      return n;
    },
    focus() {
      taRef.current?.focus({ preventScroll: true });
    },
    blur() {
      taRef.current?.blur();
    },
  }));

  useEffect(() => {
    if (active) taRef.current?.focus({ preventScroll: true });
    else taRef.current?.blur();
  }, [active]);

  // FLIP: glide words to their new spots as the centred line grows and shrinks,
  // and keep the line from overflowing by releasing its oldest word early.
  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line) return;
    const base = line.offsetLeft;
    for (const [key, el] of els.current) {
      const x = base + el.offsetLeft;
      const before = prevX.current.get(key);
      if (before !== undefined && Math.abs(before - x) > 0.5) {
        el.animate([{ transform: `translateX(${before - x}px)` }, { transform: 'translateX(0)' }], {
          duration: 170,
          easing: 'cubic-bezier(.2,.7,.3,1)',
          composite: 'add',
        });
      }
    }
    prevX.current.clear();
    const isEmpty = model.current.committed.length === 0 && model.current.current.length === 0;
    if (isEmpty !== wasEmpty.current) {
      wasEmpty.current = isEmpty;
      propsRef.current.onEmptyChange?.(isEmpty);
    }
    const max = Math.min(window.innerWidth * 0.86, 980);
    const first = model.current.committed[0];
    if (first && line.scrollWidth > max) first.releaseAt = Math.min(first.releaseAt, performance.now());
  });

  const setEl = (key: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(key, el);
    else els.current.delete(key);
  };

  const { committed, current } = model.current;
  const empty = committed.length === 0 && current.length === 0;

  return (
    <div className="line-wrap" onPointerDown={() => taRef.current?.focus({ preventScroll: true })}>
      <div className="line line-font" ref={lineRef} aria-hidden="true">
        {departing.current.map((d) => (
          <span key={`gap-${d.id}`} className="spacer" style={{ width: d.width }} />
        ))}
        {committed.map((w) => (
          <span key={w.id} ref={setEl(String(w.id))} className={`word emo-${w.emotion}`}>
            {w.text}
          </span>
        ))}
        <span ref={setEl('current')} className="word current">
          {current}
          <span className={`caret ${empty && placeholder ? 'caret-idle' : ''}`} />
        </span>
      </div>
      {empty && placeholder && <div className="placeholder line-font">{placeholder}</div>}
      <textarea
        ref={taRef}
        className="capture"
        aria-label="Write here. Words drift away as you type."
        autoCapitalize="sentences"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        rows={1}
        onInput={(e) => parse((e.nativeEvent as InputEvent).inputType)}
        onCompositionStart={() => (composing.current = true)}
        onCompositionEnd={() => {
          composing.current = false;
          parse();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Tab') e.preventDefault();
          if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !composing.current) {
            e.preventDefault();
            const ta = taRef.current!;
            ta.value = ta.value + '\n';
            parse('insertLineBreak');
          }
        }}
        onSelect={(e) => {
          const ta = e.currentTarget;
          const end = ta.value.length;
          if (ta.selectionStart !== end || ta.selectionEnd !== end) ta.setSelectionRange(end, end);
        }}
      />
    </div>
  );
}
