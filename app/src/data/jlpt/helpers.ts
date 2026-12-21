import type { Drill, Example, PassageLine, PassageSegment } from '../types';
import type {
  JlptAudioSource,
  JlptExample,
  JlptGrammarItem,
  JlptKanjiItem,
  JlptLevelContent,
  JlptLevelId,
  JlptListeningItem,
  JlptListeningLesson,
  JlptPassage,
  JlptPassageQuestion,
  JlptReadingLesson,
  JlptSpeakingItem,
  JlptSpeakingLesson,
  JlptVocabItem,
  JlptWritingDrill,
  JlptWritingLesson,
  PassageFocus,
} from './types';

const pad2 = (value: number): string => String(value).padStart(2, '0');
const levelKey = (level: JlptLevelId): string => `j${level.toLowerCase()}`;

/** Parses inline furigana markup: `[漢字|かんじ]` → `{ text, reading }`. */
export function parseReadingMarkup(markup: string): PassageSegment[] {
  const segments: PassageSegment[] = [];
  const re = /\[([^[\]|]+)\|([^[\]|]+)\]/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(markup)) !== null) {
    if (match.index > last) segments.push({ text: markup.slice(last, match.index) });
    segments.push({ text: match[1], reading: match[2] });
    last = match.index + match[0].length;
  }
  if (last < markup.length) segments.push({ text: markup.slice(last) });
  return segments.filter((segment) => segment.text.length > 0);
}

export function ln(markup: string, en: string): PassageLine {
  return { segments: parseReadingMarkup(markup), en };
}

export const nt = (word: string, reading: string, meaning: string) => ({ word, reading, meaning });

export function pq(
  focus: PassageFocus,
  prompt: string,
  options: string[],
  answer: string,
  explanation: string,
): Omit<JlptPassageQuestion, 'id'> {
  return { focus, prompt, options, answer, explanation };
}

export function passage(
  level: JlptLevelId,
  id: string,
  title: string,
  titleKana: string,
  kindLabel: string,
  lines: PassageLine[],
  notes: { word: string; reading: string; meaning: string }[],
  questions: Omit<JlptPassageQuestion, 'id'>[],
): JlptPassage {
  return {
    id,
    type: 'reading',
    level,
    title,
    titleKana,
    kindLabel,
    lines,
    notes,
    questions: questions.map((question, index) => ({ ...question, id: `${id}-q${index + 1}` })),
  };
}

export type VocabSeed = [
  word: string,
  kana: string,
  romaji: string,
  meaning: string,
  category: string,
  exampleJa: string,
  exampleEn: string,
  note?: string,
];

export function vocabList(level: JlptLevelId, seeds: VocabSeed[]): JlptVocabItem[] {
  const prefix = `${levelKey(level)}-v-`;
  return seeds.map(([word, kana, romaji, meaning, category, exampleJa, exampleEn, note], index) => {
    const id = `${prefix}${pad2(index + 1)}`;
    const example: JlptExample = { ja: exampleJa, en: exampleEn };
    return {
      id,
      type: 'vocab',
      level,
      word,
      kana,
      romaji,
      meaning,
      category,
      ...(note ? { note } : {}),
      example,
      audioId: id,
    };
  });
}

export type KanjiSeed = [
  kanji: string,
  kana: string,
  romaji: string,
  meaning: string,
  onyomi: string,
  kunyomi: string,
  words: [word: string, kana: string, meaning: string][],
  note?: string,
];

export function kanjiList(level: JlptLevelId, seeds: KanjiSeed[]): JlptKanjiItem[] {
  const prefix = `${levelKey(level)}-k-`;
  return seeds.map(([kanji, kana, romaji, meaning, onyomi, kunyomi, words, note], index) => ({
    id: `${prefix}${pad2(index + 1)}`,
    type: 'kanji',
    level,
    kanji,
    kana,
    romaji,
    meaning,
    category: 'kanji',
    onyomi,
    kunyomi,
    words: words.map(([word, wordKana, wordMeaning]) => ({ word, kana: wordKana, meaning: wordMeaning })),
    ...(note ? { note } : {}),
  }));
}

