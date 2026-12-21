import {
  JLPT_LEVEL_IDS,
  JLPT_LESSONS,
  JLPT_LESSON_BY_ID,
  JLPT_PASSAGE_BY_ID,
  JLPT_SKILLS,
  jlptLessonsFor,
  type JlptLevelId,
  type JlptLesson,
  type JlptSkill,
} from '../data/jlpt';
import { MAX_MASTERY } from './mastery';
import type { AppState } from '../store/state';

/** Tracked item ids that a JLPT lesson touches (used for per-skill mastery roll-ups). */
export function jlptLessonItemIds(lesson: JlptLesson): string[] {
  if (lesson.skill === 'reading') return [...lesson.passageIds];
  return Array.from(new Set([...lesson.vocabIds, ...lesson.kanjiIds, ...lesson.grammarIds]));
}

export function jlptLessonItemIdsById(lessonId: string): string[] {
  const lesson = JLPT_LESSON_BY_ID[lessonId];
  return lesson ? jlptLessonItemIds(lesson) : [];
}

/** How many questions/drills a JLPT lesson contains (without building a session). */
export function jlptLessonQuestionCount(lesson: JlptLesson): number {
  switch (lesson.skill) {
    case 'reading':
      return lesson.passageIds.reduce((sum, id) => {
        const passage = JLPT_PASSAGE_BY_ID[id];
        return sum + (passage ? passage.questions.length : 0);
      }, 0);
    case 'writing':
      return lesson.drills.length;
    case 'listening':
    case 'speaking':
      return lesson.items.length;
  }
}

export interface JlptSkillProgress {
  skill: JlptSkill;
  lessons: JlptLesson[];
  lessonsTotal: number;
  lessonsDone: number;
  itemsTotal: number;
  itemsSeen: number;
  itemsMastered: number;
  /** Average mastery across the skill's items, 0–100 (mastery points ÷ maximum). */
  masteryPercent: number;
  /** Combined progress for the skill card, 0–100. */
  percent: number;
}

function skillProgressFor(state: AppState, skill: JlptSkill, lessons: JlptLesson[]): JlptSkillProgress {
  const itemIds = new Set<string>();
  for (const lesson of lessons) {
    for (const id of jlptLessonItemIds(lesson)) itemIds.add(id);
  }
  let seen = 0;
  let mastered = 0;
  let masteryPoints = 0;
  for (const id of itemIds) {
    const progress = state.items[id];
    if (!progress) continue;
    seen += 1;
    masteryPoints += progress.mastery;
    if (progress.mastery >= MAX_MASTERY) mastered += 1;
  }
  const lessonsTotal = lessons.length;
  const lessonsDone = lessons.filter((lesson) => state.lessons[lesson.id]?.completed === true).length;
  const itemsTotal = itemIds.size;
  const masteryPercent = itemsTotal > 0 ? Math.round((100 * masteryPoints) / (MAX_MASTERY * itemsTotal)) : 0;
  const lessonRatio = lessonsTotal > 0 ? lessonsDone / lessonsTotal : 0;
  const itemRatio = itemsTotal > 0 ? masteryPoints / (MAX_MASTERY * itemsTotal) : 0;
  const percent = Math.round(100 * (0.5 * lessonRatio + 0.5 * itemRatio));
  return {
    skill,
    lessons,
    lessonsTotal,
    lessonsDone,
    itemsTotal,
    itemsSeen: seen,
    itemsMastered: mastered,
    masteryPercent,
    percent,
  };
}

export function jlptSkillProgress(state: AppState, level: JlptLevelId, skill: JlptSkill): JlptSkillProgress {
  return skillProgressFor(state, skill, jlptLessonsFor(level, skill));
}

export interface JlptLevelProgress {
  level: JlptLevelId;
  lessonsTotal: number;
  lessonsDone: number;
  itemsTotal: number;
  itemsSeen: number;
  itemsMastered: number;
  percent: number;
  complete: boolean;
  skills: Record<JlptSkill, JlptSkillProgress>;
}

export function jlptLevelProgress(state: AppState, level: JlptLevelId): JlptLevelProgress {
  const skills = Object.fromEntries(
    JLPT_SKILLS.map((skill) => [skill, jlptSkillProgress(state, level, skill)]),
  ) as Record<JlptSkill, JlptSkillProgress>;
  const lessons = JLPT_LESSONS.filter((lesson) => lesson.level === level);
  const lessonsTotal = lessons.length;
  const lessonsDone = lessons.filter((lesson) => state.lessons[lesson.id]?.completed === true).length;
  const itemsTotal = skills.reading.itemsTotal + skills.writing.itemsTotal + skills.listening.itemsTotal + skills.speaking.itemsTotal;
  const itemsSeen =
    skills.reading.itemsSeen + skills.writing.itemsSeen + skills.listening.itemsSeen + skills.speaking.itemsSeen;
  const itemsMastered =
    skills.reading.itemsMastered +
    skills.writing.itemsMastered +
    skills.listening.itemsMastered +
    skills.speaking.itemsMastered;
  const percent = Math.round(JLPT_SKILLS.reduce((sum, skill) => sum + skills[skill].percent, 0) / JLPT_SKILLS.length);
  return {
    level,
    lessonsTotal,
    lessonsDone,
    itemsTotal,
    itemsSeen,
    itemsMastered,
    percent,
    complete: lessonsTotal > 0 && lessonsDone === lessonsTotal,
    skills,
  };
}

/** Levels are always open; this just suggests where a learner might start next. */
export function recommendedLevel(state: AppState): JlptLevelId {
  for (const level of JLPT_LEVEL_IDS) {
    if (!jlptLevelProgress(state, level).complete) return level;
  }
  return JLPT_LEVEL_IDS[JLPT_LEVEL_IDS.length - 1];
}

/** First lesson in the level (in Reading → Writing → Listening → Speaking order) not yet completed. */
export function nextJlptLesson(state: AppState, level: JlptLevelId): JlptLesson | null {
  const lessons = jlptLessonsFor(level);
  return lessons.find((lesson) => state.lessons[lesson.id]?.completed !== true) ?? lessons[0] ?? null;
}
