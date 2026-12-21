import type { Drill, PassageSegment } from '../types';

export type AnimeLevelId = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

/** Original scene palettes rendered by the AnimePlayer scene art (no third-party artwork). */
export type AnimePalette = 'sakura' | 'matsuri' | 'loop' | 'fog' | 'ink';

export type AnimeQuestionKind = 'listening' | 'translation' | 'fill' | 'order' | 'shadow' | 'recall';

export interface AnimeCharacter {
  id: string;
  name: string;
  kana: string;
  role: string;
  /** CSS colour used for the speaker badge. */
  color: string;
}

export interface AnimeLine {
  id: string;
  speakerId: string;
  /** Japanese dialogue with kanji as written (furigana lives in `segments`). */
  jp: string;
  /** Furigana markup split into plain/ruby segments. */
  segments: PassageSegment[];
  /** Full kana reading used for audio generation, shadowing and TTS fallback. */
  kana: string;
  en: string;
  /** Bundled audio clip id (same as the line id, stored in public/audio/anime/). */
  audioId: string;
}

export interface AnimeVocabItem {
  id: string;
  type: 'vocab';
  word: string;
  kana: string;
  romaji: string;
  meaning: string;
  category: string;
  note?: string;
  example?: { ja: string; kana?: string; romaji: string; en: string };
  anime: { episodeId: string; level: AnimeLevelId };
}

export interface AnimeGrammarItem {
  id: string;
  type: 'grammar';
  title: string;
  pattern: string;
  meaning: string;
  explanation: string;
  examples: { ja: string; kana?: string; romaji: string; en: string }[];
  drills: Drill[];
  tip?: string;
  anime: { episodeId: string; level: AnimeLevelId };
}

export type AnimeSrsItem = AnimeVocabItem | AnimeGrammarItem;

interface AnimeQuestionBase {
  id: string;
  eyebrow: string;
  instruction: string;
  explanation: string;
  /** SRS vocab/grammar item credited for this question, when one fits. */
  srsItemId?: string;
}

export interface AnimeListeningQuestion extends AnimeQuestionBase {
  kind: 'listening';
  audioId: string;
  options: string[];
  answer: string;
  /** Japanese line revealed only after answering (audio-first). */
  transcript: string;
  translation: string;
}

export interface AnimeTranslationQuestion extends AnimeQuestionBase {
  kind: 'translation';
  prompt: string;
  promptKana?: string;
  options: string[];
  answer: string;
}

export interface AnimeFillQuestion extends AnimeQuestionBase {
  kind: 'fill';
  /** Sentence with ＿＿ where the answer belongs. */
  sentence: string;
  translation: string;
  options: string[];
  answer: string;
}

export interface AnimeOrderQuestion extends AnimeQuestionBase {
  kind: 'order';
  translation: string;
  /** Tokens in the correct order. */
  tokens: string[];
  /** Extra distractor tokens that are not part of the answer. */
  extras: string[];
}

export interface AnimeShadowQuestion extends AnimeQuestionBase {
  kind: 'shadow';
  lineId: string;
  audioId: string;
  jp: string;
  kana: string;
  en: string;
  tip?: string;
}

export interface AnimeRecallQuestion extends AnimeQuestionBase {
  kind: 'recall';
  /** Optional context line shown above the question. */
  context?: string;
  options: string[];
  answer: string;
}

export type AnimeQuestion =
  | AnimeListeningQuestion
  | AnimeTranslationQuestion
  | AnimeFillQuestion
  | AnimeOrderQuestion
  | AnimeShadowQuestion
  | AnimeRecallQuestion;

export interface AnimeEpisode {
  id: string;
  seriesId: string;
  level: AnimeLevelId;
  number: number;
  title: string;
  titleKana: string;
  titleEn: string;
  synopsis: string;
  sceneLabel: string;
  minutes: number;
  xpBonus: number;
  lines: AnimeLine[];
  vocab: AnimeVocabItem[];
  grammar: AnimeGrammarItem[];
  questions: AnimeQuestion[];
}

export interface AnimeSeries {
  id: string;
  level: AnimeLevelId;
  order: number;
  genre: string;
  title: string;
  titleKana: string;
  titleEn: string;
  tagline: string;
  synopsis: string;
  palette: AnimePalette;
  /** Short scene label for episode headers, e.g. “朝の教室”. */
  sceneLabel: string;
  /** Speaking rate passed to `say -r` when generating this series' clips. */
  audioRate: number;
  characters: AnimeCharacter[];
  episodes: AnimeEpisode[];
  vocab: AnimeVocabItem[];
  grammar: AnimeGrammarItem[];
}

export interface AnimeLevelMeta {
  id: AnimeLevelId;
  order: number;
  genre: string;
  jp: string;
  palette: AnimePalette;
  blurb: string;
}

export interface AnimeAudioSource {
  id: string;
  text: string;
  rate?: number;
}
