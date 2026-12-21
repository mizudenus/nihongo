import { useApp } from '../store/AppContext';
import { Icon } from './Icon';

interface ResumeCardProps {
  onResume: () => void;
  onRestart: () => void;
  onDiscard: () => void;
}

const MODE_LABEL: Record<string, string> = {
  lesson: 'Lesson',
  review: 'Smart Review',
  listening: 'Listening Lounge',
  grammar: 'Grammar Gym',
};

export function ResumeCard({ onResume, onRestart, onDiscard }: ResumeCardProps) {
  const { state } = useApp();
  const session = state.activeSession;
  if (!session) return null;

  const total = session.config.questions.length;
  const remaining = session.queue.length;
  const current = session.queue[0];
  const position =
    session.phase === 'feedback' || current?.isRetry
      ? Math.min(total, Math.max(1, session.answeredCount))
      : Math.min(total, Math.max(1, session.answeredCount + 1));
  const progress = total > 0 ? Math.min(1, session.answeredCount / total) : 0;
  const phaseText =
    session.phase === 'feedback'
      ? `Reviewing your answer · question ${position} of ${total}`
      : session.phase === 'breathe'
        ? `Taking a breather · ${remaining} question${remaining === 1 ? '' : 's'} to go`
        : current?.isRetry
          ? `Second try · question ${position} of ${total}`
          : `Question ${position} of ${total}`;

  return (
    <section className="resume-card" aria-labelledby="resume-card-title">
      <span className="resume-card__icon" aria-hidden="true">
        <Icon name="play" size={20} />
      </span>
      <div className="resume-card__body">
        <p className="eyebrow">PICK UP WHERE YOU LEFT OFF · つづきから</p>
        <h2 id="resume-card-title" className="resume-card__title">
          Continue: {session.config.title}
        </h2>
        <p className="resume-card__meta">
          {MODE_LABEL[session.config.mode] ?? 'Practice'} · {session.config.subtitle} · {phaseText}
        </p>
        <div
          className="progress-track resume-card__track"
          role="progressbar"
          aria-label="In-progress session"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={Math.min(total, session.answeredCount)}
        >
          <span className="progress-track__fill" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="resume-card__actions">
          <button type="button" className="btn btn--primary" onClick={onResume}>
            <Icon name="play" size={16} /> Resume
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onRestart}>
            <Icon name="reset" size={15} /> Restart
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onDiscard}>
            <Icon name="close" size={15} /> Discard
          </button>
        </div>
      </div>
    </section>
  );
}
