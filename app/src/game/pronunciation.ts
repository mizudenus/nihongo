import type { TrackedItem } from '../data/tracked';
import { ANIME_AUDIO_IDS } from './animeAudio.generated';
import { JLPT_AUDIO_IDS } from './jlptAudio.generated';
import { VOCAB_AUDIO_IDS } from './vocabAudio.generated';

/** A Japanese utterance that can be played by the pronunciation engine. */
export interface SpeechCue {
  /** Japanese text used for browser speech synthesis and shown next to speaker buttons. */
  text: string;
  /** Vocabulary item id: when set and bundled, its recorded clip is preferred over speech synthesis. */
  audioId?: string;
}

export interface PronounceTarget {
  text: string;
  audioId?: string;
  rate?: number;
}

export interface PronounceOptions {
  /** Automatic playback: suppress the visible notice when audio cannot play. */
  silent?: boolean;
  rate?: number;
}

export type PronounceFailureReason = 'blocked' | 'no-voice' | 'error';

export interface PronounceResult {
  ok: boolean;
  source?: 'bundled' | 'speech';
  reason?: PronounceFailureReason;
}

export interface PronunciationSnapshot {
  voiceAvailable: boolean;
  voiceName: string | null;
  voiceLang: string | null;
  /** True once the shared audio element has played successfully after a user gesture. */
  audioUnlocked: boolean;
  /** True when an automatic pronunciation was blocked and a one-tap enable action can retry it. */
  needsSoundEnable: boolean;
}

export const PRONUNCIATION_NOTICE_NO_VOICE =
  'No Japanese voice is available for this text. Vocabulary words still play from the built-in audio — to hear other Japanese aloud, install a Japanese voice in your system settings.';
export const PRONUNCIATION_NOTICE_BLOCKED = 'Your browser blocked the sound. Tap the speaker button to hear it.';
export const PRONUNCIATION_NOTICE_ENABLE = 'Sound is waiting for one tap. Tap Enable sound to hear the word.';
export const PRONUNCIATION_NOTICE_ERROR = 'Audio couldn’t be played. Please try again.';

interface VoiceLike {
  name?: string;
  lang?: string;
  default?: boolean;
  localService?: boolean;
  voiceURI?: string;
}

const PREFERRED_VOICE_PATTERNS: RegExp[] = [
  /kyoko/i,
  /otoya/i,
  /o-?ren/i,
  /hattori/i,
  /haruka/i,
  /ayumi/i,
  /sayaka/i,
  /nanami/i,
  /keita/i,
  /ichiro/i,
  /google\s*(日本語|japanese)/i,
];

const NOVELTY_VOICE_PATTERN =
  /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|albert|bad news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph)\b/i;

export function normalizeVoiceLang(lang: string | null | undefined): string {
  return (lang || '').trim().toLowerCase().replace(/_/g, '-');
}

export function isJapaneseVoice(voice: VoiceLike): boolean {
  const lang = normalizeVoiceLang(voice.lang);
  return lang === 'ja' || lang.startsWith('ja-');
}

function voiceScore(voice: VoiceLike): number {
  const lang = normalizeVoiceLang(voice.lang);
  let score = 0;
  if (lang === 'ja-jp') score += 20;
  else if (lang.startsWith('ja')) score += 10;
  if (voice.localService) score += 6;
  if (voice.default) score += 2;
  const name = (voice.name || '').trim();
  const preferred = PREFERRED_VOICE_PATTERNS.findIndex((pattern) => pattern.test(name));
  if (preferred >= 0) score += 30 - preferred;
  if (NOVELTY_VOICE_PATTERN.test(name)) score -= 15;
  if (/compact|espeak|festival/i.test(name)) score -= 4;
  return score;
}

