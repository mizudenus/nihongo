import { mulberry32, shuffle, type Rng } from '../game/random';
import { normalizeForCompare } from './parse';
import type { SubtitleCue, SubtitleDeck } from './types';

/**
 * Locally generated study drills for imported subtitle decks.
 * Everything here is deterministic given (deck content, seed) so a saved resume
 * (`{seed, drillIndex, records}`) regenerates the exact same session after a reload.
 */

export type SubtitleDrillKind = 'listen' | 'meaning' | 'cloze' | 'shadow';

interface DrillBase {
  id: string;
  kind: SubtitleDrillKind;
  cueIndex: number;
  eyebrow: string;
  instruction: string;
  explanation: string;
}

export interface ChoiceDrill<K extends 'listen' | 'meaning' = 'listen' | 'meaning'> extends DrillBase {
  kind: K;
  /** Meaning: the Japanese line shown up front. Listening: absent (audio only until answered). */
  promptJp?: string;
  audioText?: string;
  optionLang: 'en' | 'jp';
  options: string[];
  answer: string;
  answerIndex: number;
  transcriptJp: string;
  transcriptEn?: string;
}

export type ListenDrill = ChoiceDrill<'listen'>;
export type MeaningDrill = ChoiceDrill<'meaning'>;

export interface ClozeDrill extends DrillBase {
  kind: 'cloze';
  /** The full line with the target phrase replaced by the blank marker. */
  sentence: string;
  answer: string;
  hint?: string;
  fullJp: string;
  transcriptEn?: string;
}

export interface ShadowDrill extends DrillBase {
  kind: 'shadow';
  jp: string;
  en?: string;
  audioText: string;
  tip: string;
}

export type SubtitleDrill = ListenDrill | MeaningDrill | ClozeDrill | ShadowDrill;

export interface DeckSession {
  seed: number;
  drills: SubtitleDrill[];
}

export interface DeckAnswerRecord {
  drillId: string;
  correct: boolean;
  response: string;
}

export const BLANK_MARKER = '＿＿';
/** Longest a cloze answer may be (characters, excluding spaces). */
export const CLOZE_MAX_ANSWER_CHARS = 10;
/** Upper bound on drills in one session. */
export const SUBTITLE_MAX_DRILLS = 10;

const KANJI_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヵヶ]/;
const KANA_RE = /[\u3040-\u30ff\u31f0-\u31ff]/;
const PUNCT_SPLIT_RE = /[、。，．,.！!？?…‥「」『』（）()\s]+/;
const KANJI_WORD_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff々〆ヵヶ]{2,}/g;
const PARTICLE_SPLIT_RE = /[はがをにでともへやのねよか、。]/;

/* ------------------------------------------------------------------ */
/* Grading                                                             */
/* ------------------------------------------------------------------ */

/** Normalizes typed cloze input: width, case, whitespace and punctuation are ignored. */
export function normalizeClozeInput(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s、。，,．.！!？?「」『』“”"'‘’…‥・：:；;（）()【】\[\]〜~\-—–]/g, '');
}

export function gradeDrill(drill: SubtitleDrill, response: string): boolean {
  if (typeof response !== 'string') return false;
  if (drill.kind === 'shadow') return response === 'shadowed';
  if (drill.kind === 'cloze') {
    const given = normalizeClozeInput(response);
    return given.length > 0 && given === normalizeClozeInput(drill.answer);
  }
  return normalizeForCompare(response) === normalizeForCompare(drill.options[drill.answerIndex]);
}

/* ------------------------------------------------------------------ */
/* Option pools                                                        */
/* ------------------------------------------------------------------ */

function pickOptions(
  answer: string,
  pool: readonly string[],
  rng: Rng,
  count = 3,
): { options: string[]; answerIndex: number } | null {
  const answerKey = normalizeForCompare(answer);
  const seen = new Set<string>([answerKey]);
  const distractors: string[] = [];
  for (const candidate of shuffle(pool, rng)) {
    const text = candidate.trim();
    if (!text) continue;
    const key = normalizeForCompare(text);
    if (key.length === 0 || seen.has(key)) continue;
    seen.add(key);
    distractors.push(text);
    if (distractors.length === count) break;
  }
  if (distractors.length < 2) return null;
  const options = shuffle([answer, ...distractors], rng);
  return { options, answerIndex: options.indexOf(answer) };
}

/* ------------------------------------------------------------------ */
/* Cloze candidate extraction                                          */
/* ------------------------------------------------------------------ */

function occurrenceCount(haystack: string, needle: string): number {
  let count = 0;
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) break;
    count += 1;
    from = at + needle.length;
  }
  return count;
}

