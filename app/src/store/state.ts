import { ALL_ITEMS, LESSONS } from '../data';
import { ANIME_EPISODE_BY_ID, ANIME_LEVEL_IDS, ANIME_SRS_ITEM_BY_ID, ANIME_SRS_ITEMS, type AnimeLevelId } from '../data/anime';
import { JLPT_ITEMS, JLPT_LEVEL_IDS, JLPT_LESSONS, type JlptLevelId } from '../data/jlpt';
import {
  createAnimeResume,
  emptyAnimeState,
  sanitizeAnimeState,
  type AnimeEpisodeProgress,
  type AnimeResumeState,
  type AnimeState,
} from '../game/anime';
import { dateKey } from '../game/dates';
import { DAY_MS, DAILY_GOALS, HEARTS_PER_SESSION, intervalForMastery, MAX_MASTERY, XP_LESSON_BONUS } from '../game/mastery';
import { sanitizePersistedSession, type PersistedSession } from '../game/sessionResume';

export type { AnimeEpisodeProgress, AnimeResumeState, AnimeState };

export const STORAGE_KEY = 'nihongo-quest:v1';
export const STATE_VERSION = 1 as const;
export const DEFAULT_DAILY_GOAL = 80;

export type AppScreen = 'learn' | 'jlpt' | 'review' | 'dojo' | 'anime' | 'progress';

export interface ItemProgress {
  mastery: number;
  dueAt: number;
  intervalDays: number;
  seen: number;
  correct: number;
  wrong: number;
  firstSeenAt: number;
  lastSeenAt: number;
  lastCorrectAt: number | null;
  lastWrongAt: number | null;
}

export interface LessonProgress {
  completed: boolean;
  bestAccuracy: number;
  attempts: number;
  lastCompletedAt: number | null;
}

export interface DayRecord {
  xp: number;
  goal: number;
}

export interface ArcadeStats {
  blitzBest: number;
  blitzPlays: number;
  pairsBest: number;
  pairsPlays: number;
}

export interface JlptState {
  /** Last level the learner browsed on the Levels page; null until they pick one. */
  lastLevel: JlptLevelId | null;
}

export interface AppState {
  version: typeof STATE_VERSION;
  onboarded: boolean;
  dailyGoal: number;
  sfx: boolean;
  /** Automatically pronounce vocabulary words and revealed Japanese answers. Defaults to true. */
  autoSpeak: boolean;
  xp: number;
  items: Record<string, ItemProgress>;
  lessons: Record<string, LessonProgress>;
  daily: Record<string, DayRecord>;
  arcade: ArcadeStats;
  reviewSessions: number;
  createdAt: number;
  /** Level-tracker state (which JLPT-style level tab was open). Progress itself lives in items/lessons. */
  jlpt: JlptState;
  /** Anime Lab: episode progress, the study/practice resume snapshot and the open player. */
  anime: AnimeState;
  /** Last screen the learner was on, so a reload or sign-in resumes there. */
  screen: AppScreen;
  /** True while the in-progress session should be shown (auto-resume on load/sign-in). */
  sessionOpen: boolean;
  /** Snapshot of the in-progress session, if any. Null once it is finished or discarded. */
  activeSession: PersistedSession | null;
}

