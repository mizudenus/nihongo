import { UNITS, lessonUnit } from '../data';
import type { Lesson, LessonKind, Unit } from '../data/types';
import { Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import { computeStreak, dateKey } from '../game/dates';
import { levelInfo } from '../game/leveling';
import { currentLesson, dueItems, lessonStatus, lessonsCompleted, masterySummary, type LessonStatus } from '../game/progress';
import { useNow } from '../game/useNow';
import { useApp } from '../store/AppContext';

interface LearnPageProps {
  onStartLesson: (lessonId: string) => void;
  onStartReview: () => void;
  onGoReview: () => void;
}

const KIND_COPY: Record<LessonKind, string> = {
  kana: 'Meet new characters, match each shape to its sound, and lock them in with quick reviews.',
  vocab: 'Practical words with readings, context and built-in pronunciation audio.',
  grammar: 'Learn one pattern at a time, then fill blanks and build real sentences with it.',
  reading: 'Read a short passage with furigana and English at hand, then answer three questions.',
};

const STATUS_LABEL: Record<LessonStatus, string> = {
  completed: 'Completed',
  current: 'Up next',
  unlocked: 'Available',
  locked: 'Locked',
};

function unitLessonNumber(unit: Unit, lesson: Lesson): number {
  return unit.lessons.findIndex((entry) => entry.id === lesson.id) + 1;
}

export function LearnPage({ onStartLesson, onStartReview, onGoReview }: LearnPageProps) {
  const { state } = useApp();
  const now = useNow(30000);
  const lesson = currentLesson(state);
  const unit = lesson ? lessonUnit(lesson) : null;
  const level = levelInfo(state.xp);
  const streak = computeStreak(state.daily, now);
  const todayXp = state.daily[dateKey(now)]?.xp ?? 0;
  const goal = state.dailyGoal;
  const goalProgress = Math.min(1, todayXp / goal);
  const goalMet = todayXp >= goal;
  const due = dueItems(state, now);
  const summary = masterySummary(state);
  const completed = lessonsCompleted(state);

  return (
    <div className="page page--learn">
      <section className={`hero ${lesson && unit ? `hero--${unit.color}` : 'hero--done'}`} aria-labelledby="hero-title">
        <div className="hero__pattern" aria-hidden="true" />
        <div className="hero__main">
          {lesson && unit ? (
            <>
              <p className="eyebrow hero__eyebrow">
                {unit.title} · Lesson {unitLessonNumber(unit, lesson)} of {unit.lessons.length}
              </p>
              <h1 id="hero-title" className="hero__title">
                {lesson.title}
              </h1>
              <p className="hero__jp">
                <span lang="ja">{lesson.jp}</span>
                <span className="hero__jp-sub">{lesson.subtitle}</span>
              </p>
              <p className="hero__desc">{KIND_COPY[lesson.kind]}</p>
              <div className="hero__meta">
                <span className="pill pill--soft">
                  <Icon name="clock" size={15} /> {lesson.minutes} min
                </span>
                <span className="pill pill--soft">
                  <Icon name="star" size={15} /> {lesson.itemIds.length} new item{lesson.itemIds.length === 1 ? '' : 's'}
                </span>
                <span className="pill pill--soft">
                  <Icon name="bolt" size={15} /> +{lesson.xpBonus} XP first time
                </span>
              </div>
              <div className="hero__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--lg hero__start"
                  onClick={() => onStartLesson(lesson.id)}
                >
                  <Icon name="play" size={18} /> Start lesson
                </button>
                {due.length > 0 && (
                  <button type="button" className="btn btn--secondary btn--lg" onClick={onStartReview}>
                    <Icon name="review" size={18} /> Review {due.length} due
                  </button>
                )}
                {due.length === 0 && summary.started > 0 && (
                  <button type="button" className="btn btn--ghost btn--lg" onClick={onGoReview}>
                    <Icon name="review" size={18} /> Review garden
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow hero__eyebrow">PATH COMPLETE · おめでとう</p>
              <h1 id="hero-title" className="hero__title">
                Every lesson is complete.
              </h1>
              <p className="hero__desc">
                You have walked all nine units, from あ to full stories. Keep everything fresh with Smart
                Review, strengthen weak spots, or chase a new best in the Dojo.
              </p>
              <div className="hero__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--lg hero__start"
                  onClick={due.length > 0 ? onStartReview : onGoReview}
                >
                  <Icon name="review" size={18} /> {due.length > 0 ? `Review ${due.length} due` : 'Open review garden'}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="hero__goal">
          <ProgressRing
            progress={goalProgress}
            size={140}
            stroke={10}
            color={goalMet ? 'var(--matcha)' : 'var(--vermilion)'}
            track="rgba(33, 28, 24, 0.1)"
            label={`Daily goal: ${todayXp} of ${goal} XP earned today`}
          >
            <div className="hero__ring-text" aria-hidden="true">
              <span className="hero__ring-xp">{todayXp}</span>
              <span className="hero__ring-goal">/ {goal} XP</span>
            </div>
          </ProgressRing>
          <p className="hero__goal-label">
            {goalMet ? 'Daily goal met — beautifully done.' : `${goal - todayXp} XP to today’s goal`}
          </p>
          <p className="hero__streak">
            <Icon name="flame" size={16} filled={streak > 0} />
            {streak > 0 ? `${streak}-day streak` : 'Finish a session to start a streak'}
          </p>
        </div>
      </section>

      <section className="stat-strip" aria-label="Your progress at a glance">
        <div className="stat-tile">
          <span className="stat-tile__icon stat-tile__icon--gold">
            <Icon name="star" size={20} />
          </span>
          <div>
            <p className="stat-tile__value">
              Level {level.level}
              <span className="stat-tile__value-sub">{level.title}</span>
            </p>
            <p className="stat-tile__label">
              {level.xpIntoLevel} / {level.xpForNext} XP toward level {level.level + 1}
            </p>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__icon stat-tile__icon--indigo">
            <Icon name="book" size={20} />
          </span>
          <div>
            <p className="stat-tile__value">
              {completed}
              <span className="stat-tile__value-sub">of {UNITS.reduce((sum, entry) => sum + entry.lessons.length, 0)} lessons</span>
            </p>
            <p className="stat-tile__label">Lessons completed</p>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__icon stat-tile__icon--matcha">
            <Icon name="leaf" size={20} />
          </span>
          <div>
            <p className="stat-tile__value">
              {summary.mastered}
              <span className="stat-tile__value-sub">of {summary.total} items</span>
            </p>
            <p className="stat-tile__label">{summary.started} practiced so far</p>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__icon stat-tile__icon--vermilion">
            <Icon name="review" size={20} />
          </span>
          <div>
            <p className="stat-tile__value">
              {due.length}
              <span className="stat-tile__value-sub">{due.length === 1 ? 'item ready' : 'items ready'}</span>
            </p>
            <p className="stat-tile__label">Waiting in your review garden</p>
          </div>
        </div>
      </section>

      <section className="path" aria-labelledby="path-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">CURRICULUM · 学習の道</p>
            <h2 id="path-title" className="section-title">
              Your path
            </h2>
            <p className="section-sub">
              Nine units, {UNITS.reduce((sum, entry) => sum + entry.lessons.length, 0)} lessons. Each lesson opens
              the next, and you can replay any completed lesson whenever you like.
            </p>
          </div>
          <ul className="legend" aria-label="Lesson status legend">
            <li>
              <span className="legend__swatch legend__swatch--done" /> Done
            </li>
            <li>
              <span className="legend__swatch legend__swatch--current" /> Up next
            </li>
            <li>
              <span className="legend__swatch legend__swatch--locked" /> Locked
            </li>
          </ul>
        </div>

        <div className="units">
          {UNITS.map((entry, unitIndex) => {
            const doneCount = entry.lessons.filter((item) => state.lessons[item.id]?.completed).length;
            const anyOpen = entry.lessons.some((item) => lessonStatus(state, item) !== 'locked');
            const unitDone = doneCount === entry.lessons.length;
            return (
              <section
                key={entry.id}
                className={`unit unit--${entry.color} ${anyOpen ? '' : 'unit--sealed'}`}
                aria-labelledby={`unit-title-${entry.id}`}
              >
                <header className="unit__head">
                  <div className="unit__kanji" lang="ja" aria-hidden="true">
                    {entry.kanji}
                  </div>
                  <div className="unit__titles">
                    <p className="eyebrow unit__eyebrow">
                      Unit {unitIndex + 1} · {entry.lessons.length} lessons
                      {unitDone && (
                        <span className="unit__done-flag">
                          <Icon name="check" size={12} /> Complete
                        </span>
                      )}
                      {!anyOpen && (
                        <span className="unit__sealed-flag">
                          <Icon name="lock" size={12} /> Locked
                        </span>
                      )}
                    </p>
                    <h3 className="unit__title" id={`unit-title-${entry.id}`}>
                      {entry.title} <span className="unit__jp" lang="ja">{entry.jp}</span>
                    </h3>
                    <p className="unit__desc">{entry.description}</p>
                  </div>
                  <div className="unit__progress" aria-label={`${doneCount} of ${entry.lessons.length} lessons completed`}>
                    <span className="unit__progress-count">
                      {doneCount}/{entry.lessons.length}
                    </span>
                    <span className="unit__progress-track" aria-hidden="true">
                      <span
                        className="unit__progress-fill"
                        style={{ width: `${(doneCount / entry.lessons.length) * 100}%` }}
                      />
                    </span>
                  </div>
                </header>

                <ol className="lesson-grid">
                  {entry.lessons.map((item) => {
                    const status = lessonStatus(state, item);
                    const isCurrent = lesson?.id === item.id;
                    const cardStatus: LessonStatus = isCurrent ? 'current' : status;
                    const progress = state.lessons[item.id];
                    const number = unitLessonNumber(entry, item);
                    const aria = `${item.title} — ${STATUS_LABEL[cardStatus]}. ${item.subtitle}. ${item.minutes} minutes${
                      progress?.completed ? `, best accuracy ${progress.bestAccuracy} percent` : ''
                    }`;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          className={`lesson-card is-${cardStatus}`}
                          data-lesson-id={item.id}
                          data-status={cardStatus}
                          disabled={status === 'locked'}
                          onClick={() => onStartLesson(item.id)}
                          aria-label={aria}
                        >
                          <span className="lesson-card__node" aria-hidden="true">
                            {status === 'completed' ? (
                              <Icon name="check" size={18} />
                            ) : status === 'locked' ? (
                              <Icon name="lock" size={16} />
                            ) : isCurrent ? (
                              <Icon name="play" size={16} />
                            ) : (
                              <span>{number}</span>
                            )}
                          </span>
                          <span className="lesson-card__body">
                            <span className="lesson-card__top">
                              <span className="lesson-card__status">{STATUS_LABEL[cardStatus]}</span>
                              <span className="lesson-card__jp" lang="ja" aria-hidden="true">
                                {item.jp}
                              </span>
                            </span>
                            <span className="lesson-card__title">{item.title}</span>
                            <span className="lesson-card__sub">{item.subtitle}</span>
                            <span className="lesson-card__meta">
                              {status === 'locked' ? (
                                <>
                                  <Icon name="lock" size={13} /> Finish the lesson before it to unlock
                                </>
                              ) : (
                                <>
                                  <span>
                                    <Icon name="clock" size={13} /> {item.minutes} min
                                  </span>
                                  <span>
                                    <Icon name="bolt" size={13} /> +{item.xpBonus} XP
                                  </span>
                                  {status === 'completed' && progress ? (
                                    <span>
                                      <Icon name="target" size={13} /> {progress.bestAccuracy}%
                                    </span>
                                  ) : (
                                    <span>
                                      <Icon name="book" size={13} /> {item.itemIds.length} new
                                    </span>
                                  )}
                                </>
                              )}
                            </span>
                          </span>
                          {status !== 'locked' && (
                            <span className="lesson-card__go" aria-hidden="true">
                              <Icon name={status === 'completed' ? 'review' : 'chevronRight'} size={18} />
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
      </section>

      <aside className="path-proverb" aria-label="Japanese proverb">
        <span className="path-proverb__jp" lang="ja">
          千里の道も一歩から
        </span>
        <span className="path-proverb__en">
          “A journey of a thousand miles begins with a single step.” — Lao Tzu
        </span>
      </aside>
    </div>
  );
}
