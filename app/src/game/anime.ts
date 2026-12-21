import {
  ANIME_EPISODES,
  ANIME_EPISODE_BY_ID,
  ANIME_EPISODE_ORDER,
  ANIME_SRS_ITEM_BY_ID,
  type AnimeEpisode,
  type AnimeLevelId,
  type AnimeQuestion,
  type AnimeSeries,
} from '../data/anime';
import { mulberry32, shuffle } from './random';

/** XP awarded for every first-try correct practice answer (the episode bonus is extra). */
export const ANIME_XP_PER_CORRECT = 10;

export interface AnimeEpisodeProgress {
  completed: boolean;
  /** Best practice score in percent (first-try correct / total questions). */
  bestScore: number;
  attempts: number;
  lastCompletedAt: number | null;
}

export interface AnimeAnswerRecord {
  questionId: string;
  /** True when the question was answered correctly on the first attempt. */
  correct: boolean;
  /** Normalised response used to grade the question (option text, joined tiles, or "shadowed"). */
  response: string;
}

export interface AnimePrefs {
  furigana: boolean;
  english: boolean;
}

export interface AnimeResumeState extends AnimePrefs {
  episodeId: string;
  phase: 'study' | 'practice';
  /** Study phase: index of the line currently in focus. */
  lineIndex: number;
  /** Practice phase: index of the next unanswered question (= answers.length). */
  questionIndex: number;
  answers: AnimeAnswerRecord[];
  correct: number;
  wrong: number;
  earnedXp: number;
  startedAt: number;
  updatedAt: number;
}

export interface AnimeState {
  /** Episode whose full-screen player is open; null when browsing the Anime Lab. */
  openEpisodeId: string | null;
  /** In-progress episode snapshot (study or practice), resumed on reload / sign-in. */
  resume: AnimeResumeState | null;
  progress: Record<string, AnimeEpisodeProgress>;
  /** Last level tab browsed in the Anime Lab. */
  lastLevel: AnimeLevelId | null;
}

export function emptyAnimeState(): AnimeState {
  return { openEpisodeId: null, resume: null, progress: {}, lastLevel: null };
}

const LEVEL_IDS: readonly AnimeLevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

type Rec = Record<string, unknown>;

