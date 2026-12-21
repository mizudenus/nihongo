import type { MouseEvent } from 'react';
import type { SpeechCue } from '../game/pronunciation';
import { useJapaneseSpeech } from '../game/useJapaneseSpeech';
import { Icon } from './Icon';

export interface SpeakButtonProps {
  cue: SpeechCue;
  label?: string;
  className?: string;
  size?: number;
}

/** Accessible speaker button: plays a Japanese cue (bundled vocab clip or browser voice). */
export function SpeakButton({ cue, label, className, size = 18 }: SpeakButtonProps) {
  const speech = useJapaneseSpeech();
  const text = label ?? `Play pronunciation: ${cue.text}`;
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    void speech.speak(cue);
  };
  return (
    <button
      type="button"
      className={className ? `speak-btn ${className}` : 'speak-btn'}
      aria-label={text}
      title={text}
      data-speak-text={cue.text}
      data-speak-audio={cue.audioId}
      onClick={onClick}
    >
      <Icon name="volume" size={size} />
    </button>
  );
}
