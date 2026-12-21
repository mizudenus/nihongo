import {
  getPronunciationSnapshot,
  hasBundledAudio,
  hasVocabAudio,
  pronounce,
  type PronounceResult,
  type SpeechCue,
} from './pronunciation';
import type { Question } from './questions';

export type AutoSpeakKind = 'listening' | 'prompt';

export interface AutoSpeakCue {
  cue: SpeechCue;
  kind: AutoSpeakKind;
}

export interface AutoSpeakStart extends AutoSpeakCue {
  result: Promise<PronounceResult>;
}

/**
 * Picks the cue that should play automatically when a question appears.
 * - Prompt cue: the safe Japanese prompt (e.g. the vocabulary word being asked about).
 * - Listening cue: the clip for a listening question, which never reveals the answer text.
 * Answer cues are separate (question.answerSpeech) and only play after submission.
 */
export function autoCueForQuestion(question: Question | null | undefined): AutoSpeakCue | null {
  if (!question) return null;
  if (question.promptSpeech && question.promptSpeech.text.trim()) {
    return { cue: question.promptSpeech, kind: 'prompt' };
  }
  if (question.kind === 'choice' && question.audio && question.audio.text.trim()) {
    const explicitId =
      question.audio.audioId && hasBundledAudio(question.audio.audioId) ? question.audio.audioId : undefined;
    const audioId = explicitId ?? (hasVocabAudio(question.itemId) ? question.itemId : undefined);
    const playable = !!audioId || getPronunciationSnapshot().voiceAvailable;
    if (!playable) return null;
    return { cue: { text: question.audio.text, audioId }, kind: 'listening' };
  }
  return null;
}

export function autoCueKey(entryKey: string, found: AutoSpeakCue): string {
  return `${entryKey}:${found.kind}:${found.cue.audioId ?? found.cue.text}`;
}

export interface InitialAutoCue {
  /** Key matching the session entry, used to guard failure handling. */
  key: string;
  entryKey: string;
  kind: AutoSpeakKind;
  result: Promise<PronounceResult>;
}

/**
 * Starts the automatic cue for a session entry synchronously. Call this straight
 * from a click/key handler (Start lesson, Resume, Next, Continue, Refill hearts)
 * so the media element's play() runs inside the user gesture. `pronounce` starts
 * playback before its first await.
 */
export function startAutoCue(entryKey: string, question: Question | null | undefined): InitialAutoCue | null {
  const found = autoCueForQuestion(question);
  if (!found) return null;
  return {
    key: autoCueKey(entryKey, found),
    entryKey,
    kind: found.kind,
    result: pronounce(found.cue, { silent: true }),
  };
}
