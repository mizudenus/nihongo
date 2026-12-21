import { kanaIds } from './kana';
import { VOCAB } from './vocab';
import type { KanaScript, Lesson, LessonKind, Unit } from './types';

function vocabIds(category: string): string[] {
  return VOCAB.filter((item) => item.category === category).map((item) => item.id);
}

function kanaReviewCount(count: number): number {
  return Math.max(0, Math.min(2, 10 - count));
}

const KANA_LESSON_DEFS: { title: string; subtitle: string; jp: string; rows: string[] }[] = [
  { title: 'First Voices', subtitle: 'あ・か rows', jp: 'あいうえお', rows: ['a', 'ka'] },
  { title: 'Smooth Sailing', subtitle: 'さ・た rows', jp: 'さしすせそ', rows: ['sa', 'ta'] },
  { title: 'Everyday Sounds', subtitle: 'な・は rows', jp: 'なにぬねの', rows: ['na', 'ha'] },
  { title: 'More Melodies', subtitle: 'ま・や rows', jp: 'まみむめも', rows: ['ma', 'ya'] },
  { title: 'The Last Basics', subtitle: 'ら・わ・を・ん', jp: 'らりるれろ', rows: ['ra', 'wa'] },
  { title: 'Voiced Friends', subtitle: 'が・ざ rows (dakuten)', jp: 'がぎぐげご', rows: ['ga', 'za'] },
  { title: 'Buzzing Sounds', subtitle: 'だ・ば rows (dakuten)', jp: 'だぢづでど', rows: ['da', 'ba'] },
  { title: 'Pop & Play', subtitle: 'ぱ row + きゃ・しゃ', jp: 'ぱぴぷぺぽ', rows: ['pa', 'kya', 'sha'] },
  { title: 'Small & Mighty', subtitle: 'ちゃ・にゃ・ひゃ', jp: 'ちゃ にゃ ひゃ', rows: ['cha', 'nya', 'hya'] },
  { title: 'Twist & Roll', subtitle: 'みゃ・りゃ', jp: 'みゃ りゃ', rows: ['mya', 'rya'] },
  { title: 'Voiced Combos', subtitle: 'ぎゃ・じゃ・びゃ・ぴゃ', jp: 'ぎゃ じゃ びゃ ぴゃ', rows: ['gya', 'ja', 'bya', 'pya'] },
];

const KATAKANA_LESSON_DEFS: { title: string; subtitle: string; jp: string; rows: string[] }[] = [
  { title: 'Sound-Swap', subtitle: 'ア・カ rows', jp: 'アイウエオ', rows: ['a', 'ka'] },
  { title: 'Sharp Curves', subtitle: 'サ・タ rows', jp: 'サシスセソ', rows: ['sa', 'ta'] },
  { title: 'City Signs', subtitle: 'ナ・ハ rows', jp: 'ナニヌネノ', rows: ['na', 'ha'] },
  { title: 'Name Tags', subtitle: 'マ・ヤ rows', jp: 'マミムメモ', rows: ['ma', 'ya'] },
  { title: 'The Full Set', subtitle: 'ラ・ワ・ヲ・ン', jp: 'ラリルレロ', rows: ['ra', 'wa'] },
  { title: 'Voiced Katakana', subtitle: 'ガ・ザ rows', jp: 'ガギグゲゴ', rows: ['ga', 'za'] },
  { title: 'Buzzing Marks', subtitle: 'ダ・バ rows', jp: 'ダヂヅデド', rows: ['da', 'ba'] },
  { title: 'Pop & Play', subtitle: 'パ row + キャ・シャ', jp: 'パピプペポ', rows: ['pa', 'kya', 'sha'] },
  { title: 'Small & Mighty', subtitle: 'チャ・ニャ・ヒャ', jp: 'チャ ニャ ヒャ', rows: ['cha', 'nya', 'hya'] },
  { title: 'Twist & Roll', subtitle: 'ミャ・リャ', jp: 'ミャ リャ', rows: ['mya', 'rya'] },
  { title: 'Voiced Combos', subtitle: 'ギャ・ジャ・ビャ・ピャ', jp: 'ギャ ジャ ビャ ピャ', rows: ['gya', 'ja', 'bya', 'pya'] },
];

function makeKanaLessons(unitId: string, kind: KanaScript, prefix: string): Lesson[] {
  const defs = kind === 'hiragana' ? KANA_LESSON_DEFS : KATAKANA_LESSON_DEFS;
  return defs.map((def, index) => {
    const itemIds = kanaIds(kind, def.rows);
    return {
      id: `${prefix}${index + 1}`,
      unitId,
      title: def.title,
      subtitle: def.subtitle,
      jp: def.jp,
      kind: 'kana' as LessonKind,
      itemIds,
      reviewCount: kanaReviewCount(itemIds.length),
      minutes: itemIds.length >= 11 ? 4 : 3,
      xpBonus: 20,
    };
  });
}