export interface GrammarSeed {
  title: string;
  pattern: string;
  meaning: string;
  explanation: string;
  examples: [ja: string, kana: string, romaji: string, en: string][];
  drills: Drill[];
  tip?: string;
}

export function grammarList(level: JlptLevelId, seeds: GrammarSeed[]): JlptGrammarItem[] {
  const prefix = `${levelKey(level)}-g-`;
  return seeds.map((seed, index) => ({
    id: `${prefix}${pad2(index + 1)}`,
    type: 'grammar',
    level,
    title: seed.title,
    pattern: seed.pattern,
    meaning: seed.meaning,
    explanation: seed.explanation,
    examples: seed.examples.map(([ja, kana, romaji, en]): Example => ({ ja, kana, romaji, en })),
    drills: seed.drills,
    ...(seed.tip ? { tip: seed.tip } : {}),
  }));
}

/** Grammar fill drill; the first option is the answer, the rest are distractors. */
export function gFill(prompt: string, answer: string, wrong: [string, string, string], translation: string, explanation?: string): Drill {
  return { kind: 'fill', prompt, options: [answer, ...wrong], answer, translation, ...(explanation ? { explanation } : {}) };
}

export function gChoice(question: string, answer: string, wrong: [string, string, string], explanation?: string): Drill {
  return { kind: 'choice', question, options: [answer, ...wrong], answer, ...(explanation ? { explanation } : {}) };
}

export function gBuild(translation: string, tokens: string[], extras: string[], explanation?: string): Drill {
  return { kind: 'build', translation, tokens, extras, ...(explanation ? { explanation } : {}) };
}

type DrillExtra = { focusId?: string };

export function wType(
  prompt: string,
  answer: string,
  accepted: string[],
  explanation: string,
  extra: { display?: string; displaySub?: string; hint?: string; placeholder?: string } & DrillExtra = {},
): JlptWritingDrill {
  const merged = [answer, ...accepted.filter((entry) => entry !== answer)];
  return { kind: 'type', prompt, answer, accepted: merged, explanation, ...extra };
}

export function wFill(
  prompt: string,
  answer: string,
  wrong: [string, string, string],
  translation: string,
  explanation: string,
  extra: DrillExtra = {},
): JlptWritingDrill {
  return { kind: 'fill', prompt, options: [answer, ...wrong], answer, translation, explanation, ...extra };
}

export function wChoice(
  question: string,
  answer: string,
  wrong: [string, string, string],
  explanation: string,
  extra: DrillExtra = {},
): JlptWritingDrill {
  return { kind: 'choice', question, options: [answer, ...wrong], answer, explanation, ...extra };
}

export function wBuild(
  translation: string,
  tokens: string[],
  extras: string[],
  explanation: string,
  extra: DrillExtra = {},
): JlptWritingDrill {
  return { kind: 'build', translation, tokens, extras, explanation, ...extra };
}

export function readingLesson(
  level: JlptLevelId,
  index: number,
  meta: { title: string; jp: string; subtitle: string; minutes?: number; xpBonus?: number },
  passageIds: string[],
): JlptReadingLesson {
  return {
    id: `${levelKey(level)}-read-${index}`,
    level,
    skill: 'reading',
    skillIndex: index,
    title: meta.title,
    jp: meta.jp,
    subtitle: meta.subtitle,
    minutes: meta.minutes ?? 7,
    xpBonus: meta.xpBonus ?? 20,
    passageIds,
  };
}

export function writingLesson(
  level: JlptLevelId,
  index: number,
  meta: {
    title: string;
    jp: string;
    subtitle: string;
    minutes?: number;
    xpBonus?: number;
    vocabIds: string[];
    kanjiIds?: string[];
    grammarIds?: string[];
  },
  drills: JlptWritingDrill[],
): JlptWritingLesson {
  return {
    id: `${levelKey(level)}-write-${index}`,
    level,
    skill: 'writing',
    skillIndex: index,
    title: meta.title,
    jp: meta.jp,
    subtitle: meta.subtitle,
    minutes: meta.minutes ?? 7,
    xpBonus: meta.xpBonus ?? 20,
    vocabIds: meta.vocabIds,
    kanjiIds: meta.kanjiIds ?? [],
    grammarIds: meta.grammarIds ?? [],
    drills,
  };
}