function isRec(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createAnimeResume(
  episodeId: string,
  now: number,
  options: Partial<AnimePrefs> & { phase?: 'study' | 'practice' } = {},
): AnimeResumeState | null {
  const episode = ANIME_EPISODE_BY_ID[episodeId];
  if (!episode) return null;
  return {
    episodeId,
    phase: options.phase === 'practice' ? 'practice' : 'study',
    lineIndex: 0,
    questionIndex: 0,
    answers: [],
    correct: 0,
    wrong: 0,
    earnedXp: 0,
    furigana: options.furigana ?? true,
    english: options.english ?? false,
    startedAt: now,
    updatedAt: now,
  };
}

/** Validates and normalises a persisted anime study/practice snapshot; null when unusable. */
export function sanitizeAnimeResume(raw: unknown, now: number): AnimeResumeState | null {
  if (!isRec(raw) || typeof raw.episodeId !== 'string') return null;
  const episode = ANIME_EPISODE_BY_ID[raw.episodeId];
  if (!episode) return null;
  const questionIds = new Set(episode.questions.map((question) => question.id));
  const answers: AnimeAnswerRecord[] = [];
  if (Array.isArray(raw.answers)) {
    for (const entry of raw.answers) {
      if (answers.length >= episode.questions.length) break;
      if (!isRec(entry) || typeof entry.questionId !== 'string') continue;
      if (!questionIds.has(entry.questionId)) continue;
      if (answers.some((existing) => existing.questionId === entry.questionId)) continue;
      answers.push({
        questionId: entry.questionId,
        correct: entry.correct === true,
        response: typeof entry.response === 'string' ? entry.response.slice(0, 400) : '',
      });
    }
  }
  const correct = answers.filter((answer) => answer.correct).length;
  const phase = raw.phase === 'practice' ? 'practice' : 'study';
  const questionIndex = Math.min(answers.length, episode.questions.length);
  return {
    episodeId: episode.id,
    phase: phase === 'practice' || answers.length >= episode.questions.length ? 'practice' : 'study',
    lineIndex: clamp(Math.floor(finiteNumber(raw.lineIndex, 0)), 0, Math.max(0, episode.lines.length - 1)),
    questionIndex,
    answers,
    correct,
    wrong: answers.length - correct,
    earnedXp: Math.max(0, finiteNumber(raw.earnedXp, 0)),
    furigana: typeof raw.furigana === 'boolean' ? raw.furigana : true,
    english: typeof raw.english === 'boolean' ? raw.english : false,
    startedAt: finiteNumber(raw.startedAt, now),
    updatedAt: finiteNumber(raw.updatedAt, now),
  };
}

/** Sanitises the anime slice; missing fields from older saves become empty defaults. */
export function sanitizeAnimeState(raw: unknown, now: number): AnimeState {
  const base = emptyAnimeState();
  if (!isRec(raw)) return base;

  const progress: Record<string, AnimeEpisodeProgress> = {};
  if (isRec(raw.progress)) {
    for (const [episodeId, value] of Object.entries(raw.progress)) {
      if (!ANIME_EPISODE_BY_ID[episodeId] || !isRec(value)) continue;
      progress[episodeId] = {
        completed: value.completed === true,
        bestScore: clamp(Math.round(finiteNumber(value.bestScore, 0)), 0, 100),
        attempts: Math.max(0, Math.floor(finiteNumber(value.attempts, 0))),
        lastCompletedAt: typeof value.lastCompletedAt === 'number' ? value.lastCompletedAt : null,
      };
    }
  }

  const resume = sanitizeAnimeResume(raw.resume, now);
  const openEpisodeId =
    typeof raw.openEpisodeId === 'string' && ANIME_EPISODE_BY_ID[raw.openEpisodeId] ? raw.openEpisodeId : null;
  const lastLevel =
    typeof raw.lastLevel === 'string' && (LEVEL_IDS as readonly string[]).includes(raw.lastLevel)
      ? (raw.lastLevel as AnimeLevelId)
      : null;

  return { openEpisodeId, resume, progress, lastLevel };
}

/* ------------------------------------------------------------------ */
/* Grading, deterministic option order and bank tiles                  */
/* ------------------------------------------------------------------ */

export function hashString(value: string): number {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
  }
  return hash >>> 0;
}

export function isChoiceQuestion(question: AnimeQuestion): question is Extract<
  AnimeQuestion,
  { kind: 'listening' | 'translation' | 'fill' | 'recall' }
> {
  return question.kind === 'listening' || question.kind === 'translation' || question.kind === 'fill' || question.kind === 'recall';
}

/** The response that counts as correct for a question (option text, joined tiles, or "shadowed"). */
export function expectedResponse(question: AnimeQuestion): string {
  if (question.kind === 'order') return question.tokens.join('');
  if (question.kind === 'shadow') return 'shadowed';
  return question.answer;
}

export function isCorrectResponse(question: AnimeQuestion, response: string): boolean {
  return response === expectedResponse(question);
}

