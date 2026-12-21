import { getGrammar, getItem, kanaByScript, VOCAB } from '../data';
import { JLPT_ITEM_BY_ID, JLPT_LEVEL_CONTENT } from '../data/jlpt';
import type {
  JlptGrammarItem,
  JlptItem,
  JlptKanjiItem,
  JlptListeningItem,
  JlptListeningLesson,
  JlptPassage,
  JlptSpeakingItem,
  JlptSpeakingLesson,
  JlptVocabItem,
  JlptWritingDrill,
  JlptWritingLesson,
  PassageFocus,
} from '../data/jlpt/types';
import type { Drill, GrammarItem, KanaItem, Passage, QuestionItemType, VocabItem } from '../data/types';
import { isJapaneseText } from './format';
import type { SpeechCue } from './pronunciation';
import { pickDistractors, shuffle, type Rng } from './random';

export interface QuestionContext {
  rng: Rng;
  prefix: string;
  counter: number;
}

export function createQuestionContext(rng: Rng, prefix: string): QuestionContext {
  return { rng, prefix, counter: 0 };
}

export function nextQid(ctx: QuestionContext): string {
  ctx.counter += 1;
  return `${ctx.prefix}-q${ctx.counter}`;
}

export interface ChoiceOption {
  label: string;
  sub?: string;
  /** Optional pronunciation for Japanese answer options. */
  speech?: SpeechCue;
}

export interface QuestionDetail {
  heading: string;
  sub?: string;
  body?: string;
  note?: string;
  /** Optional pronunciation for the detail card heading (shown after answering). */
  speech?: SpeechCue;
}

export type TypedInputMode = 'romaji' | 'japanese';

interface BaseQuestion {
  qid: string;
  itemId: string;
  itemType: QuestionItemType;
  kind: 'choice' | 'type' | 'build' | 'speak';
  eyebrow: string;
  explanation: string;
  detail?: QuestionDetail;
  isReview?: boolean;
  /** Japanese prompt that is safe to speak aloud while the learner is answering. */
  promptSpeech?: SpeechCue;
  /** Japanese answer that is spoken once the learner has answered (never before). */
  answerSpeech?: SpeechCue;
}

export interface ChoiceQuestion extends BaseQuestion {
  kind: 'choice';
  instruction: string;
  display?: string;
  displaySub?: string;
  displaySize?: 'kana' | 'word' | 'sentence' | 'romaji' | 'none';
  hint?: string;
  audio?: {
    text: string;
    fallback: string;
    fallbackSub?: string;
    notice?: string;
    /** Bundled clip id (JLPT listening items); played before speech synthesis. */
    audioId?: string;
    /** Listening comprehension transcript, revealed once the learner has answered. */
    transcript?: string;
    translation?: string;
    /** When true the transcript stays hidden until the feedback phase (audio-first). */
    revealAfter?: boolean;
  };
  options: ChoiceOption[];
  correctIndex: number;
  passage?: Passage;
}

export interface TypeQuestion extends BaseQuestion {
  kind: 'type';
  instruction: string;
  display: string;
  displaySub?: string;
  placeholder: string;
  answer: string;
  accepted: string[];
  displayAnswer: string;
  hint?: string;
  /** 'romaji' (Foundations kana) or 'japanese' (JLPT writing: fair Japanese normalization). */
  inputMode?: TypedInputMode;
}

export interface BuildQuestion extends BaseQuestion {
  kind: 'build';
  instruction: string;
  translation: string;
  correctTokens: string[];
  bank: string[];
  displayAnswer: string;
}

/** Speaking / shadowing item: model audio, local recording, self-rating. */
export interface SpeakQuestion extends BaseQuestion {
  kind: 'speak';
  instruction: string;
  /** Model phrase in Japanese (kanji/kana as written). */
  display: string;
  displaySub?: string;
  romaji: string;
  meaning: string;
  tip: string;
  /** Bundled model clip id, when available. */
  audioId?: string;
  /** Speech cue for the model phrase (bundled clip preferred, browser voice fallback). */
  modelSpeech: SpeechCue;
}

