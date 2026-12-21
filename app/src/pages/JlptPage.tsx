import { useRef, type KeyboardEvent } from 'react';
import {
  JLPT_LEVEL_IDS,
  JLPT_LEVEL_META,
  JLPT_LEVEL_BY_ID,
  JLPT_SKILLS,
  JLPT_SKILL_META,
  type JlptLevelId,
} from '../data/jlpt';
import { Icon } from '../components/Icon';
import {
  jlptLessonQuestionCount,
  jlptLevelProgress,
  nextJlptLesson,
  recommendedLevel,
} from '../game/jlpt';
import { useApp } from '../store/AppContext';

interface JlptPageProps {
  onStartLesson: (lessonId: string) => void;
  onGoLearn: () => void;
}

export function JlptPage({ onStartLesson, onGoLearn }: JlptPageProps) {
  const { state, dispatch } = useApp();
  const recommended = recommendedLevel(state);
  // Default to the learner's last browsed level, else the recommended (first unfinished) level.
  const stored = state.jlpt.lastLevel;
  const level: JlptLevelId = stored && stored in JLPT_LEVEL_BY_ID ? stored : recommended;
  const meta = JLPT_LEVEL_BY_ID[level];
  const progress = jlptLevelProgress(state, level);
  const nextLesson = nextJlptLesson(state, level);
  const nextIsReview = nextLesson ? state.lessons[nextLesson.id]?.completed === true : false;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectLevel = (next: JlptLevelId) => {
    dispatch({ type: 'SET_JLPT_LEVEL', level: next });
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % JLPT_LEVEL_IDS.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + JLPT_LEVEL_IDS.length) % JLPT_LEVEL_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = JLPT_LEVEL_IDS.length - 1;
    else return;
    event.preventDefault();
    const next = JLPT_LEVEL_IDS[nextIndex];
    selectLevel(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="page page--jlpt">
      <header className="page-head">
        <div>
          <p className="eyebrow">JLPT-INSPIRED PATH · レベル別学習</p>
          <h1 className="page-title">Levels: N5 to N1</h1>
          <p className="page-sub">
            Five levels, four skills each — Reading 読, Writing 書, Listening 聴 and Speaking 話. Every level is open;
            climb in order if you want a guided path, or jump straight to what you need. Practice here uses the same
            Smart Review garden as your Foundations lessons.
          </p>
        </div>
        <div className="jlpt-foundation">
          <p className="jlpt-foundation__text">
            New to Japanese? The <strong>Foundations path</strong> teaches hiragana and katakana first. It stays
            separate from this level track — you can switch back at any time.
          </p>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onGoLearn}>
            <Icon name="path" size={16} /> Foundations path
          </button>
        </div>
      </header>

      <div className="jlpt-tabs" role="tablist" aria-label="JLPT-inspired levels">
        {JLPT_LEVEL_META.map((entry, index) => {
          const tabProgress = jlptLevelProgress(state, entry.id);
          const selected = entry.id === level;
          return (
            <button
              key={entry.id}
              ref={(element) => {
                tabRefs.current[entry.id] = element;
              }}
              id={`jlpt-tab-${entry.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`jlpt-panel-${entry.id}`}
              tabIndex={selected ? 0 : -1}
              className={`jlpt-tab jlpt-tab--${entry.color} ${selected ? 'is-active' : ''}`}
              data-level={entry.id}
              onClick={() => selectLevel(entry.id)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              <span className="jlpt-tab__top">
                <span className="jlpt-tab__id">{entry.id}</span>
                {recommended === entry.id && <span className="jlpt-tab__rec">Start here</span>}
              </span>
              <span className="jlpt-tab__title">{entry.title}</span>
              <span className="jlpt-tab__meta">
                {entry.englishTitle} · {entry.jp}
              </span>
              <span className="jlpt-tab__bar" aria-hidden="true">
                <span className="jlpt-tab__fill" style={{ width: `${tabProgress.percent}%` }} />
              </span>
              <span className="jlpt-tab__pct">
                {tabProgress.percent}% · {tabProgress.lessonsDone}/{tabProgress.lessonsTotal} lessons
              </span>
            </button>
          );
        })}
      </div>

      <section
        key={level}
        id={`jlpt-panel-${level}`}
        role="tabpanel"
        aria-labelledby={`jlpt-tab-${level}`}
        className={`jlpt-level jlpt-level--${meta.color}`}
      >
        <header className="jlpt-level__head">
          <div className="jlpt-level__seal" lang="ja" aria-hidden="true">
            {meta.kanjiLabel}
          </div>
          <div className="jlpt-level__intro">
            <p className="eyebrow">
              Level {meta.order} of 5 · {meta.id} · {meta.jp}
            </p>
            <h2 className="jlpt-level__title">
              {meta.id} — {meta.title}
              <span className="jlpt-level__english">{meta.englishTitle}</span>
            </h2>
            <p className="jlpt-level__blurb">{meta.blurb}</p>
            <h3 className="jlpt-level__minihead">By the end of {meta.id} you can…</h3>
            <ul className="jlpt-level__can">
              {meta.canDo.map((line) => (
                <li key={line}>
                  <Icon name="check" size={15} /> <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="jlpt-level__side">
            <div className="jlpt-level__overall">
              <p className="jlpt-level__pct">
                <span>{progress.percent}%</span> of {meta.id}
              </p>
              <span className="jlpt-level__bar" aria-hidden="true">
                <span className="jlpt-level__fill" style={{ width: `${progress.percent}%` }} />
              </span>
              <p className="jlpt-level__overall-meta">
                {progress.lessonsDone} of {progress.lessonsTotal} lessons complete · {progress.itemsSeen} of{' '}
                {progress.itemsTotal} items seen · {progress.itemsMastered} mastered
              </p>
            </div>
            <h3 className="jlpt-level__minihead">What this level focuses on</h3>
            <ul className="jlpt-level__focus">
              {meta.focus.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {nextLesson && (
              <button
                type="button"
                className="btn btn--primary btn--lg jlpt-level__next"
                data-start-next={nextLesson.id}
                onClick={() => onStartLesson(nextLesson.id)}
              >
                <Icon name={nextIsReview ? 'review' : 'play'} size={18} />
                {nextIsReview ? `Review: ${nextLesson.title}` : `Continue: ${nextLesson.title}`}
              </button>
            )}
          </div>
        </header>

        <div className="jlpt-skills">
          {JLPT_SKILLS.map((skill) => {
            const skillMeta = JLPT_SKILL_META[skill];
            const skillProgress = progress.skills[skill];
            return (
              <article
                key={skill}
                className="jlpt-skill"
                data-skill={skill}
                aria-labelledby={`jlpt-skill-${level}-${skill}`}
              >
                <header className="jlpt-skill__head">
                  <span className="jlpt-skill__kanji" lang="ja" aria-hidden="true">
                    {skillMeta.kanji}
                  </span>
                  <div className="jlpt-skill__titles">
                    <h3 id={`jlpt-skill-${level}-${skill}`} className="jlpt-skill__title">
                      {skillMeta.label} <span lang="ja">{skillMeta.jp}</span>
                    </h3>
                    <p className="jlpt-skill__desc">{skillMeta.description}</p>
                  </div>
                  <span className="jlpt-skill__percent" aria-label={`${skillMeta.label} progress ${skillProgress.percent} percent`}>
                    {skillProgress.percent}%
                  </span>
                </header>
                <div className="jlpt-skill__bar" aria-hidden="true">
                  <span className="jlpt-skill__fill" style={{ width: `${skillProgress.percent}%` }} />
                </div>
                <dl className="jlpt-skill__stats">
                  <div>
                    <dt>Lessons</dt>
                    <dd>
                      {skillProgress.lessonsDone}/{skillProgress.lessonsTotal}
                    </dd>
                  </div>
                  <div>
                    <dt>Seen</dt>
                    <dd>
                      {skillProgress.itemsSeen}/{skillProgress.itemsTotal}
                    </dd>
                  </div>
                  <div>
                    <dt>Mastered</dt>
                    <dd>{skillProgress.itemsMastered}</dd>
                  </div>
                  <div>
                    <dt>Mastery</dt>
                    <dd>{skillProgress.masteryPercent}%</dd>
                  </div>
                </dl>
                <ul className="jlpt-skill__lessons">
                  {skillProgress.lessons.map((lesson) => {
                    const done = state.lessons[lesson.id]?.completed === true;
                    const record = state.lessons[lesson.id];
                    const count = jlptLessonQuestionCount(lesson);
                    return (
                      <li key={lesson.id}>
                        <button
                          type="button"
                          className={`jlpt-lesson ${done ? 'is-done' : ''}`}
                          data-lesson-id={lesson.id}
                          data-skill={skill}
                          onClick={() => onStartLesson(lesson.id)}
                          aria-label={`${done ? 'Review' : 'Start'} ${lesson.title} (${lesson.subtitle}, ${count} questions${
                            done && record ? `, completed, best ${record.bestAccuracy} percent` : ''
                          })`}
                        >
                          <span className="jlpt-lesson__icon" aria-hidden="true">
                            {done ? <Icon name="check" size={15} /> : <Icon name="play" size={12} />}
                          </span>
                          <span className="jlpt-lesson__body">
                            <span className="jlpt-lesson__title">
                              {lesson.title} <span lang="ja" className="jlpt-lesson__jp">{lesson.jp}</span>
                            </span>
                            <span className="jlpt-lesson__sub">{lesson.subtitle}</span>
                            <span className="jlpt-lesson__meta">
                              <span>
                                <Icon name="book" size={12} /> {count} questions
                              </span>
                              <span>
                                <Icon name="clock" size={12} /> {lesson.minutes} min
                              </span>
                              <span>
                                <Icon name="bolt" size={12} /> +{lesson.xpBonus} XP
                              </span>
                              <span className={`jlpt-lesson__state ${done ? 'is-done' : ''}`}>
                                {done
                                  ? record
                                    ? `Completed · best ${record.bestAccuracy}%`
                                    : 'Completed'
                                  : 'Available'}
                              </span>
                            </span>
                          </span>
                          <span className="jlpt-lesson__go" aria-hidden="true">
                            <Icon name={done ? 'review' : 'chevronRight'} size={16} />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>

        <section className="jlpt-level__notes" aria-label="About this level track">
          <p className="jlpt-disclaimer">
            <Icon name="info" size={15} />
            <span>
              JLPT-inspired practice — <strong>not</strong> an official JLPT curriculum or exam. Levels are described
              in our own words and passing practice here doesn’t guarantee a test result. Speaking (話) is added
              beyond the official JLPT, which tests language knowledge, reading and listening only.
            </span>
          </p>
          <p className="jlpt-disclaimer">
            <Icon name="leaf" size={15} />
            <span>
              Every level and lesson is open — no locks. Follow N5 → N1 if you want a guided climb, or pick any lesson
              that meets your goal. Correct answers move each item up the same mastery ladder you use in Smart Review.
            </span>
          </p>
        </section>
      </section>
    </div>
  );
}
