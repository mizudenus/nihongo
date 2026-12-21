import { Icon } from '../components/Icon';
import { SpeakButton } from '../components/SpeakButton';
import { formatInterval, itemTypeLabel, langFor } from '../game/format';
import { formatDueIn } from '../game/dates';
import { intervalForMastery, masteryLabel, MAX_MASTERY } from '../game/mastery';
import { dueItems, itemDisplay, masterySummary, mistakeItems, weakItems } from '../game/progress';
import { speechCueForItem } from '../game/pronunciation';
import { useNow } from '../game/useNow';
import { useApp } from '../store/AppContext';

interface ReviewPageProps {
  onStartReview: () => void;
  onGoLearn: () => void;
}

function MasteryPips({ value }: { value: number }) {
  return (
    <span
      className="pips"
      role="img"
      aria-label={`Mastery ${value} of ${MAX_MASTERY}: ${masteryLabel(value)}`}
    >
      {Array.from({ length: MAX_MASTERY }).map((_, index) => (
        <span key={index} className={`pips__pip ${index < value ? 'is-on' : ''}`} />
      ))}
    </span>
  );
}

export function ReviewPage({ onStartReview, onGoLearn }: ReviewPageProps) {
  const { state } = useApp();
  const now = useNow(20000);
  const due = dueItems(state, now);
  const weak = weakItems(state, now);
  const mistakes = mistakeItems(state);
  const summary = masterySummary(state);
  const hasStarted = summary.started > 0;
  const dueIds = new Set(due.map((entry) => entry.item.id));
  const trouble = mistakes.filter((entry) => !dueIds.has(entry.item.id)).slice(0, 8);

  return (
    <div className="page page--review">
      <header className="page-head">
        <div>
          <p className="eyebrow">SPACED PRACTICE · 復習</p>
          <h1 className="page-title">Review Garden</h1>
          <p className="page-sub">
            A little review at the right moment keeps Japanese fresh. Smart Review brings items back just
            before they fade, then stretches the gap each time you remember.
          </p>
        </div>
      </header>

      <section className={`review-hero ${hasStarted ? '' : 'review-hero--empty'}`} aria-labelledby="review-hero-title">
        <div className="review-hero__main">
          <p className="eyebrow">SMART REVIEW · かしこく復習</p>
          {due.length > 0 ? (
            <>
              <h2 id="review-hero-title" className="review-hero__title">
                <span className="review-hero__count">{due.length}</span> item{due.length === 1 ? '' : 's'} ready to review
              </h2>
              <p className="review-hero__text">
                These are due now. Due items come first; if fewer than six are ready, your weakest extras join
                in — up to 12 questions mixing recognition, recall and listening.
              </p>
              <button type="button" className="btn btn--primary btn--lg" onClick={onStartReview}>
                <Icon name="play" size={18} /> Start Smart Review
              </button>
            </>
          ) : hasStarted ? (
            <>
              <h2 id="review-hero-title" className="review-hero__title">
                Nothing is due just yet
              </h2>
              <p className="review-hero__text">
                Your scheduled reviews are resting. You can still strengthen the {weak.length} item
                {weak.length === 1 ? '' : 's'} you’ve practiced least securely — the ones with lower mastery
                or a recent miss. Correct answers nudge them up the ladder.
              </p>
              <button type="button" className="btn btn--primary btn--lg" onClick={onStartReview}>
                <Icon name="review" size={18} /> Start Weak-Spot Review
              </button>
            </>
          ) : (
            <>
              <h2 id="review-hero-title" className="review-hero__title">
                Your garden is waiting for its first seeds
              </h2>
              <p className="review-hero__text">
                Finish a lesson and every item you meet earns a mastery stage and a review schedule. Mistakes
                come back straight away; mastered items return weeks later — so a few calm minutes here is
                worth hours of cramming.
              </p>
              <button type="button" className="btn btn--primary btn--lg" onClick={onGoLearn}>
                <Icon name="path" size={18} /> Go to your path
              </button>
            </>
          )}
        </div>
        <div className="review-hero__art" aria-hidden="true">
          <span className="review-hero__seal">復</span>
          <span className="review-hero__petal review-hero__petal--1" />
          <span className="review-hero__petal review-hero__petal--2" />
          <span className="review-hero__petal review-hero__petal--3" />
          <span className="review-hero__jp" lang="ja">
            継続は力なり
          </span>
        </div>
      </section>

      <section className="stat-strip stat-strip--three" aria-label="Review summary">
        <div className="stat-tile">
          <span className="stat-tile__icon stat-tile__icon--vermilion">
            <Icon name="review" size={20} />
          </span>
          <div>
            <p className="stat-tile__value">
              {due.length}
              <span className="stat-tile__value-sub">{due.length === 1 ? 'item ready' : 'items ready'}</span>
            </p>
            <p className="stat-tile__label">Due right now</p>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__icon stat-tile__icon--gold">
            <Icon name="target" size={20} />
          </span>
          <div>
            <p className="stat-tile__value">
              {mistakes.length}
              <span className="stat-tile__value-sub">{mistakes.length === 1 ? 'trouble spot' : 'trouble spots'}</span>
            </p>
            <p className="stat-tile__label">Items you’ve missed and haven’t mastered yet</p>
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
            <p className="stat-tile__label">Mastered at stage 5</p>
          </div>
        </div>
      </section>

      <div className="review-lists">
        <section className="panel" aria-labelledby="due-title">
          <header className="panel__head">
            <div>
              <p className="eyebrow">DUE NOW</p>
              <h2 id="due-title" className="panel__title">
                Ready for another look
              </h2>
            </div>
            <span className="pill pill--soft">
              {due.length} ready
            </span>
          </header>
          {due.length === 0 ? (
            <p className="empty-note">
              Nothing is due this minute.{' '}
              {hasStarted
                ? 'Check back later or try a weak-spot review above.'
                : 'Complete a lesson to add items here.'}
            </p>
          ) : (
            <ul className="item-list">
              {due.slice(0, 8).map(({ item, progress }) => {
                const display = itemDisplay(item);
                const cue = speechCueForItem(item);
                return (
                  <li className="item-row" key={item.id}>
                    <span className="item-row__main-wrap">
                      <span className="item-row__main" lang={langFor(display.main)}>
                        {display.main}
                      </span>
                      {cue && (
                        <SpeakButton
                          cue={cue}
                          className="speak-btn--row"
                          size={14}
                          label={`Play pronunciation: ${cue.text}`}
                        />
                      )}
                    </span>
                    <span className="item-row__body">
                      <span className="item-row__meaning">{display.meaning}</span>
                      <span className="item-row__meta">
                        <span className="tag tag--type">{itemTypeLabel(item.type)}</span>
                        <MasteryPips value={progress.mastery} />
                        <span>{masteryLabel(progress.mastery)}</span>
                      </span>
                    </span>
                    <span className="item-row__due is-now">Ready now</span>
                  </li>
                );
              })}
            </ul>
          )}
          {due.length > 8 && <p className="panel__more">+{due.length - 8} more ready after these</p>}
        </section>

        <section className="panel" aria-labelledby="trouble-title">
          <header className="panel__head">
            <div>
              <p className="eyebrow">TROUBLE SPOTS</p>
              <h2 id="trouble-title" className="panel__title">
                Needs a little care
              </h2>
            </div>
            <span className="pill pill--soft">{mistakes.length}</span>
          </header>
          {trouble.length === 0 ? (
            <p className="empty-note">
              {mistakes.length > 0 && due.length > 0
                ? 'Every item you’ve missed is already waiting in the due list beside this one.'
                : 'No trouble spots yet. Missed items land here until they climb back up the mastery ladder.'}
            </p>
          ) : (
            <ul className="item-list">
              {trouble.map(({ item, progress }) => {
                const display = itemDisplay(item);
                const cue = speechCueForItem(item);
                return (
                  <li className="item-row" key={item.id}>
                    <span className="item-row__main-wrap">
                      <span className="item-row__main" lang={langFor(display.main)}>
                        {display.main}
                      </span>
                      {cue && (
                        <SpeakButton
                          cue={cue}
                          className="speak-btn--row"
                          size={14}
                          label={`Play pronunciation: ${cue.text}`}
                        />
                      )}
                    </span>
                    <span className="item-row__body">
                      <span className="item-row__meaning">{display.meaning}</span>
                      <span className="item-row__meta">
                        <span className="tag tag--type">{itemTypeLabel(item.type)}</span>
                        <MasteryPips value={progress.mastery} />
                        <span>{masteryLabel(progress.mastery)}</span>
                        <span className="item-row__miss">Missed {progress.wrong}×</span>
                      </span>
                    </span>
                    <span className="item-row__due">{formatDueIn(progress.dueAt, now)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {trouble.length > 0 && mistakes.length > trouble.length && (
            <p className="panel__more">
              Showing {trouble.length} of {mistakes.length} trouble spots — Smart Review rotates through them.
            </p>
          )}
        </section>
      </div>

      <section className="ladder" aria-labelledby="ladder-title">
        <div className="ladder__head">
          <p className="eyebrow">HOW SPACING WORKS</p>
          <h2 id="ladder-title" className="panel__title">
            From sprout to mastered
          </h2>
          <p className="section-sub">
            Answer correctly and an item climbs one stage; the wait before its next review grows each time. A
            miss drops it one stage and brings it back today. Nothing is ever lost — it just comes around
            sooner.
          </p>
        </div>
        <ol className="ladder__steps">
          {Array.from({ length: MAX_MASTERY }).map((_, index) => {
            const stage = index + 1;
            return (
              <li className="ladder-step" key={stage}>
                <span className="ladder-step__num" aria-hidden="true">
                  {stage}
                </span>
                <span className="ladder-step__label">{masteryLabel(stage)}</span>
                <span className="ladder-step__time">returns in {formatInterval(intervalForMastery(stage))}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
