import type { ItemType } from '../data/types';
import { Icon, type IconName } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import { computeStreak, dateKey, isDayMet, weekDays } from '../game/dates';
import { levelInfo } from '../game/leveling';
import { DAILY_GOALS } from '../game/mastery';
import { categoryStats, lessonsCompleted, masterySummary } from '../game/progress';
import { useNow } from '../game/useNow';
import { useApp } from '../store/AppContext';

interface ProgressPageProps {
  onRequestReset: () => void;
}

interface Achievement {
  id: string;
  icon: IconName;
  title: string;
  desc: string;
  done: boolean;
}

export function ProgressPage({ onRequestReset }: ProgressPageProps) {
  const { state } = useApp();
  const now = useNow(30000);
  const level = levelInfo(state.xp);
  const streak = computeStreak(state.daily, now);
  const todayKey = dateKey(now);
  const todayXp = state.daily[todayKey]?.xp ?? 0;
  const goal = state.dailyGoal;
  const goalOption = DAILY_GOALS.find((option) => option.xp === goal);
  const goalMet = todayXp >= goal;
  const summary = masterySummary(state);
  const cats = categoryStats(state);
  const days = weekDays(state.daily, now, state.dailyGoal);
  const metDays = Object.values(state.daily).filter(isDayMet).length;
  const maxXp = Math.max(goal, ...days.map((day) => day.xp), 20);
  const weekSummary = days
    .map((day) => `${day.label} ${day.dayNumber}: ${day.xp} of ${day.goal} XP${day.isToday ? ' (today)' : ''}`)
    .join('; ');

  const seenFor = (type: ItemType) => cats.find((cat) => cat.type === type)?.seen ?? 0;
  const kanaSeen = seenFor('hiragana') + seenFor('katakana');

  const achievements: Achievement[] = [
    {
      id: 'first-lesson',
      icon: 'leaf',
      title: 'First Steps',
      desc: 'Complete your first lesson',
      done: lessonsCompleted(state) >= 1,
    },
    {
      id: 'kana-50',
      icon: 'book',
      title: 'Kana Apprentice',
      desc: 'Practice 50 kana',
      done: kanaSeen >= 50,
    },
    {
      id: 'kana-all',
      icon: 'star',
      title: 'Kana Cartographer',
      desc: 'See all 208 hiragana & katakana',
      done: kanaSeen >= 208,
    },
    {
      id: 'words-50',
      icon: 'path',
      title: 'Word Collector',
      desc: 'Practice 50 vocabulary words',
      done: seenFor('vocab') >= 50,
    },
    {
      id: 'grammar-10',
      icon: 'bolt',
      title: 'Grammar Gardener',
      desc: 'Practice 10 grammar rules',
      done: seenFor('grammar') >= 10,
    },
    {
      id: 'story',
      icon: 'info',
      title: 'Story Explorer',
      desc: 'Read your first passage',
      done: seenFor('reading') >= 1,
    },
    {
      id: 'streak-3',
      icon: 'flame',
      title: 'Steady Flame',
      desc: 'Reach a 3-day streak',
      done: streak >= 3,
    },
    {
      id: 'days-7',
      icon: 'target',
      title: 'Week of Practice',
      desc: 'Meet your daily goal on 7 days',
      done: metDays >= 7,
    },
    {
      id: 'blitz',
      icon: 'clock',
      title: 'Blitz Runner',
      desc: 'Play a round of Kana Blitz',
      done: state.arcade.blitzPlays >= 1,
    },
    {
      id: 'pairs',
      icon: 'pairs',
      title: 'Memory Keeper',
      desc: 'Clear a Kana Pairs board',
      done: state.arcade.pairsPlays >= 1,
    },
  ];
  const unlockedAchievements = achievements.filter((entry) => entry.done).length;

  return (
    <div className="page page--progress">
      <header className="page-head">
        <div>
          <p className="eyebrow">PROGRESS REPORT · 成長の記録</p>
          <h1 className="page-title">Look how far you’ve come</h1>
          <p className="page-sub">
            Every answer feeds your mastery map, your streak and your level. Here’s the whole picture — stored
            privately in this browser.
          </p>
        </div>
      </header>

      <section className="progress-top" aria-label="Level and daily rhythm">
        <article className="level-panel">
          <div className="level-panel__ring">
            <ProgressRing
              progress={level.progress}
              size={132}
              stroke={10}
              color="var(--gold)"
              track="rgba(33, 28, 24, 0.1)"
              label={`Level ${level.level}: ${Math.round(level.progress * 100)} percent toward level ${level.level + 1}`}
            >
              <div className="level-panel__ring-text" aria-hidden="true">
                <span className="level-panel__ring-label">Level</span>
                <span className="level-panel__ring-num">{level.level}</span>
              </div>
            </ProgressRing>
          </div>
          <div className="level-panel__body">
            <p className="eyebrow">YOUR LEVEL</p>
            <h2 className="level-panel__title">{level.title}</h2>
            <p className="level-panel__xp">
              {level.xpIntoLevel} / {level.xpForNext} XP toward level {level.level + 1} · {state.xp} XP all time
            </p>
            <div
              className="level-panel__bar"
              role="progressbar"
              aria-label="Progress to next level"
              aria-valuemin={0}
              aria-valuemax={level.xpForNext}
              aria-valuenow={level.xpIntoLevel}
            >
              <span style={{ width: `${level.progress * 100}%` }} />
            </div>
            <p className="level-panel__hint">
              {level.xpForNext - level.xpIntoLevel} XP to the next level. Lessons, Smart Review and the Dojo
              all count.
            </p>
          </div>
        </article>

        <article className="goal-panel">
          <div className="goal-panel__head">
            <div>
              <p className="eyebrow">TODAY · 今日</p>
              <h2 className="level-panel__title">{goalOption?.label ?? 'Daily goal'}</h2>
              <p className="level-panel__xp">
                {todayXp} of {goal} XP{goalOption ? ` · ${goalOption.minutes} min a day` : ''}
              </p>
            </div>
            <ProgressRing
              progress={Math.min(1, todayXp / goal)}
              size={92}
              stroke={9}
              color={goalMet ? 'var(--matcha)' : 'var(--vermilion)'}
              track="rgba(33, 28, 24, 0.1)"
              label={`Today: ${todayXp} of ${goal} XP`}
            >
              <span className="goal-panel__pct" aria-hidden="true">
                {Math.min(100, Math.round((todayXp / goal) * 100))}%
              </span>
            </ProgressRing>
          </div>
          <div className="week" role="img" aria-label={`Daily XP for the last seven days. ${weekSummary}`}>
            {days.map((day) => (
              <div className="week-day" key={day.key} aria-hidden="true">
                <div className="week-day__track">
                  <span
                    className={`week-day__fill ${day.met ? 'is-met' : day.isToday ? 'is-today' : ''}`}
                    style={{ height: `${Math.max(2, Math.min(100, (day.xp / maxXp) * 100))}%` }}
                  />
                  <span className="week-day__goal" style={{ bottom: `${(day.goal / maxXp) * 100}%` }} />
                </div>
                <span className={`week-day__label ${day.isToday ? 'is-today' : ''}`}>
                  {day.label}
                  <small>{day.dayNumber}</small>
                </span>
              </div>
            ))}
          </div>
          <p className="goal-panel__streak">
            <Icon name="flame" size={18} filled={streak > 0} />
            <span>
              <strong>{streak}-day streak</strong> · {metDays} day{metDays === 1 ? '' : 's'} with the goal met
              {streak > 0 && !goalMet ? ' · keep it alive today' : ''}
            </span>
          </p>
        </article>
      </section>

      <section className="panel progress-mastery" aria-labelledby="mastery-title">
        <header className="panel__head">
          <div>
            <p className="eyebrow">MEMORY MAP</p>
            <h2 id="mastery-title" className="panel__title">
              Mastery across all {summary.total} items
            </h2>
          </div>
          <span className="pill pill--soft">{summary.started} started</span>
        </header>

        <div
          className="mastery-bar"
          role="img"
          aria-label={`${summary.mastered} mastered, ${summary.strong} strong, ${summary.learning} learning, ${summary.fresh} not started`}
        >
          {summary.mastered > 0 && (
            <span
              className="mastery-bar__seg mastery-bar__seg--mastered"
              style={{ width: `${(summary.mastered / summary.total) * 100}%` }}
            />
          )}
          {summary.strong > 0 && (
            <span
              className="mastery-bar__seg mastery-bar__seg--strong"
              style={{ width: `${(summary.strong / summary.total) * 100}%` }}
            />
          )}
          {summary.learning > 0 && (
            <span
              className="mastery-bar__seg mastery-bar__seg--learning"
              style={{ width: `${(summary.learning / summary.total) * 100}%` }}
            />
          )}
          {summary.fresh > 0 && (
            <span
              className="mastery-bar__seg mastery-bar__seg--fresh"
              style={{ width: `${(summary.fresh / summary.total) * 100}%` }}
            />
          )}
        </div>
        <ul className="mastery-legend">
          <li>
            <span className="dot dot--mastered" /> Mastered (stage 5) <strong>{summary.mastered}</strong>
          </li>
          <li>
            <span className="dot dot--strong" /> Strong (stages 3–4) <strong>{summary.strong}</strong>
          </li>
          <li>
            <span className="dot dot--learning" /> Learning (stages 1–2) <strong>{summary.learning}</strong>
          </li>
          <li>
            <span className="dot dot--fresh" /> Fresh <strong>{summary.fresh}</strong>
          </li>
        </ul>

        <div className="category-list">
          {cats.map((cat) => (
            <div className="cat-row" key={cat.type}>
              <span className="cat-row__label">
                {cat.label}
                <small>{cat.total} items</small>
              </span>
              <div
                className="cat-row__bar"
                role="progressbar"
                aria-label={`${cat.label}: ${cat.seen} of ${cat.total} items seen, ${cat.strong} strong`}
                aria-valuemin={0}
                aria-valuemax={cat.total}
                aria-valuenow={cat.seen}
              >
                <span className="cat-row__fill" style={{ width: `${(cat.seen / cat.total) * 100}%` }}>
                  <span
                    className="cat-row__strong"
                    style={{ width: cat.seen > 0 ? `${(cat.strong / cat.seen) * 100}%` : '0%' }}
                  />
                </span>
              </div>
              <span className="cat-row__stats">
                <strong>{cat.seen}</strong> / {cat.total} seen · {cat.strong} strong · {cat.mastered} mastered
              </span>
            </div>
          ))}
        </div>
        <p className="panel__foot">
          Darker bar = strong (stage 3 or higher). Every item climbs as you answer correctly in lessons or Smart
          Review; a miss moves it down one stage and brings it back today.
        </p>
      </section>

      <section className="panel" aria-labelledby="achievements-title">
        <header className="panel__head">
          <div>
            <p className="eyebrow">MILESTONES</p>
            <h2 id="achievements-title" className="panel__title">
              Stamps collected
            </h2>
          </div>
          <span className="pill pill--soft">
            {unlockedAchievements} / {achievements.length}
          </span>
        </header>
        <ul className="achievement-grid">
          {achievements.map((achievement) => (
            <li className={`achievement ${achievement.done ? 'is-done' : ''}`} key={achievement.id}>
              <span className="achievement__icon">
                <Icon name={achievement.done ? achievement.icon : 'lock'} size={20} />
              </span>
              <div className="achievement__body">
                <p className="achievement__title">{achievement.title}</p>
                <p className="achievement__desc">{achievement.desc}</p>
              </div>
              {achievement.done && (
                <span className="achievement__check" aria-label="Unlocked">
                  <Icon name="check" size={14} />
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel reset-panel" aria-labelledby="data-title">
        <div>
          <p className="eyebrow">YOUR DATA</p>
          <h2 id="data-title" className="panel__title">
            Stored only in this browser
          </h2>
          <p className="section-sub">
            There is no account and nothing leaves your device. Resetting erases your lessons, XP, mastery,
            streak and arcade bests, and returns you to the welcome screen.
          </p>
        </div>
        <button type="button" className="btn btn--danger-outline" onClick={onRequestReset}>
          <Icon name="reset" size={16} /> Reset all progress
        </button>
      </section>
    </div>
  );
}
