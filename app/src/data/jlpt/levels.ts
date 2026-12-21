import type { UnitColor } from '../types';
import type { JlptLevelId, JlptSkill } from './types';

export interface JlptLevelMeta {
  id: JlptLevelId;
  order: number;
  title: string;
  jp: string;
  englishTitle: string;
  kanjiLabel: string;
  color: UnitColor;
  blurb: string;
  canDo: string[];
  focus: string[];
}

export const JLPT_LEVEL_IDS: JlptLevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

/**
 * Difficulty descriptors. These are original, JLPT-inspired summaries — not the
 * official JLPT test guide and not a guarantee of exam readiness.
 */
export const JLPT_LEVEL_META: JlptLevelMeta[] = [
  {
    id: 'N5',
    order: 1,
    title: 'First Steps',
    jp: '入門',
    englishTitle: 'Introductory',
    kanjiLabel: '入門',
    color: 'matcha',
    blurb: 'Simple everyday Japanese: greetings, daily routines, classroom and home basics, short notices written in plain forms.',
    canDo: [
      'Read short, simple sentences about daily life with furigana support.',
      'Write core kanji and complete basic particle and verb sentences.',
      'Catch key words and short phrases spoken slowly and clearly.',
      'Shadow greetings and simple self-introductions with natural rhythm.',
    ],
    focus: ['Basic particles は・を・に・で', 'First 8 kanji (日 月 火 水 木 金 土 山)', 'Everyday verbs in ます form', 'Concrete, everyday vocabulary'],
  },
  {
    id: 'N4',
    order: 2,
    title: 'Everyday Life',
    jp: '初級',
    englishTitle: 'Elementary',
    kanjiLabel: '初級',
    color: 'teal',
    blurb: 'Daily-life Japanese: plans, errands, travel, part-time work, and short connected texts such as emails and notices with reasons.',
    canDo: [
      'Follow short emails and notices that give times, conditions and simple reasons.',
      'Write about experiences and plans using たことがある, ながら and ておく.',
      'Understand short dialogues about plans, directions and everyday errands.',
      'Give short explanations and shadow polite conversational phrases.',
    ],
    focus: ['〜たことがある・〜ながら・〜ておく', 'Explanatory ので and 〜かもしれません', 'Everyday verbs in kanji', 'Short notices and emails'],
  },
  {
    id: 'N3',
    order: 3,
    title: 'Connected Ideas',
    jp: '中級',
    englishTitle: 'Intermediate',
    kanjiLabel: '中級',
    color: 'indigo',
    blurb: 'Intermediate Japanese: connected paragraphs about study, work and community, where you infer meaning from context and follow longer spoken exchanges.',
    canDo: [
      'Read connected passages about work, study and community and find the main idea.',
      'Infer the writer’s view and guess vocabulary meaning from context.',
      'Use ようにする, ようになる, はずだ and らしい in your own sentences.',
      'Follow dialogues with implied requests and short announcements at natural speed.',
    ],
    focus: ['〜ようにする・〜ようになる', '〜はずだ・〜らしい・〜ても', 'Abstract work, study and society words', 'Inference in connected text'],
  },
  {
    id: 'N2',
    order: 4,
    title: 'Work & Society',
    jp: '中上級',
    englishTitle: 'Upper-Intermediate',
    kanjiLabel: '中上級',
    color: 'plum',
    blurb: 'Upper-intermediate Japanese: editorials and workplace texts on social issues, with abstract vocabulary, complex connectors and an author’s stance to read between the lines.',
    canDo: [
      'Read opinion pieces about work, technology and society and identify the author’s stance.',
      'Use 〜ざるを得ない, 〜に違いない and 〜にもかかわらず in argument.',
      'Understand business dialogue where the real request is implied.',
      'Shadow longer, carefully structured opinions and formal exchanges.',
    ],
    focus: ['〜ざるを得ない・〜に違いない', '〜にもかかわらず・〜どころではない', 'Abstract nouns and formal verbs', 'Editorials and workplace texts'],
  },
  {
    id: 'N1',
    order: 5,
    title: 'Nuance & Depth',
    jp: '上級',
    englishTitle: 'Advanced',
    kanjiLabel: '上級',
    color: 'vermilion',
    blurb: 'Advanced Japanese: dense essays and commentary with idioms, literary grammar and subtle authorial nuance, where what is left unsaid matters as much as the text.',
    canDo: [
      'Read dense essays and understand implied criticism, concession and emphasis.',
      'Parse literary grammar such as 〜んがために, 〜たりとも and 〜まじき.',
      'Follow lectures and discussion where speakers hedge, concede and imply.',
      'Shadow formal opinions with attention to pace, phrasing and tone.',
    ],
    focus: ['〜を余儀なくされる・〜かねる', '〜んがために・〜たりとも・〜まじき', 'Nuanced idioms and formal compounds', 'Dense passages and subtle comprehension'],
  },
];

export const JLPT_LEVEL_BY_ID: Record<JlptLevelId, JlptLevelMeta> = Object.fromEntries(
  JLPT_LEVEL_META.map((meta) => [meta.id, meta]),
) as Record<JlptLevelId, JlptLevelMeta>;

export interface JlptSkillMeta {
  id: JlptSkill;
  kanji: string;
  label: string;
  jp: string;
  english: string;
  description: string;
}

export const JLPT_SKILLS: JlptSkill[] = ['reading', 'writing', 'listening', 'speaking'];

export const JLPT_SKILL_META: Record<JlptSkill, JlptSkillMeta> = {
  reading: {
    id: 'reading',
    kanji: '読',
    label: 'Reading',
    jp: '読む',
    english: 'Read',
    description: 'Graded passages with furigana, English toggle and comprehension questions (main idea, detail, inference, vocabulary in context).',
  },
  writing: {
    id: 'writing',
    kanji: '書',
    label: 'Writing',
    jp: '書く',
    english: 'Write',
    description: 'Typed Japanese answers, kanji and word choice, grammar fill and sentence-building tiles with fair alternate answers.',
  },
  listening: {
    id: 'listening',
    kanji: '聴',
    label: 'Listening',
    jp: '聴く',
    english: 'Listen',
    description: 'Audio-first words, phrases, dialogues and short passages. Replay freely; transcript and translation appear after answering.',
  },
  speaking: {
    id: 'speaking',
    kanji: '話',
    label: 'Speaking',
    jp: '話す',
    english: 'Speak',
    description: 'Shadow a model clip, record yourself to compare, then rate yourself. Audio stays on this device. Added beyond the official JLPT.',
  },
};
