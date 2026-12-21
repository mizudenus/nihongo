import type { Passage } from '../data/types';
import { HEARTS_PER_SESSION } from './mastery';
import type { SpeechCue } from './pronunciation';
import type { ChoiceOption, Question, QuestionDetail } from './questions';
import type { SessionConfig, SessionMode } from './session';

export interface PersistedQueueEntry {
  key: string;
  question: Question;
  isRetry: boolean;
}

export interface PersistedFeedback {
  correct: boolean;
  isRetry: boolean;
  answer: string;
  xpGained: number;
  explanation: string;
  detail?: QuestionDetail;
  speak?: SpeechCue;
}

export type PersistedPhase = 'answer' | 'feedback' | 'breathe';

export interface PersistedSession {
  config: SessionConfig;
  startedAt: number;
  queue: PersistedQueueEntry[];
  phase: PersistedPhase;
  hearts: number;
  selected: number | null;
  typed: string;
  picked: number[];
  feedback: PersistedFeedback | null;
  showAudioText: boolean;
  answeredCount: number;
  firstCorrect: number;
  wrongFirst: number;
  earnedXp: number;
  srsDone: string[];
  retried: string[];
  firstCompletion: boolean;
  updatedAt: number;
}

export function createInitialSessionSnapshot(
  config: SessionConfig,
  firstCompletion: boolean,
  now: number = Date.now(),
): PersistedSession {
  return {
    config,
    startedAt: now,
    queue: config.questions.map((question, index) => ({
      key: `${question.qid}-${index}`,
      question,
      isRetry: false,
    })),
    phase: 'answer',
    hearts: HEARTS_PER_SESSION,
    selected: null,
    typed: '',
    picked: [],
    feedback: null,
    showAudioText: false,
    answeredCount: 0,
    firstCorrect: 0,
    wrongFirst: 0,
    earnedXp: 0,
    srsDone: [],
    retried: [],
    firstCompletion,
    updatedAt: now,
  };
}

type Rec = Record<string, unknown>;