export type Action =
  | { type: 'COMPLETE_ONBOARDING'; goal: number; now: number }
  | { type: 'SET_DAILY_GOAL'; goal: number; now: number }
  | { type: 'TOGGLE_SFX' }
  | { type: 'TOGGLE_AUTO_SPEAK' }
  | { type: 'RECORD_ANSWER'; itemId: string; correct: boolean; xp: number; applySrs: boolean; now: number }
  | { type: 'ADD_XP'; amount: number; now: number }
  | { type: 'COMPLETE_LESSON'; lessonId: string; accuracy: number; now: number }
  | { type: 'RECORD_REVIEW' }
  | { type: 'FINISH_ARCADE'; game: 'blitz' | 'pairs'; score: number; xp: number; now: number }
  | { type: 'SET_SCREEN'; screen: AppScreen }
  | { type: 'SET_JLPT_LEVEL'; level: JlptLevelId }
  | { type: 'SET_ANIME_LEVEL'; level: AnimeLevelId }
  | { type: 'ANIME_OPEN_EPISODE'; episodeId: string; now: number }
  | { type: 'ANIME_UPDATE_RESUME'; resume: AnimeResumeState }
  | { type: 'ANIME_CLOSE_EPISODE' }
  | { type: 'ANIME_DISCARD_RESUME' }
  | {
      type: 'ANIME_COMPLETE_EPISODE';
      episodeId: string;
      score: number;
      xp: number;
      srs: { itemId: string; correct: boolean }[];
      now: number;
    }
  | { type: 'START_SESSION'; session: PersistedSession }
  | { type: 'UPDATE_SESSION'; session: PersistedSession }
  | { type: 'PAUSE_SESSION'; screen: AppScreen }
  | { type: 'CLEAR_SESSION' }
  | { type: 'RESET'; now: number };

export function createDefaultState(now: number): AppState {
  return {
    version: STATE_VERSION,
    onboarded: false,
    dailyGoal: DEFAULT_DAILY_GOAL,
    sfx: true,
    autoSpeak: true,
    xp: 0,
    items: {},
    lessons: {},
    daily: {},
    arcade: { blitzBest: 0, blitzPlays: 0, pairsBest: 0, pairsPlays: 0 },
    reviewSessions: 0,
    createdAt: now,
    jlpt: { lastLevel: null },
    anime: emptyAnimeState(),
    screen: 'learn',
    sessionOpen: false,
    activeSession: null,
  };
}

function newItemProgress(now: number): ItemProgress {
  return {
    mastery: 0,
    dueAt: now,
    intervalDays: 0,
    seen: 0,
    correct: 0,
    wrong: 0,
    firstSeenAt: now,
    lastSeenAt: now,
    lastCorrectAt: null,
    lastWrongAt: null,
  };
}

function addXp(state: AppState, amount: number, now: number): AppState {
  if (amount <= 0) return state;
  const key = dateKey(now);
  const existing = state.daily[key];
  const day: DayRecord = existing
    ? { xp: existing.xp + amount, goal: existing.goal }
    : { xp: amount, goal: state.dailyGoal };
  return { ...state, xp: state.xp + amount, daily: { ...state.daily, [key]: day } };
}

function validGoal(goal: number): boolean {
  return DAILY_GOALS.some((option) => option.xp === goal);
}