function pushCandidate(list: string[], raw: string, sentence: string) {
  const candidate = raw.replace(/\s+/g, '');
  if (candidate.length < 2 || candidate.length > CLOZE_MAX_ANSWER_CHARS) return;
  if (!KANA_RE.test(candidate) && !KANJI_RE.test(candidate)) return;
  if (BLANK_MARKER.includes(candidate) || candidate.includes(BLANK_MARKER)) return;
  if (occurrenceCount(sentence, candidate) !== 1) return;
  if (!list.includes(candidate)) list.push(candidate);
}

/**
 * Lists every phrase in `sentence` that could be blanked without ambiguity:
 * 2–10 characters, appears exactly once, and leaves some context around the blank.
 */
export function clozeCandidates(sentence: string): string[] {
  const found: string[] = [];
  const clauses = sentence.split(PUNCT_SPLIT_RE).map((clause) => clause.trim()).filter(Boolean);
  for (const clause of clauses) {
    if (clause.length <= CLOZE_MAX_ANSWER_CHARS) pushCandidate(found, clause, sentence);
    if (KANJI_RE.test(clause)) {
      // Split at particles to isolate phrases ("図書館", "借りました") and kanji compounds ("天気").
      for (const piece of clause.split(PARTICLE_SPLIT_RE)) {
        pushCandidate(found, piece, sentence);
        for (const run of piece.match(KANJI_WORD_RE) ?? []) pushCandidate(found, run, sentence);
      }
    } else if (clause.length > CLOZE_MAX_ANSWER_CHARS) {
      for (const piece of clause.split(PARTICLE_SPLIT_RE)) pushCandidate(found, piece, sentence);
    }
  }
  return found;
}

function clozeScore(answer: string, sentence: string, hasHint: boolean): number {
  let score = 0;
  if (KANJI_RE.test(answer)) score += 4;
  // Mid-length answers are the most satisfying to recall.
  score += 3 - Math.abs(answer.length - 4);
  // Keep some visible context when there is no translation to lean on.
  const remaining = sentence.replace(answer, '').length;
  if (!hasHint) score += remaining >= 3 ? 3 : -4;
  else score += remaining >= 1 ? 1 : 0;
  return score;
}