export type Question = ChoiceQuestion | TypeQuestion | BuildQuestion | SpeakQuestion;

export function normalizeRomaji(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[’']/g, '');
}

const JAPANESE_PUNCTUATION = new Set(['。', '．', '.', '、', ',', '，', '!', '?', '！', '？', '・', '「', '」', '『', '』', '"', "'", '“', '”', '‘', '’', '…', '‥', '~', '〜']);

/**
 * Normalizes a typed Japanese answer so fair variants match:
 * - NFKC folds full-width Latin/digits/symbols to their standard forms
 * - whitespace (half- and full-width) is removed
 * - sentence punctuation and quotes are ignored
 * - katakana is folded to hiragana (the long vowel mark ー is kept, so long vowels still match)
 */
export function normalizeJapaneseAnswer(value: string): string {
  const stripped = value.normalize('NFKC').trim().toLowerCase().replace(/[\s\u3000]+/g, '');
  let folded = '';
  for (const ch of stripped) {
    if (ch === 'ー') {
      folded += ch;
      continue;
    }
    if (JAPANESE_PUNCTUATION.has(ch)) continue;
    const code = ch.charCodeAt(0);
    if (code >= 0x30a1 && code <= 0x30f6) {
      folded += String.fromCharCode(code - 0x60);
    } else {
      folded += ch;
    }
  }
  return folded;
}

export function normalizeTyped(value: string, mode: TypedInputMode = 'romaji'): string {
  return mode === 'japanese' ? normalizeJapaneseAnswer(value) : normalizeRomaji(value);
}

/** Grades a typed answer against every accepted variant using the mode's normalization. */
export function gradeTypedAnswer(input: string, accepted: readonly string[], mode: TypedInputMode = 'romaji'): boolean {
  const value = normalizeTyped(input, mode);
  if (!value) return false;
  return accepted.some((answer) => normalizeTyped(answer, mode) === value);
}

function finalizeOptions(options: ChoiceOption[], correctLabel: string, rng: Rng): { options: ChoiceOption[]; correctIndex: number } {
  const seen = new Set<string>();
  const unique = options.filter((option) => {
    if (seen.has(option.label)) return false;
    seen.add(option.label);
    return true;
  });
  const shuffled = shuffle(unique, rng);
  const correctIndex = shuffled.findIndex((option) => option.label === correctLabel);
  if (correctIndex < 0) throw new Error(`Correct option missing: ${correctLabel}`);
  return { options: shuffled, correctIndex };
}

function kanaDetail(item: KanaItem): QuestionDetail {
  return {
    heading: `${item.kana}  →  ${item.romaji}`,
    sub: item.type === 'hiragana' ? 'Hiragana' : 'Katakana',
    note: item.note,
    speech: { text: item.kana },
  };
}

function vocabDetail(item: VocabItem): QuestionDetail {
  const reading = `${item.word !== item.kana ? `${item.kana} · ` : ''}${item.romaji}`;
  return {
    heading: item.word,
    sub: `${reading} — ${item.meaning}`,
    body: item.example ? `${item.example.ja} — ${item.example.en}` : undefined,
    note: item.note,
    speech: { text: item.kana, audioId: item.id },
  };
}

function japaneseOption(label: string): ChoiceOption {
  return isJapaneseText(label) ? { label, speech: { text: label } } : { label };
}

function grammarDetail(item: GrammarItem): QuestionDetail {
  return {
    heading: item.pattern,
    sub: item.title,
    body: item.explanation,
    note: item.tip,
  };
}

function kanaPoolFor(item: KanaItem): KanaItem[] {
  const scriptItems = kanaByScript(item.type);
  const pool = item.group === 'yoon' ? scriptItems.filter((entry) => entry.group === 'yoon') : scriptItems.filter((entry) => entry.group !== 'yoon');
  return pool.length >= 4 ? pool : scriptItems;
}

export type KanaVariant = 'kana-mc' | 'romaji-mc' | 'kana-type';

export function makeKanaQuestion(item: KanaItem, variant: KanaVariant, ctx: QuestionContext, isReview = false): Question {
  const qid = nextQid(ctx);
  const pool = kanaPoolFor(item);
  const scriptLabel = item.type === 'hiragana' ? 'Hiragana' : 'Katakana';
  const noteSuffix = item.note ? ` ${item.note}` : '';

  if (variant === 'kana-type') {
    return {
      qid,
      itemId: item.id,
      itemType: item.type,
      kind: 'type',
      eyebrow: `${scriptLabel} · TYPE THE ROMAJI`,
      instruction: 'Type the romaji for this kana.',
      display: item.kana,
      displaySub: item.note,
      placeholder: 'Type romaji…',
      answer: item.romaji,
      accepted: [item.romaji],
      displayAnswer: `${item.kana} = ${item.romaji}`,
      explanation: `${item.kana} is read “${item.romaji}”.${noteSuffix}`,
      detail: kanaDetail(item),
      isReview,
    };
  }

  if (variant === 'romaji-mc') {
    const safePool = pool.filter((entry) => entry.romaji !== item.romaji && entry.reverse);
    const distractors = pickDistractors(item, safePool, 3, ctx.rng, (entry) => entry.kana);
    const { options, correctIndex } = finalizeOptions(
      [{ label: item.kana }, ...distractors.map((d) => ({ label: d.kana }))],
      item.kana,
      ctx.rng,
    );
    return {
      qid,
      itemId: item.id,
      itemType: item.type,
      kind: 'choice',
      eyebrow: `${scriptLabel} · REVERSE RECALL`,
      instruction: `Which kana reads “${item.romaji}”?`,
      display: item.romaji,
      displaySize: 'romaji',
      options,
      correctIndex,
      explanation: `“${item.romaji}” is written ${item.kana}.${noteSuffix}`,
      detail: kanaDetail(item),
      isReview,
    };
  }

  const candidates = pool.filter((entry) => entry.romaji !== item.romaji);
  const distractors = pickDistractors(item, candidates, 3, ctx.rng, (entry) => entry.romaji);
  const { options, correctIndex } = finalizeOptions(
    [{ label: item.romaji }, ...distractors.map((d) => ({ label: d.romaji }))],
    item.romaji,
    ctx.rng,
  );
  return {
    qid,
    itemId: item.id,
    itemType: item.type,
    kind: 'choice',
    eyebrow: `${scriptLabel} · RECOGNIZE`,
    instruction: 'What sound does this kana make?',
    display: item.kana,
    displaySize: 'kana',
    options,
    correctIndex,
    explanation: `${item.kana} is read “${item.romaji}”.${noteSuffix}`,
    detail: kanaDetail(item),
    isReview,
  };
}

export type VocabVariant = 'meaning' | 'reverse' | 'listen';

function vocabMeaningOptions(item: VocabItem, rng: Rng): { options: ChoiceOption[]; correctIndex: number } {
  const pool = VOCAB.filter((entry) => entry.category === item.category);
  const fallback = pool.length >= 4 ? pool : VOCAB;
  const distractors = pickDistractors(item, fallback, 3, rng, (entry) => entry.meaning);
  return finalizeOptions([{ label: item.meaning }, ...distractors.map((d) => ({ label: d.meaning }))], item.meaning, rng);
}

export function makeVocabQuestion(item: VocabItem, variant: VocabVariant, ctx: QuestionContext, isReview = false): Question {
  const qid = nextQid(ctx);
  const hasKanji = item.word !== item.kana;
  const wordSpeech: SpeechCue = { text: item.kana, audioId: item.id };
  if (variant === 'reverse') {
    const pool = VOCAB.filter((entry) => entry.category === item.category && entry.id !== item.id);
    const fallback = pool.length >= 3 ? pool : VOCAB.filter((entry) => entry.id !== item.id);
    const distractors = pickDistractors(item, fallback, 3, ctx.rng, (entry) => entry.word);
    const { options, correctIndex } = finalizeOptions(
      [
        { label: item.word, sub: hasKanji ? item.kana : undefined, speech: wordSpeech },
        ...distractors.map((d) => ({
          label: d.word,
          sub: d.word !== d.kana ? d.kana : undefined,
          speech: { text: d.kana, audioId: d.id } satisfies SpeechCue,
        })),
      ],
      item.word,
      ctx.rng,
    );
    return {
      qid,
      itemId: item.id,
      itemType: 'vocab',
      kind: 'choice',
      eyebrow: 'VOCABULARY · SAY IT IN JAPANESE',
      instruction: `How do you say “${item.meaning}” in Japanese?`,
      displaySize: 'none',
      options,
      correctIndex,
      explanation: `“${item.meaning}” is ${item.word}${hasKanji ? `（${item.kana}）` : ''} — ${item.romaji}.`,
      detail: vocabDetail(item),
      answerSpeech: wordSpeech,
      isReview,
    };
  }

  if (variant === 'listen') {
    const { options, correctIndex } = vocabMeaningOptions(item, ctx.rng);
    return {
      qid,
      itemId: item.id,
      itemType: 'vocab',
      kind: 'choice',
      eyebrow: 'VOCABULARY · LISTENING',
      instruction: 'Listen and choose the meaning.',
      displaySize: 'none',
      audio: {
        text: item.kana,
        fallback: item.kana,
        fallbackSub: `${hasKanji ? `${item.word} · ` : ''}${item.romaji}`,
        notice: 'Audio isn’t available on this device, so the word is shown as text.',
      },
      options,
      correctIndex,
      explanation: `You heard ${item.kana} (${item.romaji})${hasKanji ? `, written ${item.word}` : ''} — “${item.meaning}”.`,
      detail: vocabDetail(item),
      answerSpeech: wordSpeech,
      isReview,
    };
  }

  const { options, correctIndex } = vocabMeaningOptions(item, ctx.rng);
  return {
    qid,
    itemId: item.id,
    itemType: 'vocab',
    kind: 'choice',
    eyebrow: 'VOCABULARY · MEANING',
    instruction: 'What does this mean?',
    display: item.word,
    displaySub: hasKanji ? item.kana : undefined,
    displaySize: 'word',
    options,
    correctIndex,
    explanation: `${item.word}${hasKanji ? ` (${item.kana})` : ''} means “${item.meaning}” (${item.romaji}).`,
    detail: vocabDetail(item),
    promptSpeech: wordSpeech,
    answerSpeech: wordSpeech,
    isReview,
  };
}

export function makeGrammarQuestion(
  item: GrammarItem,
  drill: Drill,
  _drillIndex: number,
  ctx: QuestionContext,
  isReview = false,
  eyebrowOverride?: string,
): Question {
  const qid = nextQid(ctx);
  const detail = grammarDetail(item);
  const common = {
    qid,
    itemId: item.id,
    itemType: 'grammar' as const,
    eyebrow:
      eyebrowOverride ??
      (drill.kind === 'build' ? 'GRAMMAR · BUILD THE SENTENCE' : drill.kind === 'fill' ? 'GRAMMAR · FILL IN THE BLANK' : 'GRAMMAR · CHOOSE THE SENTENCE'),
    detail,
    isReview,
  };

  if (drill.kind === 'build') {
    const bank = shuffle([...drill.tokens, ...drill.extras], ctx.rng);
    const displayAnswer = `${drill.tokens.join('')}。`;
    return {
      ...common,
      kind: 'build',
      instruction: 'Build the sentence.',
      translation: drill.translation,
      correctTokens: [...drill.tokens],
      bank,
      displayAnswer,
      explanation: drill.explanation ?? item.explanation,
      answerSpeech: { text: displayAnswer },
    };
  }

  const { options, correctIndex } = finalizeOptions(
    drill.options.map(japaneseOption),
    drill.answer,
    ctx.rng,
  );

  if (drill.kind === 'fill') {
    const fullSentence = drill.prompt.replace(/[＿_]+/g, drill.answer);
    return {
      ...common,
      kind: 'choice',
      instruction: 'Complete the sentence.',
      display: drill.prompt,
      displaySize: 'sentence',
      hint: drill.translation,
      options,
      correctIndex,
      explanation: drill.explanation ?? item.explanation,
      answerSpeech: { text: fullSentence },
    };
  }

  return {
    ...common,
    kind: 'choice',
    instruction: drill.question,
    displaySize: 'none',
    options,
    correctIndex,
    explanation: drill.explanation ?? item.explanation,
    answerSpeech: isJapaneseText(drill.answer) ? { text: drill.answer } : undefined,
  };
}

export function makeReadingQuestions(passage: Passage, ctx: QuestionContext, isReview = false): ChoiceQuestion[] {
  return passage.questions.map((question) => {
    const qid = nextQid(ctx);
    const { options, correctIndex } = finalizeOptions(
      question.options.map(japaneseOption),
      question.answer,
      ctx.rng,
    );
    return {
      qid,
      itemId: passage.id,
      itemType: 'reading',
      kind: 'choice',
      eyebrow: 'READING · COMPREHENSION',
      instruction: question.prompt,
      displaySize: 'none',
      passage,
      options,
      correctIndex,
      explanation: question.explanation,
      answerSpeech: isJapaneseText(question.answer) ? { text: question.answer } : undefined,
      isReview,
    };
  });
}

export function makeVocabPoolForDistractors(itemId: string): VocabItem[] {
  const item = getItem(itemId);
  if (item.type !== 'vocab') throw new Error('Expected vocab item');
  return VOCAB.filter((entry) => entry.category === item.category);
}

export function requireGrammar(id: string): GrammarItem {
  const item = getItem(id);
  if (item.type !== 'grammar') throw new Error(`Expected grammar item: ${id}`);
  return getGrammar(id);
}

/* ------------------------------------------------------------------ */
/* JLPT levels: reading, writing, listening, speaking                  */
/* ------------------------------------------------------------------ */

function jlptVocabDetail(item: JlptVocabItem): QuestionDetail {
  const reading = `${item.word !== item.kana ? `${item.kana} · ` : ''}${item.romaji}`;
  return {
    heading: item.word,
    sub: `${reading} — ${item.meaning}`,
    body: `${item.example.ja} — ${item.example.en}`,
    note: item.note,
    speech: { text: item.kana, audioId: item.audioId },
  };
}

function jlptKanjiDetail(item: JlptKanjiItem): QuestionDetail {
  const words = item.words.map((entry) => `${entry.word}（${entry.kana}）— ${entry.meaning}`).join(' · ');
  return {
    heading: `${item.kanji}（${item.kana}）`,
    sub: `${item.romaji} — ${item.meaning}`,
    body: `On’yomi: ${item.onyomi} · Kun’yomi: ${item.kunyomi}${words ? ` · Words: ${words}` : ''}`,
    note: item.note,
    speech: { text: item.kana },
  };
}

function jlptGrammarDetail(item: JlptGrammarItem): QuestionDetail {
  return {
    heading: item.pattern,
    sub: item.title,
    body: item.explanation,
    note: item.tip,
  };
}

function jlptPassageDetail(passage: JlptPassage): QuestionDetail {
  return {
    heading: passage.title,
    sub: `${passage.level} · ${passage.kindLabel}`,
    body: passage.titleKana,
    note: `${passage.questions.length} comprehension questions`,
  };
}

/** Detail card for any JLPT item (used on feedback and review lists). */
export function detailForJlptItem(item: JlptItem): QuestionDetail {
  switch (item.type) {
    case 'vocab':
      return jlptVocabDetail(item);
    case 'kanji':
      return jlptKanjiDetail(item);
    case 'grammar':
      return jlptGrammarDetail(item);
    case 'reading':
      return jlptPassageDetail(item);
  }
}

export function makeJlptVocabQuestion(
  item: JlptVocabItem,
  variant: VocabVariant,
  ctx: QuestionContext,
  isReview = false,
): ChoiceQuestion {
  const qid = nextQid(ctx);
  const hasKanji = item.word !== item.kana;
  const wordSpeech: SpeechCue = { text: item.kana, audioId: item.audioId };
  const sameLevel = JLPT_LEVEL_CONTENT[item.level].vocab;
  const categoryPool = sameLevel.filter((entry) => entry.category === item.category && entry.id !== item.id);
  const meaningFallback = categoryPool.length >= 3 ? categoryPool : sameLevel;
  const meaningOptions = () => {
    const distractors = pickDistractors(item, meaningFallback, 3, ctx.rng, (entry) => entry.meaning);
    return finalizeOptions(
      [{ label: item.meaning }, ...distractors.map((d) => ({ label: d.meaning }))],
      item.meaning,
      ctx.rng,
    );
  };

  if (variant === 'reverse') {
    const wordFallback = categoryPool.length >= 3 ? categoryPool : sameLevel;
    const distractors = pickDistractors(item, wordFallback, 3, ctx.rng, (entry) => entry.word);
    const { options, correctIndex } = finalizeOptions(
      [
        { label: item.word, sub: hasKanji ? item.kana : undefined, speech: wordSpeech },
        ...distractors.map((d) => ({
          label: d.word,
          sub: d.word !== d.kana ? d.kana : undefined,
          speech: { text: d.kana, audioId: d.audioId } satisfies SpeechCue,
        })),
      ],
      item.word,
      ctx.rng,
    );
    return {
      qid,
      itemId: item.id,
      itemType: 'vocab',
      kind: 'choice',
      eyebrow: `${item.level} VOCABULARY · SAY IT IN JAPANESE`,
      instruction: `How do you say “${item.meaning}” in Japanese?`,
      displaySize: 'none',
      options,
      correctIndex,
      explanation: `“${item.meaning}” is ${item.word}${hasKanji ? `（${item.kana}）` : ''} — ${item.romaji}.`,
      detail: jlptVocabDetail(item),
      answerSpeech: wordSpeech,
      isReview,
    };
  }

  if (variant === 'listen') {
    const { options, correctIndex } = meaningOptions();
    return {
      qid,
      itemId: item.id,
      itemType: 'vocab',
      kind: 'choice',
      eyebrow: `${item.level} VOCABULARY · LISTENING`,
      instruction: 'Listen and choose the meaning.',
      displaySize: 'none',
      audio: {
        text: item.kana,
        audioId: item.audioId,
        fallback: item.kana,
        fallbackSub: `${hasKanji ? `${item.word} · ` : ''}${item.romaji}`,
        notice: 'Audio isn’t available on this device, so the word is shown as text.',
      },
      options,
      correctIndex,
      explanation: `You heard ${item.kana} (${item.romaji})${hasKanji ? `, written ${item.word}` : ''} — “${item.meaning}”.`,
      detail: jlptVocabDetail(item),
      answerSpeech: wordSpeech,
      isReview,
    };
  }

  const { options, correctIndex } = meaningOptions();
  return {
    qid,
    itemId: item.id,
    itemType: 'vocab',
    kind: 'choice',
    eyebrow: `${item.level} VOCABULARY · MEANING`,
    instruction: 'What does this mean?',
    display: item.word,
    displaySub: hasKanji ? item.kana : undefined,
    displaySize: 'word',
    options,
    correctIndex,
    explanation: `${item.word}${hasKanji ? ` (${item.kana})` : ''} means “${item.meaning}” (${item.romaji}).`,
    detail: jlptVocabDetail(item),
    promptSpeech: wordSpeech,
    answerSpeech: wordSpeech,
    isReview,
  };
}

export type KanjiVariant = 'meaning' | 'reading';

export function makeJlptKanjiQuestion(
  item: JlptKanjiItem,
  variant: KanjiVariant,
  ctx: QuestionContext,
  isReview = false,
): ChoiceQuestion {
  const qid = nextQid(ctx);
  const levelKanji = JLPT_LEVEL_CONTENT[item.level].kanji;
  if (variant === 'reading') {
    const distractors = pickDistractors(item, levelKanji, 3, ctx.rng, (entry) => entry.kana);
    const { options, correctIndex } = finalizeOptions(
      [{ label: item.kana }, ...distractors.map((d) => ({ label: d.kana }))],
      item.kana,
      ctx.rng,
    );
    return {
      qid,
      itemId: item.id,
      itemType: 'kanji',
      kind: 'choice',
      eyebrow: `${item.level} KANJI · READING`,
      instruction: 'Which reading matches this kanji?',
      display: item.kanji,
      displaySize: 'word',
      options,
      correctIndex,
      explanation: `${item.kanji} is read ${item.kana} (${item.romaji}) — “${item.meaning}”. On’yomi: ${item.onyomi}; kun’yomi: ${item.kunyomi}.`,
      detail: jlptKanjiDetail(item),
      answerSpeech: { text: item.kana },
      isReview,
    };
  }
  const distractors = pickDistractors(item, levelKanji, 3, ctx.rng, (entry) => entry.meaning);
  const { options, correctIndex } = finalizeOptions(
    [{ label: item.meaning }, ...distractors.map((d) => ({ label: d.meaning }))],
    item.meaning,
    ctx.rng,
  );
  return {
    qid,
    itemId: item.id,
    itemType: 'kanji',
    kind: 'choice',
    eyebrow: `${item.level} KANJI · MEANING`,
    instruction: 'What does this kanji mean?',
    display: item.kanji,
    displaySub: item.kana,
    displaySize: 'word',
    options,
    correctIndex,
    explanation: `${item.kanji} (${item.kana} · ${item.romaji}) means “${item.meaning}”.`,
    detail: jlptKanjiDetail(item),
    answerSpeech: { text: item.kana },
    isReview,
  };
}

function requireJlptFocus(
  lesson: { id: string; vocabIds: string[]; kanjiIds?: string[]; grammarIds?: string[] },
  preferred?: string,
): JlptItem {
  const candidates = [preferred, ...lesson.vocabIds, ...(lesson.kanjiIds ?? []), ...(lesson.grammarIds ?? [])].filter(
    (id): id is string => !!id,
  );
  for (const id of candidates) {
    const item = JLPT_ITEM_BY_ID[id];
    if (item) return item;
  }
  throw new Error(`No focus item for JLPT lesson ${lesson.id}`);
}

/** Resolves the item a JLPT lesson question records SRS progress against. */
export function jlptFocusItem(
  lesson: { id: string; vocabIds: string[]; kanjiIds?: string[]; grammarIds?: string[] },
  preferred?: string,
): JlptItem {
  return requireJlptFocus(lesson, preferred);
}

export function makeJlptWritingQuestion(
  lesson: JlptWritingLesson,
  drill: JlptWritingDrill,
  _drillIndex: number,
  ctx: QuestionContext,
  isReview = false,
): Question {
  const qid = nextQid(ctx);
  const focus = requireJlptFocus(lesson, drill.focusId);
  const detail = detailForJlptItem(focus);
  const level = lesson.level;
  const common = {
    qid,
    itemId: focus.id,
    itemType: focus.type,
    detail,
    isReview,
  };

  if (drill.kind === 'type') {
    return {
      ...common,
      kind: 'type',
      eyebrow: `${level} WRITING · TYPE IN JAPANESE`,
      instruction: drill.prompt,
      display: drill.display ?? '',
      displaySub: drill.displaySub,
      placeholder: drill.placeholder ?? 'Type in Japanese…',
      answer: drill.answer,
      accepted: [...drill.accepted],
      displayAnswer: drill.answer,
      hint: drill.hint,
      explanation: drill.explanation,
      inputMode: 'japanese',
      answerSpeech: isJapaneseText(drill.answer) ? { text: drill.answer } : undefined,
    };
  }

  if (drill.kind === 'build') {
    const bank = shuffle([...drill.tokens, ...drill.extras], ctx.rng);
    const displayAnswer = `${drill.tokens.join('')}。`;
    return {
      ...common,
      kind: 'build',
      eyebrow: `${level} WRITING · BUILD THE SENTENCE`,
      instruction: 'Build the sentence.',
      translation: drill.translation,
      correctTokens: [...drill.tokens],
      bank,
      displayAnswer,
      explanation: drill.explanation,
      answerSpeech: { text: displayAnswer },
    };
  }

  const { options, correctIndex } = finalizeOptions(drill.options.map(japaneseOption), drill.answer, ctx.rng);

  if (drill.kind === 'fill') {
    const fullSentence = drill.prompt.replace(/[＿_]+/g, drill.answer);
    return {
      ...common,
      kind: 'choice',
      eyebrow: `${level} WRITING · FILL IN THE BLANK`,
      instruction: 'Complete the sentence.',
      display: drill.prompt,
      displaySize: 'sentence',
      hint: drill.translation,
      options,
      correctIndex,
      explanation: drill.explanation,
      answerSpeech: { text: fullSentence },
    };
  }

  return {
    ...common,
    kind: 'choice',
    eyebrow: `${level} WRITING · CHOOSE THE WORD`,
    instruction: drill.question,
    displaySize: 'none',
    options,
    correctIndex,
    explanation: drill.explanation,
    answerSpeech: isJapaneseText(drill.answer) ? { text: drill.answer } : undefined,
  };
}

const PASSAGE_FOCUS_LABELS: Record<PassageFocus, string> = {
  'main-idea': 'MAIN IDEA',
  detail: 'DETAIL',
  inference: 'INFERENCE',
  vocab: 'VOCABULARY IN CONTEXT',
};

export function makeJlptReadingQuestions(
  passage: JlptPassage,
  ctx: QuestionContext,
  isReview = false,
): ChoiceQuestion[] {
  return passage.questions.map((question) => {
    const qid = nextQid(ctx);
    const { options, correctIndex } = finalizeOptions(
      question.options.map(japaneseOption),
      question.answer,
      ctx.rng,
    );
    return {
      qid,
      itemId: passage.id,
      itemType: 'reading',
      kind: 'choice',
      eyebrow: `READING · ${PASSAGE_FOCUS_LABELS[question.focus]}`,
      instruction: question.prompt,
      displaySize: 'none',
      passage,
      options,
      correctIndex,
      explanation: question.explanation,
      answerSpeech: isJapaneseText(question.answer) ? { text: question.answer } : undefined,
      isReview,
    };
  });
}

const LISTENING_KIND_LABELS: Record<JlptListeningItem['kind'], string> = {
  word: 'WORD',
  phrase: 'PHRASE',
  dialogue: 'DIALOGUE',
  passage: 'SHORT PASSAGE',
};

export function makeJlptListeningQuestion(
  item: JlptListeningItem,
  lesson: JlptListeningLesson,
  ctx: QuestionContext,
  isReview = false,
): ChoiceQuestion {
  const qid = nextQid(ctx);
  const focus = requireJlptFocus(lesson, item.focusId);
  const { options, correctIndex } = finalizeOptions(item.options.map(japaneseOption), item.answer, ctx.rng);
  return {
    qid,
    itemId: focus.id,
    itemType: focus.type,
    kind: 'choice',
    eyebrow: `LISTENING · ${LISTENING_KIND_LABELS[item.kind]}`,
    instruction: item.instruction,
    displaySize: 'none',
    audio: {
      text: item.script,
      audioId: item.audioId,
      fallback: item.transcript,
      fallbackSub: item.translation,
      notice: 'Audio isn’t available on this device, so the transcript is shown instead.',
      transcript: item.transcript,
      translation: item.translation,
      revealAfter: true,
    },
    options,
    correctIndex,
    explanation: item.explanation,
    detail: detailForJlptItem(focus),
    isReview,
  };
}

export function makeJlptSpeakingQuestion(
  item: JlptSpeakingItem,
  lesson: JlptSpeakingLesson,
  ctx: QuestionContext,
  isReview = false,
): SpeakQuestion {
  const qid = nextQid(ctx);
  const focus = requireJlptFocus(lesson, item.focusId);
  const modelSpeech: SpeechCue = { text: item.kana, audioId: item.audioId };
  return {
    qid,
    itemId: focus.id,
    itemType: focus.type,
    kind: 'speak',
    eyebrow: 'SPEAKING · SHADOW & SELF-CHECK',
    instruction: item.instruction,
    explanation: item.tip,
    display: item.phrase,
    displaySub: item.kana !== item.phrase ? item.kana : undefined,
    romaji: item.romaji,
    meaning: item.meaning,
    tip: item.tip,
    audioId: item.audioId,
    modelSpeech,
    promptSpeech: modelSpeech,
    answerSpeech: modelSpeech,
    detail: detailForJlptItem(focus),
    isReview,
  };
}
