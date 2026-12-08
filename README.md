# Ghost Typer

A private journal for word-vomit venting. Type what's weighing on you and watch each word
lift off the line, break into letters and drift up into an animated cloudy sky until it's gone.

The sky reacts to what you write and how fast you write it:

| You type… | The sky does… |
| --- | --- |
| Angry words, swearing, ALL CAPS | Clouds darken, embers fly, lightning (and thunder with sound on) |
| Sad words | Cool light and rain; words droop before rising |
| Anxious words | Restless wind and mist; words spiral away |
| Calm words | Clouds part and the sky clears |
| Grateful, happy words | Golden light and sparkles |
| "let go", "forgive", "release"… | A gust that clears the sky |
| Fast typing | Stronger wind |

Every feeling fades on its own: storms pass if you let them.

## Features

- **Floating words.** Space sends a word skyward, Enter lets the whole line go, Esc ends the session.
  Choose how long words linger: instantly, after a breath, slowly, or a sentence at a time.
- **Typing stats.** Live and average WPM, top speed, longest flow, writing time, words released.
- **Mood check-in.** Note how heavy your mind feels before and after (Clear → Stormy) and see
  how much lighter sessions leave you over time.
- **Stats dashboard.** Words per day, speed over sessions, your "weather" history, streaks, recent sessions, JSON export.
- **Breathing.** A one-minute guided breath (in 4 · out 6, or box breathing) that the sky breathes along with.
- **Day, dusk and night skies** (auto by time of day), three lettering styles, calmer-visuals mode.
- **Generated sound** (off by default): wind, rain, thunder, soft key taps and a pentatonic chime per word.

## Privacy

Nothing you type is stored or sent anywhere. Words exist only on screen until they float away.
Only numbers (speed, word counts, feeling tallies, mood check-ins) are saved, in your browser's
`localStorage`. Fonts are bundled; the app makes no third-party requests.

## Develop

```bash
npm install
npm run dev
```

`npm run build` type-checks and builds to `dist/`. Built with React, TypeScript and Vite; the sky is a
WebGL fragment shader, particles are a 2D canvas, and sound is synthesised with Web Audio.
