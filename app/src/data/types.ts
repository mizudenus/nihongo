export type KanaScript = 'hiragana' | 'katakana';

export interface KanaItem {
  id: string;
  type: KanaScript;
  kana: string;
  romaji: string;
  row: string;
  group: 'basic' | 'dakuten' | 'handakuten' | 'yoon';
  reverse: boolean;
  note?: string;
}

export interface Example {
  ja: string;
  kana?: string;
  romaji: string;
  en: string;
}

export interface VocabItem {
  id: string;
  type: 'vocab';
  word: string;
  kana: string;
  romaji: string;
  meaning: string;
  category: string;
  note?: string;
  example?: Example;
}

export type Drill =
  | {
      kind: 'fill';
      prompt: string;
      options: string[];
      answer: string;
      translation: string;
      explanation?: string;
    }
  | {
      kind: 'build';
      translation: string;
      tokens: string[];
      extras: string[];
      explanation?: string;
    }
  | {
      kind: 'choice';
      question: string;
      options: string[];
      answer: string;
      explanation?: string;
    };

export interface GrammarItem {
  id: string;
  type: 'grammar';
  title: string;
  pattern: string;
  meaning: string;
  explanation: string;
  examples: Example[];
  drills: Drill[];
  tip?: string;
}

export interface PassageSegment {
  text: string;
  reading?: string;
}

export interface PassageLine {
  segments: PassageSegment[];
  en: string;
}

export interface PassageQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

export interface Passage {
  id: string;
  type: 'reading';
  title: string;
  titleKana: string;
  lines: PassageLine[];
  notes: { word: string; reading: string; meaning: string }[];
  questions: PassageQuestion[];
}

export type Item = KanaItem | VocabItem | GrammarItem | Passage;

export type LessonKind = 'kana' | 'vocab' | 'grammar' | 'reading';
export type UnitColor = 'vermilion' | 'indigo' | 'matcha' | 'gold' | 'plum' | 'teal';

export interface Lesson {
  id: string;
  unitId: string;
  title: string;
  subtitle: string;
  jp: string;
  kind: LessonKind;
  itemIds: string[];
  reviewCount: number;
  minutes: number;
  xpBonus: number;
}

export interface Unit {
  id: string;
  title: string;
  jp: string;
  kanji: string;
  description: string;
  color: UnitColor;
  lessons: Lesson[];
}

export type ItemType = Item['type'];

/** Item types that can carry SRS progress: the Foundations types plus JLPT kanji. */
export type QuestionItemType = ItemType | 'kanji';

export function isKana(item: Item): item is KanaItem {
  return item.type === 'hiragana' || item.type === 'katakana';
}

export function isVocab(item: Item): item is VocabItem {
  return item.type === 'vocab';
}

export function isGrammar(item: Item): item is GrammarItem {
  return item.type === 'grammar';
}

export function isPassage(item: Item): item is Passage {
  return item.type === 'reading';
}