/** Picks the most natural available Japanese voice (Kyoko and similar local voices first). */
export function pickBestJapaneseVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const voice of voices) {
    if (!isJapaneseVoice(voice)) continue;
    const score = voiceScore(voice);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

const VOCAB_AUDIO_SET = new Set<string>(VOCAB_AUDIO_IDS);
const JLPT_AUDIO_SET = new Set<string>(JLPT_AUDIO_IDS);
const ANIME_AUDIO_SET = new Set<string>(ANIME_AUDIO_IDS);

export function hasVocabAudio(audioId: string | undefined | null): boolean {
  return !!audioId && VOCAB_AUDIO_SET.has(audioId);
}

export function hasJlptAudio(audioId: string | undefined | null): boolean {
  return !!audioId && JLPT_AUDIO_SET.has(audioId);
}

export function hasAnimeAudio(audioId: string | undefined | null): boolean {
  return !!audioId && ANIME_AUDIO_SET.has(audioId);
}

/** True when a bundled clip exists for this id (Foundations vocabulary, JLPT or Anime Lab audio). */
export function hasBundledAudio(audioId: string | undefined | null): boolean {
  return hasVocabAudio(audioId) || hasJlptAudio(audioId) || hasAnimeAudio(audioId);
}

/** Relative URL of a bundled pronunciation clip, or null when the id has no clip. */
export function bundledAudioUrl(audioId: string): string | null {
  let folder: string | null = null;
  if (hasVocabAudio(audioId)) folder = 'vocab';
  else if (hasJlptAudio(audioId)) folder = 'jlpt';
  else if (hasAnimeAudio(audioId)) folder = 'anime';
  if (!folder) return null;
  const base = import.meta.env.BASE_URL || './';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}audio/${folder}/${audioId}.m4a`;
}

export function vocabAudioUrl(audioId: string): string | null {
  if (!hasVocabAudio(audioId)) return null;
  return bundledAudioUrl(audioId);
}

/** Manual pronunciations for items listed outside a session (review lists, etc.). */
export function speechCueForItem(item: TrackedItem): SpeechCue | undefined {
  switch (item.type) {
    case 'hiragana':
    case 'katakana':
      return { text: item.kana };
    case 'vocab':
      return { text: item.kana, audioId: item.id };
    case 'kanji':
      return { text: item.kana };
    case 'reading':
      return { text: item.titleKana || item.title };
    default:
      return undefined;
  }
}

// A tiny valid 8 kHz mono 8-bit silent WAV used only to unlock playback on the first gesture.
const SILENT_WAV =
  'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';

const SERVER_SNAPSHOT: PronunciationSnapshot = {
  voiceAvailable: false,
  voiceName: null,
  voiceLang: null,
  audioUnlocked: false,
  needsSoundEnable: false,
};

let snapshot: PronunciationSnapshot = SERVER_SNAPSHOT;
let notice: string | null = null;
let pendingCue: PronounceTarget | null = null;
const listeners = new Set<() => void>();
let voiceWatchStarted = false;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollUntil = 0;
let audioEl: HTMLAudioElement | null = null;
let audioUnlocked = false;
let unlockAttempt = 0;
let playToken = 0;
let sequenceToken = 0;

const isBrowser = (): boolean => typeof window !== 'undefined';

function getSynth(): SpeechSynthesis | null {
  if (!isBrowser()) return null;
  try {
    return 'speechSynthesis' in window ? window.speechSynthesis : null;
  } catch {
    return null;
  }
}

function getVoicesSafe(synth: SpeechSynthesis): SpeechSynthesisVoice[] {
  try {
    const voices = synth.getVoices();
    return Array.isArray(voices) ? voices : [];
  } catch {
    return [];
  }
}

function emit(): void {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // A broken subscriber must not stop pronunciation for everyone else.
    }
  }
}

function updateSnapshot(patch: Partial<PronunciationSnapshot>): boolean {
  const next: PronunciationSnapshot = { ...snapshot, ...patch };
  if (
    next.voiceAvailable === snapshot.voiceAvailable &&
    next.voiceName === snapshot.voiceName &&
    next.voiceLang === snapshot.voiceLang &&
    next.audioUnlocked === snapshot.audioUnlocked &&
    next.needsSoundEnable === snapshot.needsSoundEnable
  ) {
    return false;
  }
  snapshot = next;
  emit();
  return true;
}

function refreshVoices(): void {
  if (!isBrowser()) return;
  const synth = getSynth();
  const best = synth ? pickBestJapaneseVoice(getVoicesSafe(synth)) : null;
  updateSnapshot({
    voiceAvailable: !!best,
    voiceName: best?.name ?? null,
    voiceLang: best?.lang ?? null,
  });
}

/**
 * Creates (once) the single shared <audio> element attached to <body>. Keeping
 * one attached element and reusing it means the browser's user-gesture unlock
 * carries over to every later automatic and manual pronunciation.
 */
function getAudioElement(): HTMLAudioElement | null {
  if (!isBrowser()) return null;
  if (audioEl) return audioEl;
  try {
    const el = document.createElement('audio');
    el.id = 'nq-pronunciation-audio';
    el.setAttribute('data-nq-pronunciation-audio', 'true');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('playsinline', '');
    el.setAttribute('preload', 'auto');
    el.tabIndex = -1;
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    el.style.top = '0';
    el.style.width = '1px';
    el.style.height = '1px';
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    audioEl = el;
    if (document.body) document.body.appendChild(el);
    return el;
  } catch {
    return null;
  }
}

/**
 * Primes the shared audio element inside a real user gesture (capture phase).
 * This is what lets later automatic clips play on browsers that require a
 * gesture, even when the automatic attempt happens outside the handler.
 */
function unlockFromGesture(): void {
  if (!isBrowser() || audioUnlocked) return;
  const el = getAudioElement();
  if (!el) return;
  const attempt = ++unlockAttempt;
  const tokenAtStart = playToken;
  try {
    if (el.src !== SILENT_WAV) {
      el.pause();
      el.src = SILENT_WAV;
    }
    const started = el.play();
    if (started && typeof started.then === 'function') {
      started
        .then(() => {
          if (attempt !== unlockAttempt || tokenAtStart !== playToken) return;
          if (el.src !== SILENT_WAV) return;
          audioUnlocked = true;
          updateSnapshot({ audioUnlocked: true });
        })
        .catch(() => {
          // The gesture may be consumed by real playback (abort) or the browser may still refuse; ignore.
        });
    }
  } catch {
    // Ignore priming failures; the next real play attempt will report accurately.
  }
}

function ensureVoiceWatch(): void {
  if (!isBrowser() || voiceWatchStarted) return;
  voiceWatchStarted = true;
  refreshVoices();
  getAudioElement();

  const synth = getSynth();
  if (synth) {
    try {
      synth.addEventListener('voiceschanged', refreshVoices);
    } catch {
      try {
        (synth as SpeechSynthesis & { onvoiceschanged?: (() => void) | null }).onvoiceschanged = refreshVoices;
      } catch {
        // Ignore browsers that allow neither event hook.
      }
    }
  }

  // Some browsers populate getVoices() asynchronously and do not fire voiceschanged reliably.
  pollUntil = Date.now() + 6000;
  if (!snapshot.voiceAvailable) {
    pollTimer = setInterval(() => {
      refreshVoices();
      if (snapshot.voiceAvailable || Date.now() >= pollUntil) {
        if (pollTimer !== null) window.clearInterval(pollTimer);
        pollTimer = null;
      }
    }, 250);
  }

  // Capture-phase listeners run before the app's handlers, so the element is primed
  // before a click/key handler synchronously starts real playback.
  const onGesture = () => {
    refreshVoices();
    unlockFromGesture();
  };
  try {
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchend', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true });
  } catch {
    // Ignore non-DOM environments.
  }
}

export function subscribePronunciation(listener: () => void): () => void {
  listeners.add(listener);
  ensureVoiceWatch();
  return () => {
    listeners.delete(listener);
  };
}

export function getPronunciationSnapshot(): PronunciationSnapshot {
  return snapshot;
}

export function getServerPronunciationSnapshot(): PronunciationSnapshot {
  return SERVER_SNAPSHOT;
}

export function getPronunciationNotice(): string | null {
  return notice;
}

export function clearPronunciationNotice(): void {
  if (notice === null) return;
  notice = null;
  emit();
}

function setNotice(next: string): void {
  if (notice === next) return;
  notice = next;
  emit();
}

function stopCurrent(): void {
  sequenceToken += 1;
  playToken += 1;
  unlockAttempt += 1;
  if (audioEl) {
    try {
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch {
      // Ignore media elements that cannot be reset.
    }
  }
  const synth = getSynth();
  if (synth) {
    try {
      synth.cancel();
    } catch {
      // Ignore browsers where cancel is unavailable.
    }
  }
}

/** Stops any pronunciation that is currently playing (bundled audio and/or speech synthesis). */
export function stopPronunciation(): void {
  stopCurrent();
}

async function playBundled(audioId: string): Promise<PronounceResult> {
  const url = bundledAudioUrl(audioId);
  if (!url) return { ok: false, reason: 'error' };
  const el = getAudioElement();
  if (!el) return { ok: false, reason: 'error' };
  // Any pending unlock attempt is superseded by this real clip.
  unlockAttempt += 1;
  try {
    el.pause();
    el.src = url;
    try {
      el.currentTime = 0;
    } catch {
      // Some media elements disallow setting currentTime before metadata loads.
    }
    const started = el.play();
    if (started && typeof started.then === 'function') await started;
    audioUnlocked = true;
    updateSnapshot({ audioUnlocked: true });
    return { ok: true, source: 'bundled' };
  } catch (error) {
    const name =
      error && typeof error === 'object' && 'name' in error ? String((error as { name?: unknown }).name) : '';
    return { ok: false, reason: name === 'NotAllowedError' ? 'blocked' : 'error' };
  }
}

function speakWithSpeech(text: string, rate: number, token: number): PronounceResult {
  const synth = getSynth();
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return { ok: false, reason: 'no-voice' };
  refreshVoices();
  const voice = pickBestJapaneseVoice(getVoicesSafe(synth));
  if (!voice) return { ok: false, reason: 'no-voice' };
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang ? voice.lang.replace('_', '-') : 'ja-JP';
    utterance.rate = Math.min(1.5, Math.max(0.5, rate));
    utterance.pitch = 1;
    utterance.volume = 1;
    try {
      synth.cancel();
    } catch {
      // Ignore cancel failures and try to speak anyway.
    }
    if (token !== playToken) return { ok: true, source: 'speech' };
    synth.speak(utterance);
    return { ok: true, source: 'speech' };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

function markSuccess(): void {
  const hadFeedback = notice !== null || pendingCue !== null || snapshot.needsSoundEnable;
  notice = null;
  pendingCue = null;
  const changed = updateSnapshot({ needsSoundEnable: false, audioUnlocked });
  // updateSnapshot emits when the snapshot changed; if only the notice changed, emit here.
  if (hadFeedback && !changed) emit();
}

function failure(reason: PronounceFailureReason, silent: boolean, cue?: PronounceTarget): PronounceResult {
  if (!silent) {
    pendingCue = null;
    setNotice(
      reason === 'blocked'
        ? PRONUNCIATION_NOTICE_BLOCKED
        : reason === 'no-voice'
          ? PRONUNCIATION_NOTICE_NO_VOICE
          : PRONUNCIATION_NOTICE_ERROR,
    );
  } else if (reason === 'blocked' && cue) {
    pendingCue = { text: cue.text, audioId: cue.audioId, rate: cue.rate };
    updateSnapshot({ needsSoundEnable: true });
  }
  return { ok: false, reason };
}

/**
 * Plays a Japanese cue. Built-in vocabulary audio is tried first; if it cannot play,
 * the browser's Japanese speech voice is used as a fallback. Any previous audio is
 * stopped before new audio starts, so clips never overlap.
 *
 * This function starts the media element synchronously before its first await, so
 * calling it directly inside a click/key handler keeps playback inside the gesture.
 */
export async function pronounce(
  target: PronounceTarget | SpeechCue | string,
  options: PronounceOptions = {},
): Promise<PronounceResult> {
  const silent = options.silent === true;
  const cue: PronounceTarget =
    typeof target === 'string'
      ? { text: target, rate: options.rate }
      : {
          text: target.text,
          audioId: target.audioId,
          rate: options.rate ?? ('rate' in target ? target.rate : undefined),
        };
  if (!cue.text || !cue.text.trim()) return failure('error', silent);

  stopCurrent();
  const token = playToken;

  if (cue.audioId && hasBundledAudio(cue.audioId)) {
    const bundled = await playBundled(cue.audioId);
    if (token !== playToken) return { ok: true, source: 'bundled' };
    if (bundled.ok) {
      markSuccess();
      return bundled;
    }
    if (bundled.reason === 'blocked') return failure('blocked', silent, cue);
    // Built-in clip could not play (missing file, unsupported codec): fall back to speech synthesis.
  }

  const spoken = speakWithSpeech(cue.text, cue.rate ?? 0.88, token);
  if (spoken.ok) {
    markSuccess();
    return spoken;
  }
  return failure(spoken.reason ?? 'error', silent, cue);
}

/**
 * Retries the last automatically blocked cue from a real tap/click. Call this
 * directly from the "Enable sound" button's onClick handler.
 */
export function enableBlockedPronunciation(): void {
  const cue = pendingCue;
  pendingCue = null;
  if (snapshot.needsSoundEnable) {
    updateSnapshot({ needsSoundEnable: false });
  }
  if (cue) {
    void pronounce({ text: cue.text, audioId: cue.audioId, rate: cue.rate }, { silent: false });
  } else {
    unlockFromGesture();
  }
}

/** Dismisses both a visible notice and any pending "Enable sound" state. */
export function dismissPronunciationFeedback(): void {
  const hadNotice = notice !== null;
  notice = null;
  pendingCue = null;
  if (snapshot.needsSoundEnable) {
    updateSnapshot({ needsSoundEnable: false });
  } else if (hadNotice) {
    emit();
  }
}

/* ------------------------------------------------------------------ */
/* Sequential playback (Anime Lab “Replay all”, shadowing playlists)   */
/* ------------------------------------------------------------------ */

export interface SequenceOptions {
  /** Called with the index of the cue that is about to play. */
  onCue?: (index: number) => void;
  /** Called when the last cue finished playing (not called after cancel). */
  onDone?: () => void;
  /** Called when a cue could not be played; the sequence stops. */
  onFailure?: (reason: PronounceFailureReason, index: number) => void;
  /** Speech-synthesis rate for cues without a bundled clip. */
  rate?: number;
  /** Pause between clips, in ms. */
  gapMs?: number;
}

interface ClipResult {
  ok: boolean;
  reason?: PronounceFailureReason;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function playClipAndWait(el: HTMLAudioElement, url: string): Promise<ClipResult> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: ClipResult) => {
      if (settled) return;
      settled = true;
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
      el.removeEventListener('pause', onPause);
      window.clearTimeout(guard);
      resolve(result);
    };
    const onEnded = () => finish({ ok: true });
    const onError = () => finish({ ok: false, reason: 'error' });
    const onPause = () => finish({ ok: false, reason: 'error' });
    const guard = window.setTimeout(() => finish({ ok: false, reason: 'error' }), 25000);
    try {
      el.pause();
      el.src = url;
      try {
        el.currentTime = 0;
      } catch {
        // Some media elements disallow setting currentTime before metadata loads.
      }
    } catch {
      finish({ ok: false, reason: 'error' });
      return;
    }
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    el.addEventListener('pause', onPause);
    try {
      const started = el.play();
      if (started && typeof started.then === 'function') {
        started
          .then(() => {
            audioUnlocked = true;
            updateSnapshot({ audioUnlocked: true });
          })
          .catch((error) => {
            const name =
              error && typeof error === 'object' && 'name' in error
                ? String((error as { name?: unknown }).name)
                : '';
            finish({ ok: false, reason: name === 'NotAllowedError' ? 'blocked' : 'error' });
          });
      }
    } catch {
      finish({ ok: false, reason: 'error' });
    }
  });
}

/**
 * Plays cues one after another (bundled clips preferred, browser Japanese voice as
 * fallback) and resolves when the sequence ends, fails, or is stopped by
 * `stopPronunciation()` / any other `pronounce()` call.
 *
 * Call this directly from a click/key handler: the first clip starts synchronously
 * so playback stays inside the user gesture.
 */
export async function playCueSequence(cues: SpeechCue[], options: SequenceOptions = {}): Promise<void> {
  if (cues.length === 0) return;
  stopCurrent();
  const mySeq = sequenceToken;
  const rate = options.rate ?? 0.88;
  const gap = options.gapMs ?? 380;
  for (let index = 0; index < cues.length; index += 1) {
    if (mySeq !== sequenceToken) return;
    const cue = cues[index];
    options.onCue?.(index);
    if (cue.audioId && hasBundledAudio(cue.audioId)) {
      const url = bundledAudioUrl(cue.audioId);
      const el = getAudioElement();
      if (!url || !el) {
        options.onFailure?.('error', index);
        return;
      }
      unlockAttempt += 1;
      const result = await playClipAndWait(el, url);
      if (mySeq !== sequenceToken) return;
      if (!result.ok) {
        options.onFailure?.(result.reason ?? 'error', index);
        return;
      }
    } else {
      refreshVoices();
      const token = ++playToken;
      const spoken = speakWithSpeech(cue.text, rate, token);
      if (!spoken.ok) {
        options.onFailure?.(spoken.reason ?? 'error', index);
        return;
      }
      await waitMs(Math.min(14000, 1300 + (cue.text?.length ?? 0) * 150));
      if (mySeq !== sequenceToken) return;
    }
    if (index < cues.length - 1) {
      await waitMs(gap);
      if (mySeq !== sequenceToken) return;
    }
  }
  if (mySeq === sequenceToken) options.onDone?.();
}