/** Applies one SRS answer to the item map (same mastery ladder as Smart Review). */
function applySrsAnswer(
  items: Record<string, ItemProgress>,
  itemId: string,
  correct: boolean,
  now: number,
): Record<string, ItemProgress> {
  const prev = items[itemId] ?? newItemProgress(now);
  let next: ItemProgress;
  if (correct) {
    const mastery = Math.min(MAX_MASTERY, prev.mastery + 1);
    const intervalDays = intervalForMastery(mastery);
    next = {
      ...prev,
      mastery,
      intervalDays,
      dueAt: now + intervalDays * DAY_MS,
      seen: prev.seen + 1,
      correct: prev.correct + 1,
      lastSeenAt: now,
      lastCorrectAt: now,
    };
  } else {
    const mastery = Math.max(0, prev.mastery - 1);
    next = {
      ...prev,
      mastery,
      intervalDays: 0,
      dueAt: now,
      seen: prev.seen + 1,
      wrong: prev.wrong + 1,
      lastSeenAt: now,
      lastWrongAt: now,
    };
  }
  return { ...items, [itemId]: next };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'COMPLETE_ONBOARDING': {
      const goal = validGoal(action.goal) ? action.goal : DEFAULT_DAILY_GOAL;
      const today = dateKey(action.now);
      const existing = state.daily[today];
      return {
        ...state,
        onboarded: true,
        dailyGoal: goal,
        daily: existing ? { ...state.daily, [today]: { ...existing, goal } } : state.daily,
      };
    }
    case 'SET_DAILY_GOAL': {
      if (!validGoal(action.goal)) return state;
      const today = dateKey(action.now);
      const existing = state.daily[today];
      return {
        ...state,
        dailyGoal: action.goal,
        daily: existing ? { ...state.daily, [today]: { ...existing, goal: action.goal } } : state.daily,
      };
    }
    case 'TOGGLE_SFX':
      return { ...state, sfx: !state.sfx };
    case 'TOGGLE_AUTO_SPEAK':
      return { ...state, autoSpeak: !state.autoSpeak };
    case 'ADD_XP':
      return addXp(state, action.amount, action.now);
    case 'RECORD_ANSWER': {
      let nextState = state;
      if (action.applySrs) {
        nextState = { ...state, items: applySrsAnswer(state.items, action.itemId, action.correct, action.now) };
      }
      return action.correct ? addXp(nextState, action.xp, action.now) : nextState;
    }
    case 'COMPLETE_LESSON': {
      const prev = state.lessons[action.lessonId];
      const firstCompletion = !prev?.completed;
      const accuracy = Math.max(0, Math.min(100, Math.round(action.accuracy)));
      const lessonNext: LessonProgress = {
        completed: true,
        bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
        attempts: (prev?.attempts ?? 0) + 1,
        lastCompletedAt: action.now,
      };
      const withLesson = {
        ...state,
        lessons: { ...state.lessons, [action.lessonId]: lessonNext },
      };
      return firstCompletion ? addXp(withLesson, XP_LESSON_BONUS, action.now) : withLesson;
    }
    case 'RECORD_REVIEW':
      return { ...state, reviewSessions: state.reviewSessions + 1 };
    case 'FINISH_ARCADE': {
      const arcade = { ...state.arcade };
      if (action.game === 'blitz') {
        arcade.blitzBest = Math.max(arcade.blitzBest, Math.max(0, Math.floor(action.score)));
        arcade.blitzPlays += 1;
      } else {
        arcade.pairsBest = Math.max(arcade.pairsBest, Math.max(0, Math.floor(action.score)));
        arcade.pairsPlays += 1;
      }
      return addXp({ ...state, arcade }, Math.max(0, Math.floor(action.xp)), action.now);
    }
    case 'SET_SCREEN':
      return state.screen === action.screen ? state : { ...state, screen: action.screen };
    case 'SET_JLPT_LEVEL': {
      if (!JLPT_LEVEL_IDS.includes(action.level) || state.jlpt.lastLevel === action.level) return state;
      return { ...state, jlpt: { ...state.jlpt, lastLevel: action.level } };
    }
    case 'SET_ANIME_LEVEL': {
      if (!ANIME_LEVEL_IDS.includes(action.level) || state.anime.lastLevel === action.level) return state;
      return { ...state, anime: { ...state.anime, lastLevel: action.level } };
    }
    case 'ANIME_OPEN_EPISODE': {
      const episode = ANIME_EPISODE_BY_ID[action.episodeId];
      if (!episode) return state;
      // Re-opening the same episode keeps its snapshot; a different episode starts fresh,
      // carrying over the furigana / English display preferences.
      const resume =
        state.anime.resume && state.anime.resume.episodeId === episode.id
          ? state.anime.resume
          : createAnimeResume(episode.id, action.now, {
              furigana: state.anime.resume?.furigana ?? true,
              english: state.anime.resume?.english ?? false,
            });
      if (!resume) return state;
      return {
        ...state,
        screen: 'anime',
        anime: { ...state.anime, openEpisodeId: episode.id, resume, lastLevel: episode.level },
      };
    }
    case 'ANIME_UPDATE_RESUME': {
      if (!ANIME_EPISODE_BY_ID[action.resume.episodeId]) return state;
      return { ...state, anime: { ...state.anime, resume: action.resume } };
    }
    case 'ANIME_CLOSE_EPISODE': {
      if (state.anime.openEpisodeId === null) return state;
      return { ...state, anime: { ...state.anime, openEpisodeId: null } };
    }
    case 'ANIME_DISCARD_RESUME': {
      if (!state.anime.resume && state.anime.openEpisodeId === null) return state;
      return { ...state, anime: { ...state.anime, openEpisodeId: null, resume: null } };
    }
    case 'ANIME_COMPLETE_EPISODE': {
      const episode = ANIME_EPISODE_BY_ID[action.episodeId];
      if (!episode) return state;
      const prev = state.anime.progress[episode.id];
      const score = Math.max(0, Math.min(100, Math.round(action.score)));
      const episodeProgress: AnimeEpisodeProgress = {
        completed: true,
        bestScore: Math.max(prev?.bestScore ?? 0, score),
        attempts: (prev?.attempts ?? 0) + 1,
        lastCompletedAt: action.now,
      };
      let items = state.items;
      for (const entry of action.srs) {
        if (!ANIME_SRS_ITEM_BY_ID[entry.itemId]) continue;
        items = applySrsAnswer(items, entry.itemId, entry.correct, action.now);
      }
      const next: AppState = {
        ...state,
        items,
        anime: {
          ...state.anime,
          openEpisodeId: null,
          resume: null,
          lastLevel: episode.level,
          progress: { ...state.anime.progress, [episode.id]: episodeProgress },
        },
      };
      return addXp(next, Math.max(0, Math.floor(action.xp)), action.now);
    }
    case 'START_SESSION':
      return { ...state, activeSession: action.session, sessionOpen: true };
    case 'UPDATE_SESSION':
      return { ...state, activeSession: action.session };
    case 'PAUSE_SESSION':
      return { ...state, sessionOpen: false, screen: action.screen };
    case 'CLEAR_SESSION':
      if (!state.activeSession && !state.sessionOpen) return state;
      return { ...state, activeSession: null, sessionOpen: false };
    case 'RESET':
      return createDefaultState(action.now);
    default:
      return state;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function sanitizeState(raw: unknown, now: number): AppState {
  const base = createDefaultState(now);
  if (!isRecord(raw) || raw.version !== STATE_VERSION) return base;

  const knownItems = new Set([
    ...ALL_ITEMS.map((item) => item.id),
    ...JLPT_ITEMS.map((item) => item.id),
    ...ANIME_SRS_ITEMS.map((item) => item.id),
  ]);
  const knownLessons = new Set([...LESSONS.map((lesson) => lesson.id), ...JLPT_LESSONS.map((lesson) => lesson.id)]);

  const items: Record<string, ItemProgress> = {};
  if (isRecord(raw.items)) {
    for (const [id, value] of Object.entries(raw.items)) {
      if (!knownItems.has(id) || !isRecord(value)) continue;
      items[id] = {
        mastery: Math.max(0, Math.min(MAX_MASTERY, Math.floor(finiteNumber(value.mastery)))),
        dueAt: finiteNumber(value.dueAt, now),
        intervalDays: Math.max(0, finiteNumber(value.intervalDays)),
        seen: Math.max(0, Math.floor(finiteNumber(value.seen))),
        correct: Math.max(0, Math.floor(finiteNumber(value.correct))),
        wrong: Math.max(0, Math.floor(finiteNumber(value.wrong))),
        firstSeenAt: finiteNumber(value.firstSeenAt, now),
        lastSeenAt: finiteNumber(value.lastSeenAt, now),
        lastCorrectAt: typeof value.lastCorrectAt === 'number' ? value.lastCorrectAt : null,
        lastWrongAt: typeof value.lastWrongAt === 'number' ? value.lastWrongAt : null,
      };
    }
  }

  const lessons: Record<string, LessonProgress> = {};
  if (isRecord(raw.lessons)) {
    for (const [id, value] of Object.entries(raw.lessons)) {
      if (!knownLessons.has(id) || !isRecord(value)) continue;
      lessons[id] = {
        completed: value.completed === true,
        bestAccuracy: Math.max(0, Math.min(100, finiteNumber(value.bestAccuracy))),
        attempts: Math.max(0, Math.floor(finiteNumber(value.attempts))),
        lastCompletedAt: typeof value.lastCompletedAt === 'number' ? value.lastCompletedAt : null,
      };
    }
  }

  const daily: Record<string, DayRecord> = {};
  if (isRecord(raw.daily)) {
    for (const [key, value] of Object.entries(raw.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isRecord(value)) continue;
      daily[key] = {
        xp: Math.max(0, finiteNumber(value.xp)),
        goal: Math.max(1, finiteNumber(value.goal, DEFAULT_DAILY_GOAL)),
      };
    }
  }

  const rawArcade = isRecord(raw.arcade) ? raw.arcade : {};
  const arcade: ArcadeStats = {
    blitzBest: Math.max(0, finiteNumber(rawArcade.blitzBest)),
    blitzPlays: Math.max(0, Math.floor(finiteNumber(rawArcade.blitzPlays))),
    pairsBest: Math.max(0, finiteNumber(rawArcade.pairsBest)),
    pairsPlays: Math.max(0, Math.floor(finiteNumber(rawArcade.pairsPlays))),
  };

  // Preserve existing progress; old saves without resume fields load as the Learn screen.
  const screen: AppScreen =
    raw.screen === 'learn' ||
    raw.screen === 'jlpt' ||
    raw.screen === 'review' ||
    raw.screen === 'dojo' ||
    raw.screen === 'anime' ||
    raw.screen === 'progress'
      ? raw.screen
      : 'learn';
  const rawJlpt = isRecord(raw.jlpt) ? raw.jlpt : {};
  const lastLevel =
    typeof rawJlpt.lastLevel === 'string' && (JLPT_LEVEL_IDS as readonly string[]).includes(rawJlpt.lastLevel)
      ? (rawJlpt.lastLevel as JlptLevelId)
      : null;
  const activeSession = sanitizePersistedSession(raw.activeSession, now);
  const sessionOpen = raw.sessionOpen === true && activeSession !== null;
  // Older saves have no anime slice: default it without touching existing data.
  const anime = sanitizeAnimeState(raw.anime, now);

  return {
    version: STATE_VERSION,
    onboarded: raw.onboarded === true,
    dailyGoal: validGoal(finiteNumber(raw.dailyGoal)) ? finiteNumber(raw.dailyGoal) : DEFAULT_DAILY_GOAL,
    sfx: typeof raw.sfx === 'boolean' ? raw.sfx : true,
    autoSpeak: typeof raw.autoSpeak === 'boolean' ? raw.autoSpeak : true,
    xp: Math.max(0, finiteNumber(raw.xp)),
    items,
    lessons,
    daily,
    arcade,
    reviewSessions: Math.max(0, Math.floor(finiteNumber(raw.reviewSessions))),
    createdAt: finiteNumber(raw.createdAt, now),
    jlpt: { lastLevel },
    anime,
    screen,
    sessionOpen,
    activeSession,
  };
}

/** Loads state stored under a specific key; returns null when missing or unreadable. */
export function loadStateFromKey(storage: Storage | null | undefined, key: string, now: number): AppState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw), now);
  } catch {
    return null;
  }
}

export function loadState(storage: Storage | null | undefined, now: number): AppState {
  return loadStateFromKey(storage, STORAGE_KEY, now) ?? createDefaultState(now);
}

export function saveStateToKey(storage: Storage | null | undefined, key: string, state: AppState): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage may be unavailable (private mode or quota); the app still works for this session.
  }
}

export function saveState(storage: Storage | null | undefined, state: AppState): void {
  saveStateToKey(storage, STORAGE_KEY, state);
}

export function makeItemProgress(now: number, overrides: Partial<ItemProgress> = {}): ItemProgress {
  return { ...newItemProgress(now), ...overrides };
}

export const SESSION_HEARTS = HEARTS_PER_SESSION;