function makeCloze(
  cue: SubtitleCue,
  cueIndex: number,
  rng: Rng,
  instruction: string,
): ClozeDrill | null {
  const sentence = cue.jp.trim();
  if (!sentence || sentence.length < 3) return null;
  const hasHint = Boolean(cue.en && cue.en.trim());
  const candidates = clozeCandidates(sentence).filter((candidate) => {
    // Always keep at least one non-punctuation character around the blank so the line
    // never collapses to a bare "＿＿。" prompt.
    const remaining = sentence.replace(candidate, '').replace(/[\s。、！？!?…‥]/g, '');
    return hasHint ? remaining.length >= 1 : remaining.length >= 2;
  });
  if (candidates.length === 0) return null;
  const ranked = shuffle(candidates, rng).sort(
    (a, b) => clozeScore(b, sentence, hasHint) - clozeScore(a, sentence, hasHint),
  );
  const answer = ranked[0];
  return {
    id: `cloze:${cueIndex}`,
    kind: 'cloze',
    cueIndex,
    eyebrow: 'CLOZE',
    instruction,
    explanation: hasHint
      ? `「${sentence}」 — “${cue.en}”`
      : `「${sentence}」`,
    sentence: sentence.replace(answer, BLANK_MARKER),
    answer,
    ...(hasHint ? { hint: cue.en } : {}),
    fullJp: sentence,
    ...(hasHint ? { transcriptEn: cue.en } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Session generation                                                  */
/* ------------------------------------------------------------------ */

const SHADOW_TIPS = [
  'Listen once, then speak along with the audio, matching the rhythm.',
  'Shadow the line twice — first slowly, then at full speed.',
  'Repeat right after the speaker, keeping your voice quiet and even.',
  'Watch the pitch rise and fall at the end of the sentence.',
];

function makeChoice(
  kind: 'listen' | 'meaning',
  cue: SubtitleCue,
  cueIndex: number,
  cues: readonly SubtitleCue[],
  hasEnglish: boolean,
  rng: Rng,
): ChoiceDrill | null {
  const cueEn = cue.en?.trim() || undefined;
  const useEnglish = hasEnglish && cueEn !== undefined;

  if (kind === 'meaning') {
    if (!useEnglish) return null;
    const pool = cues.filter((other) => other.index !== cueIndex && other.en).map((other) => other.en as string);
    const picked = pickOptions(cueEn, pool, rng);
    if (!picked) return null;
    return {
      id: `meaning:${cueIndex}`,
      kind: 'meaning',
      cueIndex,
      eyebrow: 'MEANING',
      instruction: 'Read the line and choose its meaning.',
      explanation: `「${cue.jp}」 means “${cueEn}”.`,
      promptJp: cue.jp,
      optionLang: 'en',
      options: picked.options,
      answer: cueEn,
      answerIndex: picked.answerIndex,
      transcriptJp: cue.jp,
      transcriptEn: cueEn,
    };
  }

  // Listening: choose the translation (bilingual decks) or the line itself (Japanese-only decks).
  const promptPoolEn = cues.filter((other) => other.index !== cueIndex && other.en).map((other) => other.en as string);
  const promptPoolJp = cues.filter((other) => other.index !== cueIndex && other.jp).map((other) => other.jp);
  const pool = useEnglish ? promptPoolEn : promptPoolJp;
  const answer = useEnglish ? (cueEn as string) : cue.jp;
  const picked = pickOptions(answer, pool, rng);
  if (!picked) return null;
  return {
    id: `listen:${cueIndex}`,
    kind: 'listen',
    cueIndex,
    eyebrow: 'LISTENING',
    instruction: 'Listen, then choose what you heard.',
    explanation: useEnglish ? `You heard 「${cue.jp}」 — “${cueEn}”.` : `The line was 「${cue.jp}」.`,
    audioText: cue.jp,
    optionLang: useEnglish ? 'en' : 'jp',
    options: picked.options,
    answer,
    answerIndex: picked.answerIndex,
    transcriptJp: cue.jp,
    ...(cueEn ? { transcriptEn: cueEn } : {}),
  };
}

function makeShadow(cue: SubtitleCue, cueIndex: number, rng: Rng): ShadowDrill {
  const tip = SHADOW_TIPS[Math.floor(rng() * SHADOW_TIPS.length)];
  const cueEn = cue.en?.trim() || undefined;
  return {
    id: `shadow:${cueIndex}`,
    kind: 'shadow',
    cueIndex,
    eyebrow: 'SHADOWING',
    instruction: 'Listen to the model line, repeat it aloud, then mark it done.',
    explanation: cueEn ? `Model line: 「${cue.jp}」 — “${cueEn}”` : `Model line: 「${cue.jp}」`,
    jp: cue.jp,
    ...(cueEn ? { en: cueEn } : {}),
    audioText: cue.jp,
    tip,
  };
}

/**
 * Builds a deterministic study session for a deck: a mix of listening, meaning,
 * cloze and shadowing drills with shuffled cues and no duplicate options.
 */
export function generateDeckSession(deck: SubtitleDeck, seed: number): DeckSession {
  const rng = mulberry32(seed);
  const cues = deck.cues;
  if (cues.length === 0) return { seed, drills: [] };
  const hasEnglish = deck.hasEnglish && cues.some((cue) => Boolean(cue.en));
  const kinds: SubtitleDrillKind[] = hasEnglish ? ['listen', 'meaning', 'cloze', 'shadow'] : ['listen', 'cloze', 'shadow'];
  const target = Math.min(SUBTITLE_MAX_DRILLS, Math.max(4, cues.length));
  if (hasEnglish) {
    // Meaning drills only exist when cues carry English; if few cues have it, lean on listen/cloze/shadow.
    const withEnglish = cues.filter((cue) => Boolean(cue.en)).length;
    if (withEnglish < 2) kinds.splice(kinds.indexOf('meaning'), 1);
  }

  const order = shuffle(
    cues.map((_, index) => index),
    rng,
  );
  const drills: SubtitleDrill[] = [];
  const used = new Set<string>();
  let kindCursor = 0;
  let orderCursor = 0;
  let kindTries = 0;
  const maxAttempts = Math.max(24, cues.length * kinds.length * 2);

  for (let attempt = 0; attempt < maxAttempts && drills.length < target; attempt += 1) {
    const cueIndex = order[orderCursor % order.length];
    orderCursor += 1;
    const kind = kinds[kindCursor % kinds.length];
    const cue = cues[cueIndex];
    let drill: SubtitleDrill | null = null;
    if (kind === 'listen' || kind === 'meaning') {
      drill = makeChoice(kind, cue, cueIndex, cues, hasEnglish, rng);
    } else if (kind === 'cloze') {
      drill = makeCloze(cue, cueIndex, rng, 'Type the missing phrase, then check your answer.');
    } else {
      drill = makeShadow(cue, cueIndex, rng);
    }
    if (drill && !used.has(drill.id)) {
      used.add(drill.id);
      drills.push(drill);
      // Advance the kind only when it produced a drill, so the session keeps its mix
      // of listening, meaning, cloze and shadowing.
      kindCursor += 1;
      kindTries = 0;
      continue;
    }
    // This cue can't serve this kind: try the next cue, and move on to the next kind
    // after every cue has had a turn so a single hard cue can't stall the session.
    kindTries += 1;
    if (kindTries >= cues.length) {
      kindCursor += 1;
      kindTries = 0;
    }
  }
  return { seed, drills };
}

/** Human label for a drill kind, used in summaries and badges. */
export function drillKindLabel(kind: SubtitleDrillKind): string {
  switch (kind) {
    case 'listen':
      return 'Listening';
    case 'meaning':
      return 'Meaning';
    case 'cloze':
      return 'Cloze';
    case 'shadow':
      return 'Shadowing';
  }
}