function isRec(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function sanitizeCue(raw: unknown): SpeechCue | undefined {
  if (!isRec(raw) || typeof raw.text !== 'string' || !raw.text.trim()) return undefined;
  const cue: SpeechCue = { text: raw.text };
  if (typeof raw.audioId === 'string' && raw.audioId) cue.audioId = raw.audioId;
  return cue;
}

function sanitizeDetail(raw: unknown): QuestionDetail | undefined {
  if (!isRec(raw) || typeof raw.heading !== 'string') return undefined;
  const detail: QuestionDetail = { heading: raw.heading };
  const sub = optionalString(raw.sub);
  const body = optionalString(raw.body);
  const note = optionalString(raw.note);
  const speech = sanitizeCue(raw.speech);
  if (sub !== undefined) detail.sub = sub;
  if (body !== undefined) detail.body = body;
  if (note !== undefined) detail.note = note;
  if (speech) detail.speech = speech;
  return detail;
}

const ITEM_TYPES = new Set(['hiragana', 'katakana', 'vocab', 'grammar', 'reading', 'kanji']);
const DISPLAY_SIZES = new Set(['kana', 'word', 'sentence', 'romaji', 'none']);

function sanitizeQuestion(raw: unknown): Question | null {
  if (!isRec(raw)) return null;
  if (typeof raw.qid !== 'string' || typeof raw.itemId !== 'string') return null;
  if (typeof raw.eyebrow !== 'string' || typeof raw.explanation !== 'string') return null;
  if (typeof raw.itemType !== 'string' || !ITEM_TYPES.has(raw.itemType)) return null;
  const kind = raw.kind;
  if (kind !== 'choice' && kind !== 'type' && kind !== 'build' && kind !== 'speak') return null;

  const base: Rec = {
    qid: raw.qid,
    itemId: raw.itemId,
    itemType: raw.itemType,
    kind,
    eyebrow: raw.eyebrow,
    explanation: raw.explanation,
  };
  if (typeof raw.isReview === 'boolean') base.isReview = raw.isReview;
  const promptSpeech = sanitizeCue(raw.promptSpeech);
  if (promptSpeech) base.promptSpeech = promptSpeech;
  const answerSpeech = sanitizeCue(raw.answerSpeech);
  if (answerSpeech) base.answerSpeech = answerSpeech;
  const detail = sanitizeDetail(raw.detail);
  if (detail) base.detail = detail;

  if (kind === 'choice') {
    if (typeof raw.instruction !== 'string') return null;
    if (!Array.isArray(raw.options) || raw.options.length < 1 || raw.options.length > 12) return null;
    const options: ChoiceOption[] = [];
    for (const option of raw.options) {
      if (!isRec(option) || typeof option.label !== 'string') return null;
      const clean: ChoiceOption = { label: option.label };
      const sub = optionalString(option.sub);
      if (sub !== undefined) clean.sub = sub;
      const speech = sanitizeCue(option.speech);
      if (speech) clean.speech = speech;
      options.push(clean);
    }
    const correctIndex = finiteInt(raw.correctIndex, -1);
    if (correctIndex < 0 || correctIndex >= options.length) return null;
    const question: Rec = { ...base, instruction: raw.instruction, options, correctIndex };
    const display = optionalString(raw.display);
    if (display !== undefined) question.display = display;
    const displaySub = optionalString(raw.displaySub);
    if (displaySub !== undefined) question.displaySub = displaySub;
    if (typeof raw.displaySize === 'string' && DISPLAY_SIZES.has(raw.displaySize)) {
      question.displaySize = raw.displaySize;
    }
    const hint = optionalString(raw.hint);
    if (hint !== undefined) question.hint = hint;
    if (isRec(raw.audio) && typeof raw.audio.text === 'string' && typeof raw.audio.fallback === 'string') {
      const audio: Rec = { text: raw.audio.text, fallback: raw.audio.fallback };
      const fallbackSub = optionalString(raw.audio.fallbackSub);
      const notice = optionalString(raw.audio.notice);
      const audioId = optionalString(raw.audio.audioId);
      const transcript = optionalString(raw.audio.transcript);
      const translation = optionalString(raw.audio.translation);
      if (fallbackSub !== undefined) audio.fallbackSub = fallbackSub;
      if (notice !== undefined) audio.notice = notice;
      if (audioId !== undefined && audioId) audio.audioId = audioId;
      if (transcript !== undefined) audio.transcript = transcript;
      if (translation !== undefined) audio.translation = translation;
      if (raw.audio.revealAfter === true) audio.revealAfter = true;
      question.audio = audio;
    }
    if (isRec(raw.passage)) question.passage = raw.passage as unknown as Passage;
    return question as unknown as Question;
  }

  if (kind === 'type') {
    if (
      typeof raw.instruction !== 'string' ||
      typeof raw.display !== 'string' ||
      typeof raw.placeholder !== 'string' ||
      typeof raw.answer !== 'string' ||
      typeof raw.displayAnswer !== 'string' ||
      !Array.isArray(raw.accepted) ||
      raw.accepted.length < 1 ||
      raw.accepted.length > 20 ||
      !raw.accepted.every((entry) => typeof entry === 'string')
    ) {
      return null;
    }
    const question: Rec = {
      ...base,
      instruction: raw.instruction,
      display: raw.display,
      placeholder: raw.placeholder,
      answer: raw.answer,
      accepted: [...raw.accepted],
      displayAnswer: raw.displayAnswer,
    };
    const displaySub = optionalString(raw.displaySub);
    if (displaySub !== undefined) question.displaySub = displaySub;
    const hint = optionalString(raw.hint);
    if (hint !== undefined) question.hint = hint;
    if (raw.inputMode === 'japanese' || raw.inputMode === 'romaji') question.inputMode = raw.inputMode;
    return question as unknown as Question;
  }

  if (kind === 'speak') {
    if (
      typeof raw.instruction !== 'string' ||
      typeof raw.display !== 'string' ||
      typeof raw.romaji !== 'string' ||
      typeof raw.meaning !== 'string'
    ) {
      return null;
    }
    const modelSpeech = sanitizeCue(raw.modelSpeech);
    if (!modelSpeech) return null;
    const question: Rec = {
      ...base,
      instruction: raw.instruction,
      display: raw.display,
      romaji: raw.romaji,
      meaning: raw.meaning,
      modelSpeech,
    };
    const displaySub = optionalString(raw.displaySub);
    if (displaySub !== undefined) question.displaySub = displaySub;
    const tip = optionalString(raw.tip);
    if (tip !== undefined) question.tip = tip;
    const audioId = optionalString(raw.audioId);
    if (audioId !== undefined && audioId) question.audioId = audioId;
    return question as unknown as Question;
  }

  if (
    typeof raw.instruction !== 'string' ||
    typeof raw.translation !== 'string' ||
    typeof raw.displayAnswer !== 'string' ||
    !Array.isArray(raw.correctTokens) ||
    !Array.isArray(raw.bank) ||
    raw.correctTokens.length < 1 ||
    raw.bank.length < 1 ||
    raw.bank.length > 30 ||
    !raw.correctTokens.every((entry) => typeof entry === 'string') ||
    !raw.bank.every((entry) => typeof entry === 'string')
  ) {
    return null;
  }
  const question: Rec = {
    ...base,
    instruction: raw.instruction,
    translation: raw.translation,
    correctTokens: [...raw.correctTokens],
    bank: [...raw.bank],
    displayAnswer: raw.displayAnswer,
  };
  return question as unknown as Question;
}

const SESSION_MODES = new Set<SessionMode>(['lesson', 'review', 'listening', 'grammar']);

function sanitizeConfig(raw: unknown): SessionConfig | null {
  if (!isRec(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.mode !== 'string' || !SESSION_MODES.has(raw.mode as SessionMode)) return null;
  if (typeof raw.title !== 'string' || typeof raw.subtitle !== 'string' || typeof raw.eyebrow !== 'string') return null;
  if (!Array.isArray(raw.questions) || raw.questions.length < 1 || raw.questions.length > 80) return null;
  const questions: Question[] = [];
  for (const entry of raw.questions) {
    const question = sanitizeQuestion(entry);
    if (!question) return null;
    questions.push(question);
  }
  const config: SessionConfig = {
    id: raw.id,
    mode: raw.mode as SessionMode,
    title: raw.title,
    subtitle: raw.subtitle,
    eyebrow: raw.eyebrow,
    questions,
  };
  if (typeof raw.lessonId === 'string' && raw.lessonId) config.lessonId = raw.lessonId;
  if (raw.returnTo === 'learn' || raw.returnTo === 'jlpt') config.returnTo = raw.returnTo;
  return config;
}

function sanitizeFeedback(raw: unknown): PersistedFeedback | null {
  if (!isRec(raw)) return null;
  if (typeof raw.correct !== 'boolean' || typeof raw.isRetry !== 'boolean') return null;
  if (typeof raw.answer !== 'string' || typeof raw.explanation !== 'string') return null;
  const feedback: PersistedFeedback = {
    correct: raw.correct,
    isRetry: raw.isRetry,
    answer: raw.answer,
    xpGained: Math.max(0, finiteInt(raw.xpGained, 0)),
    explanation: raw.explanation,
  };
  const detail = sanitizeDetail(raw.detail);
  if (detail) feedback.detail = detail;
  const speak = sanitizeCue(raw.speak);
  if (speak) feedback.speak = speak;
  return feedback;
}

/**
 * Validates and normalises a persisted in-progress session. Returns null when the
 * snapshot is missing, corrupt, or incompatible, so callers can discard it safely.
 */
export function sanitizePersistedSession(raw: unknown, now: number = Date.now()): PersistedSession | null {
  if (!isRec(raw)) return null;
  const config = sanitizeConfig(raw.config);
  if (!config) return null;
  const maxQueue = config.questions.length * 2 + 10;
  if (!Array.isArray(raw.queue) || raw.queue.length < 1 || raw.queue.length > maxQueue) return null;
  const queue: PersistedQueueEntry[] = [];
  for (const entry of raw.queue) {
    if (!isRec(entry) || typeof entry.key !== 'string' || typeof entry.isRetry !== 'boolean') return null;
    const question = sanitizeQuestion(entry.question);
    if (!question) return null;
    queue.push({ key: entry.key, question, isRetry: entry.isRetry });
  }
  const phase = raw.phase;
  if (phase !== 'answer' && phase !== 'feedback' && phase !== 'breathe') return null;

  const current = queue[0].question;
  let feedback: PersistedFeedback | null = null;
  if (phase === 'feedback') {
    feedback = sanitizeFeedback(raw.feedback);
    if (!feedback) return null;
  }

  let selected: number | null = null;
  if (typeof raw.selected === 'number' && Number.isInteger(raw.selected) && raw.selected >= 0) {
    if (current.kind === 'choice' && raw.selected < current.options.length) selected = raw.selected;
  }

  const bankLength = current.kind === 'build' ? current.bank.length : 0;
  const picked: number[] = [];
  if (Array.isArray(raw.picked)) {
    for (const value of raw.picked) {
      if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < bankLength && !picked.includes(value)) {
        picked.push(value);
      }
    }
  }

  const stringList = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    const out: string[] = [];
    for (const entry of value) {
      if (typeof entry === 'string' && entry && out.length < 500) out.push(entry);
    }
    return out;
  };

  return {
    config,
    startedAt: typeof raw.startedAt === 'number' && Number.isFinite(raw.startedAt) ? raw.startedAt : now,
    queue,
    phase,
    hearts: clamp(finiteInt(raw.hearts, HEARTS_PER_SESSION), 0, HEARTS_PER_SESSION),
    selected,
    typed: typeof raw.typed === 'string' ? raw.typed.slice(0, 200) : '',
    picked,
    feedback,
    showAudioText: raw.showAudioText === true,
    answeredCount: Math.max(0, finiteInt(raw.answeredCount, 0)),
    firstCorrect: Math.max(0, finiteInt(raw.firstCorrect, 0)),
    wrongFirst: Math.max(0, finiteInt(raw.wrongFirst, 0)),
    earnedXp: Math.max(0, finiteInt(raw.earnedXp, 0)),
    srsDone: stringList(raw.srsDone),
    retried: stringList(raw.retried),
    firstCompletion: raw.firstCompletion === true,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
  };
}