export interface ListeningSeed {
  kind: 'word' | 'phrase' | 'dialogue' | 'passage';
  /** Japanese audio text (fed to the voice). */
  script: string;
  /** Japanese transcript with kanji/kana, revealed after answering. */
  transcript?: string;
  translation: string;
  instruction: string;
  answer: string;
  wrong: [string, string, string];
  explanation: string;
  focusId?: string;
}

export function listeningLesson(
  level: JlptLevelId,
  index: number,
  meta: {
    title: string;
    jp: string;
    subtitle: string;
    minutes?: number;
    xpBonus?: number;
    vocabIds: string[];
    kanjiIds?: string[];
    grammarIds?: string[];
  },
  seeds: ListeningSeed[],
): JlptListeningLesson {
  const id = `${levelKey(level)}-listen-${index}`;
  const items: JlptListeningItem[] = seeds.map((seed, itemIndex) => {
    const itemId = `${id}-i${itemIndex + 1}`;
    return {
      id: itemId,
      audioId: itemId,
      kind: seed.kind,
      script: seed.script,
      transcript: seed.transcript ?? seed.script,
      translation: seed.translation,
      instruction: seed.instruction,
      options: [seed.answer, ...seed.wrong],
      answer: seed.answer,
      explanation: seed.explanation,
      ...(seed.focusId ? { focusId: seed.focusId } : {}),
    };
  });
  return {
    id,
    level,
    skill: 'listening',
    skillIndex: index,
    title: meta.title,
    jp: meta.jp,
    subtitle: meta.subtitle,
    minutes: meta.minutes ?? 7,
    xpBonus: meta.xpBonus ?? 20,
    vocabIds: meta.vocabIds,
    kanjiIds: meta.kanjiIds ?? [],
    grammarIds: meta.grammarIds ?? [],
    items,
  };
}

export type SpeakingSeed = [
  phrase: string,
  kana: string,
  romaji: string,
  meaning: string,
  instruction: string,
  tip: string,
  focusId?: string,
];

export function speakingLesson(
  level: JlptLevelId,
  index: number,
  meta: {
    title: string;
    jp: string;
    subtitle: string;
    minutes?: number;
    xpBonus?: number;
    vocabIds: string[];
    kanjiIds?: string[];
    grammarIds?: string[];
  },
  seeds: SpeakingSeed[],
): JlptSpeakingLesson {
  const id = `${levelKey(level)}-speak-${index}`;
  const items: JlptSpeakingItem[] = seeds.map(([phrase, kana, romaji, meaning, instruction, tip, focusId], itemIndex) => {
    const itemId = `${id}-i${itemIndex + 1}`;
    return {
      id: itemId,
      audioId: itemId,
      phrase,
      kana,
      romaji,
      meaning,
      instruction,
      tip,
      ...(focusId ? { focusId } : {}),
    };
  });
  return {
    id,
    level,
    skill: 'speaking',
    skillIndex: index,
    title: meta.title,
    jp: meta.jp,
    subtitle: meta.subtitle,
    minutes: meta.minutes ?? 6,
    xpBonus: meta.xpBonus ?? 20,
    vocabIds: meta.vocabIds,
    kanjiIds: meta.kanjiIds ?? [],
    grammarIds: meta.grammarIds ?? [],
    items,
  };
}

/** Collects every bundled JLPT audio clip (vocabulary, listening items, speaking models). */
export function collectAudioSources(content: JlptLevelContent): JlptAudioSource[] {
  const sources: JlptAudioSource[] = [];
  for (const item of content.vocab) sources.push({ id: item.audioId, text: item.kana });
  for (const lesson of content.listeningLessons) {
    for (const item of lesson.items) sources.push({ id: item.audioId, text: item.script });
  }
  for (const lesson of content.speakingLessons) {
    for (const item of lesson.items) sources.push({ id: item.audioId, text: item.kana, rate: 130 });
  }
  return sources;
}