function makeVocabLesson(
  unitId: string,
  id: string,
  title: string,
  subtitle: string,
  jp: string,
  category: string,
): Lesson {
  const itemIds = vocabIds(category);
  return {
    id,
    unitId,
    title,
    subtitle,
    jp,
    kind: 'vocab',
    itemIds,
    reviewCount: 0,
    minutes: itemIds.length > 8 ? 4 : 3,
    xpBonus: 20,
  };
}

function makeGrammarLesson(
  unitId: string,
  id: string,
  title: string,
  subtitle: string,
  itemIds: string[],
): Lesson {
  return {
    id,
    unitId,
    title,
    subtitle,
    jp: 'ぶんぽう',
    kind: 'grammar',
    itemIds,
    reviewCount: 2,
    minutes: 3,
    xpBonus: 20,
  };
}

function makeReadingLesson(
  unitId: string,
  id: string,
  title: string,
  subtitle: string,
  itemIds: string[],
): Lesson {
  return {
    id,
    unitId,
    title,
    subtitle,
    jp: 'どくかい',
    kind: 'reading',
    itemIds,
    reviewCount: 0,
    minutes: 4,
    xpBonus: 20,
  };
}

export const UNITS: Unit[] = [
  {
    id: 'u-hiragana',
    title: 'Hiragana Trail',
    jp: 'ひらがなの みち',
    kanji: 'あ',
    description: 'Begin at the very start: the 46 basic hiragana sounds, voiced marks, and playful combinations.',
    color: 'vermilion',
    lessons: makeKanaLessons('u-hiragana', 'hiragana', 'h'),
  },
  {
    id: 'u-katakana',
    title: 'Katakana Breeze',
    jp: 'カタカナの かぜ',
    kanji: 'ア',
    description: 'Meet the angular script used for loanwords, names, and menus — then read real café and travel words.',
    color: 'indigo',
    lessons: makeKanaLessons('u-katakana', 'katakana', 'k'),
  },
  {
    id: 'u-first-words',
    title: 'First Words',
    jp: 'はじめての ことば',
    kanji: '言',
    description: 'Greet people, introduce yourself, and talk about the people closest to you.',
    color: 'matcha',
    lessons: [
      makeVocabLesson('u-first-words', 'v1', 'First Hellos', 'Greetings & kind words', 'こんにちは', 'greetings'),
      makeVocabLesson('u-first-words', 'v2', 'People Around You', 'Pronouns & everyday people', 'ひと', 'people'),
      makeVocabLesson('u-first-words', 'v3', 'All in the Family', 'Mothers, fathers, siblings & grandparents', 'かぞく', 'family'),
    ],
  },
  {
    id: 'u-everyday',
    title: 'Everyday Words',
    jp: 'まいにちの ことば',
    kanji: '日',
    description: 'Build a practical word bank: numbers, time, food, home, town, weather, verbs, adjectives, and survival phrases.',
    color: 'gold',
    lessons: [
      makeVocabLesson('u-everyday', 'v4', 'Count to Ten', 'Numbers 1–10', 'いち に さん', 'numbers'),
      makeVocabLesson('u-everyday', 'v5', 'Time & Days', 'Now, today, tomorrow & routines', 'きょう', 'time'),
      makeVocabLesson('u-everyday', 'v6', 'At the Table', 'Food and drink', 'いただきます', 'food'),
      makeVocabLesson('u-everyday', 'v7', 'Ordering & Meals', 'Restaurant words and polite verbs', 'おいしい', 'table'),
      makeVocabLesson('u-everyday', 'v8', 'At Home', 'Rooms, furniture & belongings', 'いえ', 'home'),
      makeVocabLesson('u-everyday', 'v9', 'Around Town', 'Stations, transport & places', 'まち', 'town'),
      makeVocabLesson('u-everyday', 'v10', 'Weather & Nature', 'Sky, seasons & the outdoors', 'てんき', 'nature'),
      makeVocabLesson('u-everyday', 'v11', 'Everyday Verbs', 'Polite ます verbs for daily actions', 'どうし', 'verbs'),
      makeVocabLesson('u-everyday', 'v12', 'Describing Things', 'Useful い-adjectives', 'けいようし', 'adjectives'),
      makeVocabLesson('u-everyday', 'v13', 'Survival Phrases', 'Useful expressions for real conversations', 'だいじょうぶ', 'phrases'),
    ],
  },
  {
    id: 'u-grammar-1',
    title: 'Grammar Garden I',
    jp: 'ぶんぽうの にわ I',
    kanji: '文',
    description: 'Plant the seeds of Japanese sentences: です, questions, negatives, and the particles は・の・を・に・で・へ.',
    color: 'plum',
    lessons: [
      makeGrammarLesson('u-grammar-1', 'g1', 'Sentence Seeds', 'A は B です & asking questions with か', ['g-desu', 'g-ka']),
      makeGrammarLesson('u-grammar-1', 'g2', 'Yes, No, Mine', 'Polite negatives with じゃありません & possession with の', ['g-ja-arimasen', 'g-no']),
      makeGrammarLesson('u-grammar-1', 'g3', 'Action & Direction', 'Marking objects with を and destinations or times with に', ['g-wo', 'g-ni']),
      makeGrammarLesson('u-grammar-1', 'g4', 'Where & How', 'Place and means with で; direction with へ', ['g-de', 'g-e']),
      makeGrammarLesson('u-grammar-1', 'g5', 'This, That & Here', 'これ・それ・あれ and ここ・そこ・あそこ', ['g-kore', 'g-koko']),
    ],
  },
  {
    id: 'u-grammar-2',
    title: 'Grammar Garden II',
    jp: 'ぶんぽうの にわ II',
    kanji: '文',
    description: 'Grow full, natural sentences with adjectives, existence, polite verb forms, and invitations.',
    color: 'plum',
    lessons: [
      makeGrammarLesson('u-grammar-2', 'g6', 'Painting with Adjectives', 'い-adjectives and な-adjectives', ['g-iadj', 'g-naadj']),
      makeGrammarLesson('u-grammar-2', 'g7', 'There Is, There Are', 'あります for things, います for living things', ['g-arimasu', 'g-imasu']),
      makeGrammarLesson('u-grammar-2', 'g8', 'Polite Verbs', 'Present & future with ます; negative with ません', ['g-masu', 'g-masen']),
      makeGrammarLesson('u-grammar-2', 'g9', 'Talking About Yesterday', 'Polite past ました and past negative ませんでした', ['g-mashita', 'g-masen-deshita']),
      makeGrammarLesson('u-grammar-2', 'g10', 'Let’s & Want To', 'Invitations with ましょう and desires with たいです', ['g-mashou', 'g-tai']),
    ],
  },
  {
    id: 'u-reading-1',
    title: 'Reading Ridge I',
    jp: 'よみものの おか I',
    kanji: '読',
    description: 'Put everything together in six short, satisfying passages: family, breakfast, your town, Sunday, a shop notice, and a friend.',
    color: 'teal',
    lessons: [
      makeReadingLesson('u-reading-1', 'r1', 'A Little About Me', 'Family & breakfast passages', ['r-family', 'r-breakfast']),
      makeReadingLesson('u-reading-1', 'r2', 'My Town', 'Town life & a Sunday outing', ['r-town', 'r-sunday']),
      makeReadingLesson('u-reading-1', 'r3', 'Signs & Friends', 'A shop notice & an introduction', ['r-department-store', 'r-friend']),
    ],
  },
  {
    id: 'u-grammar-3',
    title: 'Grammar Garden III',
    jp: 'ぶんぽうの にわ III',
    kanji: '文',
    description: 'Connect your ideas like a real speaker: requests, ongoing actions, likes, reasons, contrasts, and comparisons.',
    color: 'plum',
    lessons: [
      makeGrammarLesson('u-grammar-3', 'g11', 'Requests & Right Now', 'てください for requests; ています for ongoing actions', ['g-te-kudasai', 'g-te-imasu']),
      makeGrammarLesson('u-grammar-3', 'g12', 'Likes & Reasons', 'が すきです for likes; から for reasons and “from”', ['g-suki', 'g-kara']),
      makeGrammarLesson('u-grammar-3', 'g13', 'Contrast & Compare', 'が for “but”; より for comparisons', ['g-ga-kedo', 'g-yori']),
    ],
  },
  {
    id: 'u-reading-2',
    title: 'Reading Ridge II',
    jp: 'よみものの おか II',
    kanji: '読',
    description: 'Real-world Japanese: weather diaries, restaurant reviews, someone’s workday, a hotel notice, weekend plans, and dreams.',
    color: 'teal',
    lessons: [
      makeReadingLesson('u-reading-2', 'r4', 'Everyday Stories', 'A rainy day & a restaurant visit', ['r-rainy-day', 'r-restaurant']),
      makeReadingLesson('u-reading-2', 'r5', 'Work & Travel', 'Tanaka-san’s day & a hotel notice', ['r-tanaka', 'r-hotel']),
      makeReadingLesson('u-reading-2', 'r6', 'Plans & Dreams', 'A weekend invitation & a big dream', ['r-weekend-plan', 'r-dream']),
    ],
  },
];

export const LESSONS: Lesson[] = UNITS.flatMap((unit) => unit.lessons);

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((lesson) => [lesson.id, lesson]));

export const LESSON_INDEX: Record<string, number> = Object.fromEntries(LESSONS.map((lesson, index) => [lesson.id, index]));

export const UNIT_BY_ID: Record<string, Unit> = Object.fromEntries(UNITS.map((unit) => [unit.id, unit]));

export function lessonUnit(lesson: Lesson): Unit {
  return UNIT_BY_ID[lesson.unitId];
}
