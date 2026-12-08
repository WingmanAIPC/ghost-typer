export type Emotion = 'anger' | 'sadness' | 'anxiety' | 'calm' | 'joy' | 'release' | 'neutral';
export type Feeling = Exclude<Emotion, 'neutral'>;

export const FEELINGS: Feeling[] = ['anger', 'sadness', 'anxiety', 'calm', 'joy', 'release'];

/** How each feeling shows up in the sky. */
export const WEATHER_OF: Record<Feeling, { name: string; label: string }> = {
  anger: { name: 'Storms', label: 'storm rolling in' },
  sadness: { name: 'Rain', label: 'soft rain' },
  anxiety: { name: 'Fog & wind', label: 'restless wind' },
  calm: { name: 'Clear skies', label: 'clearing' },
  joy: { name: 'Golden light', label: 'golden light' },
  release: { name: 'Release', label: 'letting go' },
};

const words = (s: string) => new Set(s.trim().split(/\s+/));

const LEXICON: Record<Feeling, { exact: Set<string>; stems: string[] }> = {
  anger: {
    exact: words(`
      angry anger angrier mad madder furious fury rage raging raged hate hated hates hating hateful
      annoyed annoying annoys irritated livid bitter outraged outrage disgusted disgusting unfair
      pissed damn dammit damned goddamn bullshit asshole assholes bitch bitchy crap crappy screw screwed
      stupid idiot idiots idiotic betrayed betrayal liar liars lied yell yelled yelling scream screamed
      sucks worst ugh argh grr wtf hostile jerk jerks toxic ruined ruins ruin selfish rude disrespect
      disrespected disrespectful sick-of fed hell smash punch cruel unbearable ridiculous insane
    `),
    stems: ['fuck', 'shit', 'frustrat', 'irritat', 'resent', 'infuriat', 'enrag', 'despis'],
  },
  sadness: {
    exact: words(`
      sad sadder saddest sadness sorrow cry crying cried cries tears teary lonely loneliness alone isolated
      miss missing missed hurt hurts hurting grief grieving grieve lost loss empty numb tired exhausted
      drained broken hopeless worthless unloved unwanted rejected rejection abandoned regret regrets
      mourn mourning ache aching defeated failure failed fail failing useless pointless weep weeping
      sob sobbing melancholy gloomy miserable misery heavy unhappy alone hollow invisible forgotten
      wish wished nobody gone dying died death funeral sorry ashamed
    `),
    stems: ['depress', 'heartbr', 'disappoint', 'lonel', 'griev'],
  },
  anxiety: {
    exact: words(`
      worry worried worries worrying nervous nerves scared scary afraid fear fears fearful terrified
      panic panicking panicked panicky stress stressed stressful stressing overwhelmed overwhelming
      overthinking overthink overthought tense tension uneasy restless dread dreading deadline deadlines
      pressure insecure insecurity doubt doubts uncertain unsure spiraling spiralling spiral racing
      shaking shaky trembling sweating paranoid frightened freaking freak chaos chaotic hectic rushed
      sleepless insomnia judged embarrassed embarrassing guilt guilty mess messy what-if ruminating
      can't-breathe trapped stuck drowning suffocating behind bills money exam exams interview
    `),
    stems: ['anx', 'worr', 'panic', 'stress', 'overwhelm', 'overthink', 'nervous', 'terrif', 'embarrass'],
  },
  calm: {
    exact: words(`
      calm calmer calming peace peaceful breathe breathing breath relax relaxed relaxing quiet rest
      resting safe safety gentle gently slow slowly still stillness okay ok fine steady soft softly
      ease easy serene centered grounded present patience patient content settle settled sleep
      meditate meditation mindful balance balanced cozy comfort comfortable tea rain-sounds nature
      ocean sea waves trees forest walk breeze home
    `),
    stems: ['calm', 'peace', 'relax', 'medita', 'mindful', 'heal', 'tranquil', 'sooth'],
  },
  joy: {
    exact: words(`
      happy happier happiest happiness joy joyful glad grateful gratitude thankful thanks thank love
      loved loving lovely loves excited exciting hope hopeful proud pride smile smiled smiling laugh
      laughed laughing beautiful wonderful amazing awesome great good best fun yay delight delighted
      blessed lucky kind kindness friend friends sunshine bright alive celebrate win won success
      succeeded accomplished brave strong cherish adore sweet hug hugs wow fantastic incredible
      better progress growing grew dream dreams music dance
    `),
    stems: ['grate', 'excit', 'laugh', 'celebrat', 'delight', 'wonderf', 'joyous'],
  },
  release: {
    exact: words(`
      release released releasing free freedom freed forgive forgiven forgiveness forgiving accept
      accepted acceptance accepting enough lighter unburden surrender surrendered goodbye bye
      letting relief relieved done finished ok-now healing closure peace-out away
    `),
    stems: ['forgiv', 'unburden', 'surrender'],
  },
};

const INTENSIFIERS = words('very so really extremely super too totally completely fucking freaking incredibly absolutely');

const normalize = (w: string) => w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z-]/g, '');

export interface Classified {
  emotion: Emotion;
  intensity: number;
}

/** Guess the feeling behind a single word, using the previous word for a little context. */
export function classify(raw: string, prevRaw = ''): Classified {
  const w = normalize(raw);
  const prev = normalize(prevRaw);
  const letters = raw.replace(/[^A-Za-z]/g, '');
  const shouting = letters.length >= 3 && letters === letters.toUpperCase();
  const bangs = Math.min(3, (raw.match(/!/g) ?? []).length);

  let intensity = 1 + bangs * 0.3;
  if (shouting) intensity *= 1.6;
  if (INTENSIFIERS.has(prev)) intensity *= 1.3;

  // Little phrases that mean letting go.
  if ((w === 'go' && (prev === 'let' || prev === 'letting')) || (w === 'on' && (prev === 'move' || prev === 'moving'))) {
    return { emotion: 'release', intensity: intensity * 1.5 };
  }
  // "not okay", "not fine", "not happy" lean the other way.
  const negated = prev === 'not' || prev === 'never' || prev === 'dont' || prev === 'cant' || prev === 'isnt';

  let found: Feeling | null = null;
  if (w.length > 0) {
    for (const f of FEELINGS) {
      const { exact, stems } = LEXICON[f];
      if (exact.has(w) || stems.some((s) => w.startsWith(s))) {
        found = f;
        break;
      }
    }
  }

  if (found && negated) {
    if (found === 'calm' || found === 'joy') found = 'sadness';
    else if (found === 'release') found = 'anxiety';
  }
  if (!found && shouting) return { emotion: 'anger', intensity: intensity * 0.6 };
  if (!found) return { emotion: 'neutral', intensity };
  return { emotion: found, intensity: Math.min(intensity, 3) };
}