/** Deterministic display order for multiple-choice options (so the authored answer isn't always first). */
export function displayOptions(question: Extract<AnimeQuestion, { options: string[] }>): string[] {
  const rng = mulberry32(hashString(`${question.id}:options`));
  const shuffled = shuffle(question.options, rng);
  // Guarantee the authored answer never sits first, even if the shuffle happened to leave it there.
  if (shuffled.length > 1 && shuffled[0] === question.answer) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

export interface OrderTile {
  key: string;
  text: string;
}

/** Deterministic bank of tiles for a sentence-order question: correct tokens plus distractors, shuffled. */
export function orderBank(question: Extract<AnimeQuestion, { kind: 'order' }>): OrderTile[] {
  const rawTiles: OrderTile[] = [...question.tokens, ...question.extras].map((text, index) => ({
    key: `${question.id}-t${index}`,
    text,
  }));
  const rng = mulberry32(hashString(`${question.id}:bank`));
  const shuffled = shuffle(rawTiles, rng);
  // Never start with the exact authored first token so the answer isn't pre-solved.
  if (shuffled.length > 1 && shuffled[0].text === question.tokens[0] && question.tokens.length > 1) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  return shuffled;
}

/* ------------------------------------------------------------------ */
/* SRS + progress helpers                                              */
/* ------------------------------------------------------------------ */

/** SRS credits for every vocab and grammar item in an episode, derived from first-try answers. */
export function animeCompletionSrs(
  episode: AnimeEpisode,
  answers: AnimeAnswerRecord[],
): { itemId: string; correct: boolean }[] {
  const correctness = new Map(answers.map((answer) => [answer.questionId, answer.correct]));
  const linked = new Map<string, boolean[]>();
  for (const question of episode.questions) {
    if (!question.srsItemId) continue;
    const ok = correctness.get(question.id) === true;
    const list = linked.get(question.srsItemId) ?? [];
    list.push(ok);
    linked.set(question.srsItemId, list);
  }
  const entries: { itemId: string; correct: boolean }[] = [];
  for (const item of [...episode.vocab, ...episode.grammar]) {
    if (!ANIME_SRS_ITEM_BY_ID[item.id]) continue;
    const results = linked.get(item.id);
    entries.push({ itemId: item.id, correct: results ? results.every(Boolean) : true });
  }
  return entries;
}

export function animeScorePercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return clamp(Math.round((correct / total) * 100), 0, 100);
}

export function animeEpisodeXp(episode: AnimeEpisode, correct: number, firstCompletion: boolean): number {
  return Math.max(0, correct) * ANIME_XP_PER_CORRECT + (firstCompletion ? episode.xpBonus : 0);
}

export interface AnimeSeriesStats {
  completed: number;
  total: number;
  percent: number;
  /** Highest practice score across the series' episodes. */
  bestScore: number;
}

export function animeSeriesStats(anime: AnimeState, series: AnimeSeries): AnimeSeriesStats {
  const total = series.episodes.length;
  let completed = 0;
  let bestScore = 0;
  for (const episode of series.episodes) {
    const progress = anime.progress[episode.id];
    if (progress?.completed) completed += 1;
    if (progress) bestScore = Math.max(bestScore, progress.bestScore);
  }
  return { completed, total, percent: total > 0 ? Math.round((completed / total) * 100) : 0, bestScore };
}

export function animeOverallStats(anime: AnimeState): { completed: number; total: number; percent: number } {
  const total = ANIME_EPISODES.length;
  const completed = ANIME_EPISODES.filter((episode) => anime.progress[episode.id]?.completed).length;
  return { completed, total, percent: total > 0 ? Math.round((completed / total) * 100) : 0 };
}

/** Next episode in course order, or null at the very end. */
export function nextAnimeEpisode(episodeId: string): AnimeEpisode | null {
  const index = ANIME_EPISODE_ORDER.indexOf(episodeId);
  if (index < 0 || index >= ANIME_EPISODE_ORDER.length - 1) return null;
  return ANIME_EPISODE_BY_ID[ANIME_EPISODE_ORDER[index + 1]] ?? null;
}

/** The first unfinished episode in course order (or the first episode if everything is done). */
export function recommendedAnimeEpisode(anime: AnimeState): AnimeEpisode {
  for (const episode of ANIME_EPISODES) {
    if (!anime.progress[episode.id]?.completed) return episode;
  }
  return ANIME_EPISODES[0];
}

/** Short label describing where a saved study/practice snapshot will resume. */
export function animeResumeLabel(resume: AnimeResumeState): string {
  const episode = ANIME_EPISODE_BY_ID[resume.episodeId];
  if (!episode) return 'In progress';
  if (resume.phase === 'study') {
    return `Story · line ${Math.min(episode.lines.length, resume.lineIndex + 1)} of ${episode.lines.length}`;
  }
  return `Practice · question ${Math.min(episode.questions.length, resume.answers.length + 1)} of ${episode.questions.length}`;
}
