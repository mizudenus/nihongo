import { useCallback, useSyncExternalStore } from 'react';
import {
  dismissPronunciationFeedback,
  enableBlockedPronunciation,
  getPronunciationNotice,
  getPronunciationSnapshot,
  getServerPronunciationSnapshot,
  pronounce,
  playCueSequence,
  stopPronunciation,
  subscribePronunciation,
  type PronounceOptions,
  type PronounceResult,
  type PronounceTarget,
  type PronunciationSnapshot,
  type SequenceOptions,
  type SpeechCue,
} from './pronunciation';

export interface JapaneseSpeech {
  /** True when a Japanese browser voice is available for speech synthesis. */
  available: boolean;
  voiceAvailable: boolean;
  voiceName: string | null;
  voiceLang: string | null;
  /** Plays a cue: bundled vocab clip first, browser Japanese voice as fallback. */
  speak: (target: PronounceTarget | SpeechCue | string, options?: PronounceOptions) => Promise<PronounceResult>;
  /** Plays several cues in order (bundled clips first), one after another. */
  speakSequence: (cues: SpeechCue[], options?: SequenceOptions) => Promise<void>;
  cancel: () => void;
  snapshot: PronunciationSnapshot;
}

const getServerSnapshot = (): PronunciationSnapshot => getServerPronunciationSnapshot();

export function useJapaneseSpeech(): JapaneseSpeech {
  const snapshot = useSyncExternalStore(subscribePronunciation, getPronunciationSnapshot, getServerSnapshot);
  const speak = useCallback(
    (target: PronounceTarget | SpeechCue | string, options?: PronounceOptions) => pronounce(target, options),
    [],
  );
  const speakSequence = useCallback((cues: SpeechCue[], options?: SequenceOptions) => playCueSequence(cues, options), []);
  const cancel = useCallback(() => stopPronunciation(), []);

  return {
    available: snapshot.voiceAvailable,
    voiceAvailable: snapshot.voiceAvailable,
    voiceName: snapshot.voiceName,
    voiceLang: snapshot.voiceLang,
    speak,
    speakSequence,
    cancel,
    snapshot,
  };
}

const getServerNotice = (): string | null => null;

export interface PronunciationNoticeState {
  notice: string | null;
  /** True when an automatic pronunciation was blocked and one tap can enable it. */
  needsEnable: boolean;
  /** Retries the blocked cue straight from the tap handler. */
  enable: () => void;
  dismiss: () => void;
}

export function usePronunciationNotice(): PronunciationNoticeState {
  const notice = useSyncExternalStore(subscribePronunciation, getPronunciationNotice, getServerNotice);
  const snapshot = useSyncExternalStore(subscribePronunciation, getPronunciationSnapshot, getServerSnapshot);
  const enable = useCallback(() => enableBlockedPronunciation(), []);
  const dismiss = useCallback(() => dismissPronunciationFeedback(), []);
  return { notice, needsEnable: snapshot.needsSoundEnable, enable, dismiss };
}
