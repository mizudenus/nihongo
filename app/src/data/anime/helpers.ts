import { parseReadingMarkup } from '../jlpt/helpers';
import type {
  AnimeCharacter,
  AnimeEpisode,
  AnimeFillQuestion,
  AnimeGrammarItem,
  AnimeLevelId,
  AnimeLine,
  AnimeListeningQuestion,
  AnimeOrderQuestion,
  AnimeQuestion,
  AnimeRecallQuestion,
  AnimeSeries,
  AnimeShadowQuestion,
  AnimeTranslationQuestion,
  AnimeVocabItem,
} from './types';

/** `[漢字|かんじ]` → furigana; plain text stays plain. */
export type LineSeed = [speakerId: string, markup: string, en: string];

/** Adds ids and furigana-derived kana readings to an episode's dialogue lines. */
export function alines(episodeId: string, seeds: LineSeed[]): AnimeLine[] {
  return seeds.map(([speakerId, markup, en], index) => {
    const id = `${episodeId}-l${index + 1}`;
    const segments = parseReadingMarkup(markup);
    return {
      id,
      speakerId,
      jp: segments.map((segment) => segment.text).join(''),
      segments,
      kana: segments.map((segment) => segment.reading ?? segment.text).join(''),
      en,
      audioId: id,
    };
  });
}

/** [word, kana, romaji, meaning, note] */
export type VocabSeed = [word: string, kana: string, romaji: string, meaning: string, note?: string];

export function avocab(episodeId: string, level: AnimeLevelId, seeds: VocabSeed[]): AnimeVocabItem[] {
  return seeds.map(([word, kana, romaji, meaning, note], index) => ({
    id: `${episodeId}-v${index + 1}`,
    type: 'vocab',
    word,
    kana,
    romaji,
    meaning,
    category: 'anime-style lesson',
    ...(note ? { note } : {}),
    anime: { episodeId, level },
  }));
}

export interface AnimeGrammarSeed {
  title: string;
  pattern: string;
  meaning: string;
  explanation: string;
  examples: [ja: string, kana: string, romaji: string, en: string][];
  drills: AnimeGrammarItem['drills'];
  tip?: string;
}

export function agrammar(episodeId: string, level: AnimeLevelId, seeds: AnimeGrammarSeed[]): AnimeGrammarItem[] {
  return seeds.map((seed, index) => ({
    id: `${episodeId}-g${index + 1}`,
    type: 'grammar',
    title: seed.title,
    pattern: seed.pattern,
    meaning: seed.meaning,
    explanation: seed.explanation,
    examples: seed.examples.map(([ja, kana, romaji, en]) => ({ ja, kana, romaji, en })),
    drills: seed.drills,
    ...(seed.tip ? { tip: seed.tip } : {}),
    anime: { episodeId, level },
  }));
}

type QExtra = { srsItemId?: string };

export function listeningQ(
  episodeId: string,
  n: number,
  audioId: string,
  options: string[],
  answer: string,
  transcript: string,
  translation: string,
  explanation: string,
  extra: QExtra = {},
): AnimeListeningQuestion {
  return {
    id: `${episodeId}-q${n}`,
    kind: 'listening',
    eyebrow: 'LISTENING · AUDIO ONLY',
    instruction: 'Listen to the line and choose the best answer.',
    audioId,
    options,
    answer,
    transcript,
    translation,
    explanation,
    ...extra,
  };
}

export function translationQ(
  episodeId: string,
  n: number,
  prompt: string,
  options: string[],
  answer: string,
  explanation: string,
  extra: QExtra & { promptKana?: string } = {},
): AnimeTranslationQuestion {
  return {
    id: `${episodeId}-q${n}`,
    kind: 'translation',
    eyebrow: 'TRANSLATION · MEANING IN CONTEXT',
    instruction: 'Which English sentence best matches this line?',
    prompt,
    options,
    answer,
    explanation,
    ...extra,
  };
}

export function fillQ(
  episodeId: string,
  n: number,
  sentence: string,
  translation: string,
  options: string[],
  answer: string,
  explanation: string,
  extra: QExtra = {},
): AnimeFillQuestion {
  return {
    id: `${episodeId}-q${n}`,
    kind: 'fill',
    eyebrow: 'FILL IN THE BLANK · GRAMMAR',
    instruction: 'Choose the word or phrase that fits the blank.',
    sentence,
    translation,
    options,
    answer,
    explanation,
    ...extra,
  };
}

export function orderQ(
  episodeId: string,
  n: number,
  translation: string,
  tokens: string[],
  extras: string[],
  explanation: string,
  extra: QExtra = {},
): AnimeOrderQuestion {
  return {
    id: `${episodeId}-q${n}`,
    kind: 'order',
    eyebrow: 'SENTENCE ORDER · BUILD THE LINE',
    instruction: 'Tap the tiles in order to rebuild the line.',
    translation,
    tokens,
    extras,
    explanation,
    ...extra,
  };
}

export function recallQ(
  episodeId: string,
  n: number,
  instruction: string,
  options: string[],
  answer: string,
  explanation: string,
  extra: QExtra & { context?: string } = {},
): AnimeRecallQuestion {
  return {
    id: `${episodeId}-q${n}`,
    kind: 'recall',
    eyebrow: 'LINE RECALL · STORY CHECK',
    instruction,
    options,
    answer,
    explanation,
    ...extra,
  };
}

export function shadowQ(
  episodeId: string,
  n: number,
  line: AnimeLine,
  tip: string,
  explanation: string,
  extra: QExtra = {},
): AnimeShadowQuestion {
  return {
    id: `${episodeId}-q${n}`,
    kind: 'shadow',
    eyebrow: 'SHADOWING · SPEAK THE LINE',
    instruction: 'Listen to the model line, then shadow it out loud.',
    lineId: line.id,
    audioId: line.audioId,
    jp: line.jp,
    kana: line.kana,
    en: line.en,
    tip,
    explanation,
    ...extra,
  };
}

export interface AnimeEpisodeSeed {
  id: string;
  seriesId: string;
  level: AnimeLevelId;
  number: number;
  title: string;
  titleKana: string;
  titleEn: string;
  synopsis: string;
  sceneLabel: string;
  minutes?: number;
  xpBonus?: number;
  lines: AnimeLine[];
  vocab: AnimeVocabItem[];
  grammar: AnimeGrammarItem[];
  questions: AnimeQuestion[];
}

export function animeEpisode(seed: AnimeEpisodeSeed): AnimeEpisode {
  return {
    ...seed,
    minutes: seed.minutes ?? 6,
    xpBonus: seed.xpBonus ?? 25,
  };
}

export interface AnimeSeriesSeed {
  id: string;
  level: AnimeLevelId;
  order: number;
  genre: string;
  title: string;
  titleKana: string;
  titleEn: string;
  tagline: string;
  synopsis: string;
  palette: AnimeSeries['palette'];
  sceneLabel: string;
  audioRate: number;
  characters: AnimeCharacter[];
  episodes: AnimeEpisode[];
}

export function animeSeries(seed: AnimeSeriesSeed): AnimeSeries {
  return {
    ...seed,
    vocab: seed.episodes.flatMap((episode) => episode.vocab),
    grammar: seed.episodes.flatMap((episode) => episode.grammar),
  };
}
