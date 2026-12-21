import { useState } from 'react';
import { Brand } from '../components/Brand';
import { Icon, type IconName } from '../components/Icon';
import { DAILY_GOALS } from '../game/mastery';
import { DEFAULT_DAILY_GOAL } from '../store/state';

interface OnboardingProps {
  onComplete: (goal: number) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  signedInName?: string | null;
  onOpenAccount?: () => void;
}

const HOW_IT_WORKS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'path',
    title: 'A path that opens as you go',
    body: 'Short lessons walk you from your first あ to real stories. Finishing one unlocks the next.',
  },
  {
    icon: 'heart',
    title: 'Hearts with room to breathe',
    body: 'Three hearts per session. Every mistake is explained, brought back once, and a refill is always free.',
  },
  {
    icon: 'review',
    title: 'Review that remembers for you',
    body: 'Each item climbs six mastery stages. Smart Review shows up exactly when something is about to fade.',
  },
  {
    icon: 'flame',
    title: 'Small streaks, real momentum',
    body: 'Earn XP, level up, and keep a gentle daily rhythm. Ten focused minutes is a full day’s quest.',
  },
];

export function Onboarding({ onComplete, onOpenAuth, signedInName = null, onOpenAccount }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<number>(DEFAULT_DAILY_GOAL);

  const next = () => {
    if (step < 2) {
      setStep((value) => value + 1);
      return;
    }
    onComplete(goal);
  };

  return (
    <div className="onboarding">
      <aside className="onboarding__art" aria-hidden="true">
        <div className="onboarding__sun" />
        <svg className="onboarding__hills" viewBox="0 0 800 440" preserveAspectRatio="none">
          <path
            d="M0 310 C 110 225, 225 195, 340 262 C 452 328, 545 232, 655 182 C 722 152, 770 170, 800 190 L 800 440 L 0 440 Z"
            fill="#33456a"
            opacity="0.55"
          />
          <path
            d="M0 356 C 140 288, 262 294, 382 334 C 502 374, 622 294, 800 316 L 800 440 L 0 440 Z"
            fill="#1f2940"
            opacity="0.92"
          />
          <path d="M0 390 C 160 350, 302 368, 470 392 C 612 412, 724 378, 800 380 L 800 440 L 0 440 Z" fill="#121723" />
        </svg>
        <div className="onboarding__art-brand">
          <Brand />
        </div>
        <div className="onboarding__kanji" lang="ja">
          日本語
        </div>
        <span className="kana-tile kana-tile--1" lang="ja">
          あ
        </span>
        <span className="kana-tile kana-tile--2" lang="ja">
          カ
        </span>
        <span className="kana-tile kana-tile--3" lang="ja">
          日
        </span>
        <span className="kana-tile kana-tile--4" lang="ja">
          の
        </span>
        <p className="onboarding__quote">
          “Fall seven times, stand up eight.”
          <span lang="ja">七転び八起き</span>
        </p>
      </aside>

      <main className="onboarding__panel">
        <div className="onboarding__top">
          <div className="onboarding__top-brand">
            <Brand compact />
          </div>
          <div className="onboarding__top-actions">
            {signedInName ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={onOpenAccount}>
                <Icon name="user" size={15} /> {signedInName}
              </button>
            ) : (
              <>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => onOpenAuth('login')}>
                  <Icon name="user" size={15} /> Log in
                </button>
                <button type="button" className="btn btn--secondary btn--sm" onClick={() => onOpenAuth('register')}>
                  Create account
                </button>
              </>
            )}
            <span className="onboarding__stepcount">Step {step + 1} of 3</span>
          </div>
        </div>

        <div className="onboarding__body" key={step}>
          {step === 0 && (
            <section className="onboarding__step">
              <p className="eyebrow">WELCOME · ようこそ</p>
              <h1 className="onboarding__title">
                Learn Japanese,
                <br />
                one small quest at a time.
              </h1>
              <p className="onboarding__lead">
                From your very first あ to reading real short stories. A calm, structured path with playful
                practice, honest explanations and review that remembers what you learned.
              </p>
              <ul className="welcome-facts">
                <li>
                  <span className="welcome-facts__icon">
                    <Icon name="check" size={15} />
                  </span>
                  <span>
                    <strong>54 bite-sized lessons</strong> across 9 scenic units
                  </span>
                </li>
                <li>
                  <span className="welcome-facts__icon">
                    <Icon name="check" size={15} />
                  </span>
                  <span>
                    <strong>354 practice items</strong> — kana, words, grammar and reading
                  </span>
                </li>
                <li>
                  <span className="welcome-facts__icon">
                    <Icon name="check" size={15} />
                  </span>
                  <span>
                    <strong>Play as a guest or sign in</strong> — progress stays on this computer and resumes where you
                    left off
                  </span>
                </li>
              </ul>
              <div className="welcome-stamps" aria-label="What you will learn">
                <span className="stamp-chip">ひらがな</span>
                <span className="stamp-chip">カタカナ</span>
                <span className="stamp-chip">ことば</span>
                <span className="stamp-chip">ぶんぽう</span>
                <span className="stamp-chip">どくかい</span>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="onboarding__step">
              <p className="eyebrow">DAILY RHYTHM · 毎日の目標</p>
              <h1 className="onboarding__title">How much Japanese fits your day?</h1>
              <p className="onboarding__lead">
                Pick a daily XP goal. It’s only a target for your streak — you can change it anytime in
                Settings, and every minute of practice still counts.
              </p>
              <div className="goal-options goal-options--cards" role="radiogroup" aria-label="Daily XP goal">
                {DAILY_GOALS.map((option) => {
                  const selected = goal === option.xp;
                  return (
                    <button
                      key={option.xp}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`goal-option goal-option--card ${selected ? 'is-selected' : ''}`}
                      onClick={() => setGoal(option.xp)}
                    >
                      <span className="goal-option__radio" aria-hidden="true">
                        {selected && <Icon name="check" size={13} />}
                      </span>
                      <span className="goal-option__mins">{option.minutes} min</span>
                      <span className="goal-option__label">{option.label}</span>
                      <span className="goal-option__blurb">{option.blurb}</span>
                      <span className="goal-option__meta">{option.xp} XP a day</span>
                    </button>
                  );
                })}
              </div>
              <p className="onboarding__soft-note">
                <Icon name="leaf" size={16} /> A single lesson usually earns 80–120 XP, so even the steadiest
                goal is one sitting.
              </p>
            </section>
          )}

          {step === 2 && (
            <section className="onboarding__step">
              <p className="eyebrow">HOW IT WORKS · しくみ</p>
              <h1 className="onboarding__title">Small steps. Memory that lasts.</h1>
              <p className="onboarding__lead">
                Nihongo Quest is built around four simple ideas. That’s all you need to know before your first
                lesson.
              </p>
              <div className="how-grid">
                {HOW_IT_WORKS.map((item) => (
                  <article className="how-card" key={item.title}>
                    <span className="how-card__icon">
                      <Icon name={item.icon} size={20} />
                    </span>
                    <div>
                      <h2 className="how-card__title">{item.title}</h2>
                      <p className="how-card__body">{item.body}</p>
                    </div>
                  </article>
                ))}
              </div>
              <p className="onboarding__soft-note">
                <Icon name="info" size={16} /> Your daily goal:{' '}
                <strong>{DAILY_GOALS.find((option) => option.xp === goal)?.label ?? 'Steady pace'}</strong> ·{' '}
                {goal} XP. Let’s begin with あ.
              </p>
            </section>
          )}
        </div>

        <footer className="onboarding__footer">
          <div className="onboarding__dots" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <span key={index} className={`onboarding__dot ${index === step ? 'is-active' : ''}`} />
            ))}
          </div>
          <div className="onboarding__actions">
            {step > 0 && (
              <button type="button" className="btn btn--ghost" onClick={() => setStep((value) => Math.max(0, value - 1))}>
                <Icon name="arrowLeft" size={18} /> Back
              </button>
            )}
            <button type="button" className="btn btn--primary btn--lg" onClick={next}>
              {step === 0 ? 'Start the climb' : step === 1 ? 'Continue' : 'Begin learning'}
              <Icon name="arrowRight" size={18} />
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
}
