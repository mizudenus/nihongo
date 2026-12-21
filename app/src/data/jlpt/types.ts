import type { Drill, Example, PassageLine, PassageQuestion } from '../types';

export type JlptLevelId = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type JlptSkill = 'reading' | 'writing' | 'listening' | 'speaking';
export type PassageFocus = 'main-idea' | 'detail' | 'inference' | 'vocab';

export interface JlptExample {
  ja: string;
  en: string;
}

export interface JlptVocabItem {
  id: string;
  type: 'vocab';
  level: JlptLevelId;
  word: string;
  kana: string;
  romaji: string;
  meaning: string;
  category: string;
  note?: string;
  example: JlptExample;
  /** Bundled audio clip id (same as the item id). */
  audioId: string;
}

export interface JlptKanjiWord {
  word: string;
  kana: string;
  meaning: string;
}

export interface JlptKanjiItem {
  id: string;
  type: 'kanji';
  level: JlptLevelId;
  kanji: string;
  kana: string;
  romaji: string;
  meaning: string;
  category: 'kanji';
  onyomi: string;
  kunyomi: string;
  words: JlptKanjiWord[];
  note?: string;
}

export interface JlptGrammarItem {
  id: string;
  type: 'grammar';
  level: JlptLevelId;
  title: string;
  pattern: string;
  meaning: string;
  explanation: string;
  examples: Example[];
  drills: Drill[];
  tip?: string;
}

export interface JlptPassageQuestion extends PassageQuestion {
  focus: PassageFocus;
}

export interface JlptPassage {
  id: string;
  type: 'reading';
  level: JlptLevelId;
  title: string;
  titleKana: string;
  /** Short genre label, e.g. “Daily routine” or “Editorial”. */
  kindLabel: string;
  lines: PassageLine[];
  notes: { word: string; reading: string; meaning: string }[];
  questions: JlptPassageQuestion[];
}

export type JlptWritingDrill =
  | {
      kind: 'type';
      prompt: string;
      display?: string;
      displaySub?: string;
      hint?: string;
      placeholder?: string;
      answer: string;
      accepted: string[];
      explanation: string;
      focusId?: string;
    }
  | {
      kind: 'fill';
      prompt: string;
      options: string[];
      answer: string;
      translation: string;
      explanation: string;
      focusId?: string;
    }
  | {
      kind: 'choice';
      question: string;
      options: string[];
      answer: string;
      explanation: string;
      focusId?: string;
    }
  | {
      kind: 'build';
      translation: string;
      tokens: string[];
      extras: string[];
      explanation: string;
      focusId?: string;
    };

interface LessonBase {
  id: string;
  level: JlptLevelId;
  skillIndex: number;
  title: string;
  jp: string;
  subtitle: string;
  minutes: number;
  xpBonus: number;
}

export interface JlptReadingLesson extends LessonBase {
  skill: 'reading';
  passageIds: string[];
}

export interface JlptWritingLesson extends LessonBase {
  skill: 'writing';
  vocabIds: string[];
  kanjiIds: string[];
  grammarIds: string[];
  drills: JlptWritingDrill[];
}

export interface JlptListeningItem {
  id: string;
  audioId: string;
  kind: 'word' | 'phrase' | 'dialogue' | 'passage';
  /** Japanese text spoken by the bundled clip. */
  script: string;
  /** Japanese transcript + translation revealed after answering. */
  transcript: string;
  translation: string;
  instruction: string;
  options: string[];
  answer: string;
  explanation: string;
  focusId?: string;
}

export interface JlptListeningLesson extends LessonBase {
  skill: 'listening';
  vocabIds: string[];
  kanjiIds: string[];
  grammarIds: string[];
  items: JlptListeningItem[];
}

export interface JlptSpeakingItem {
  id: string;
  audioId: string;
  phrase: string;
  kana: string;
  romaji: string;
  meaning: string;
  instruction: string;
  tip: string;
  focusId?: string;
}

export interface JlptSpeakingLesson extends LessonBase {
  skill: 'speaking';
  vocabIds: string[];
  kanjiIds: string[];
  grammarIds: string[];
  items: JlptSpeakingItem[];
}

export type JlptLesson = JlptReadingLesson | JlptWritingLesson | JlptListeningLesson | JlptSpeakingLesson;

export interface JlptLevelContent {
  level: JlptLevelId;
  vocab: JlptVocabItem[];
  kanji: JlptKanjiItem[];
  grammar: JlptGrammarItem[];
  passages: JlptPassage[];
  readingLessons: JlptReadingLesson[];
  writingLessons: JlptWritingLesson[];
  listeningLessons: JlptListeningLesson[];
  speakingLessons: JlptSpeakingLesson[];
}

export type JlptItem = JlptVocabItem | JlptKanjiItem | JlptGrammarItem | JlptPassage;

export interface JlptAudioSource {
  id: string;
  text: string;
  /** Optional slower/faster speaking rate passed to `say -r`. */
  rate?: number;
}
