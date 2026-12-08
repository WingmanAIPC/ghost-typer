import { Lock, Volume2, VolumeX } from 'lucide-react';
import { MoodPicker } from './Mood';

interface Props {
  visible: boolean;
  returning: boolean;
  mood: number | null;
  moodCheck: boolean;
  sound: boolean;
  onMood: (v: number) => void;
  onToggleSound: () => void;
}

export function Welcome({ visible, returning, mood, moodCheck, sound, onMood, onToggleSound }: Props) {
  return (
    <section className={`welcome ${visible ? '' : 'gone'}`} aria-hidden={!visible}>
      <h1 className="title">Ghost Typer</h1>
      <p className="tagline">
        {returning ? 'Welcome back. ' : ''}Type what’s weighing on you. Watch it drift up into the clouds and disappear.
      </p>
      {moodCheck && (
        <div className="checkin">
          <p className="checkin-q">How heavy does your mind feel right now?</p>
          <MoodPicker value={mood} onPick={onMood} />
        </div>
      )}
      <div className="welcome-foot">
        <span className="privacy">
          <Lock size={13} strokeWidth={1.75} /> Nothing you write is saved or sent anywhere. Only your stats stay on this device.
        </span>
        <button type="button" className="chip" onClick={onToggleSound}>
          {sound ? <Volume2 size={14} /> : <VolumeX size={14} />} Sound {sound ? 'on' : 'off'}
        </button>
      </div>
    </section>
  );
}
