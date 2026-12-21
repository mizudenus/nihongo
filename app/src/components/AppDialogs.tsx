import { DAILY_GOALS } from '../game/mastery';
import { useJapaneseSpeech } from '../game/useJapaneseSpeech';
import { useApp } from '../store/AppContext';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface OpenProps {
  open: boolean;
  onClose: () => void;
}

export function HelpDialog({ open, onClose }: OpenProps) {
  return (
    <Modal open={open} onClose={onClose} title="How to play" eyebrow="GUIDE · あそびかた" size="lg">
      <div className="prose">
        <section>
          <h3>The loop</h3>
          <p>
            Follow the path from top to bottom. Each lesson takes about three to four minutes and mixes new items
            with a little review. Finish a lesson and the next one opens — every step builds on the last.
          </p>
        </section>
        <section>
          <h3>Four ways to practice</h3>
          <ul className="prose-list">
            <li>
              <strong>Lessons</strong> introduce kana, vocabulary, grammar and short reading passages with
              furigana and English support.
            </li>
            <li>
              <strong>Smart Review</strong> uses spaced repetition. Items you have seen return when they are due;
              if nothing is due, it strengthens your weakest items instead.
            </li>
            <li>
              <strong>Kana Blitz &amp; Kana Pairs</strong> in the Dojo are quick arcade rounds for kana you have
              unlocked. They earn XP and track your personal bests.
            </li>
            <li>
              <strong>Listening Lounge &amp; Grammar Gym</strong> turn seen vocabulary and unlocked grammar rules
              into extra listening and sentence-building practice.
            </li>
          </ul>
        </section>
        <section>
          <h3>Hearts &amp; second chances</h3>
          <p>
            You start each session with three hearts. A first miss costs one heart, shows the explanation right
            away, and queues that question to come back later in the same session. If you get it right on the
            retry you earn +5 XP, and retries never cost a heart. When your hearts reach zero, take a breath —
            they refill to three for free, as often as you need.
          </p>
        </section>
        <section>
          <h3>Memory stages</h3>
          <p>
            Every kana, word, grammar rule and passage climbs six stages:{' '}
            <strong>New → Sprout → Familiar → Adept → Skilled → Mastered</strong>. A correct answer moves it up
            one stage and schedules the next review — from 12 hours, to 1, 3, 7 and finally 14 days. A miss
            drops it down one stage and brings it back straight away.
          </p>
        </section>
        <section>
          <h3>XP, levels &amp; streaks</h3>
          <ul className="prose-list">
            <li>+10 XP for a correct first try, +5 XP for a corrected retry.</li>
            <li>+20 XP the first time you complete a lesson, and +10 XP for finishing a practice session.</li>
            <li>Your daily goal is the XP you earn today. Meet it on consecutive days to grow a streak — a day in progress never breaks it.</li>
            <li>Levels unlock titles, from Curious Beginner to Nihongo Master.</li>
          </ul>
        </section>
        <section>
          <h3>Keyboard shortcuts</h3>
          <div className="shortcut-grid">
            <div>
              <kbd>1</kbd> – <kbd>4</kbd>
            </div>
            <div>Pick an answer in multiple choice</div>
            <div>
              <kbd>Enter</kbd>
            </div>
            <div>Continue after feedback, or check a typed or built answer</div>
            <div>
              <kbd>Space</kbd>
            </div>
            <div>Replay the audio in a listening question</div>
            <div>
              <kbd>Tab</kbd>
            </div>
            <div>Move through answers, tiles and buttons</div>
            <div>
              <kbd>Esc</kbd>
            </div>
            <div>Close dialogs and menus</div>
          </div>
        </section>
        <section>
          <h3>Pronunciation &amp; audio</h3>
          <p>
            Every vocabulary word has a built-in recorded pronunciation, and speaker buttons let you hear words,
            prompts, answer choices and reading lines whenever you like. By default the app also pronounces
            vocabulary words and Japanese answers automatically as they appear or are revealed — never before you
            answer. You can turn automatic pronunciation off in Settings and still use any speaker button.
          </p>
          <p>
            Vocabulary clips play from the built-in audio. Japanese sentences and other text use your browser’s
            speech synthesis with a Japanese voice (such as Kyoko on macOS). If the sound is blocked on first load,
            tap the speaker or the one-tap “Enable sound” prompt to play it. If no Japanese voice is installed, a
            note explains that other Japanese text cannot be spoken yet.
          </p>
        </section>
        <section>
          <h3>Accounts &amp; picking up where you left off</h3>
          <p>
            Playing as a guest needs no account and saves progress in this browser. You can also create a local
            account from the welcome screen or the header. Accounts and their saved progress live only on the
            Nihongo Quest server running on this computer — there are no third-party services and nothing leaves
            your machine.
          </p>
          <p>
            You can stop in the middle of a lesson, close the tab, or sign in from another browser on this computer
            and continue at the exact question, with your hearts, score and current card state restored. A Continue
            card appears whenever a session is paused, with options to resume, restart or discard it.
          </p>
        </section>
        <section>
          <h3>Offline &amp; privacy</h3>
          <p>
            XP, mastery, streak and lesson progress are cached in this browser’s local storage, so the app keeps
            working offline. When signed in, changes sync to the local server as you go and catch up when the server
            is back. Vocabulary audio plays on any device without a Japanese voice; longer Japanese sentences use
            your browser’s built-in Japanese voice when one is installed. You can reset the current profile from
            Settings.
          </p>
        </section>
      </div>
    </Modal>
  );
}

interface SettingsDialogProps extends OpenProps {
  onOpenHelp: () => void;
  onOpenAccount: () => void;
  onRequestReset: () => void;
}

export function SettingsDialog({ open, onClose, onOpenHelp, onOpenAccount, onRequestReset }: SettingsDialogProps) {
  const { state, dispatch, user, syncLabel } = useApp();
  const speech = useJapaneseSpeech();
  const now = Date.now();

  return (
    <Modal open={open} onClose={onClose} title="Settings" eyebrow="PREFERENCES · せってい" size="md">
      <div className="settings">
        <section className="settings__section">
          <div className="settings__head">
            <h3>Daily XP goal</h3>
            <p>How much practice fits a normal day? Your streak counts days that reach this goal.</p>
          </div>
          <div className="goal-options goal-options--compact" role="radiogroup" aria-label="Daily XP goal">
            {DAILY_GOALS.map((option) => {
              const selected = state.dailyGoal === option.xp;
              return (
                <button
                  key={option.xp}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`goal-option ${selected ? 'is-selected' : ''}`}
                  onClick={() => dispatch({ type: 'SET_DAILY_GOAL', goal: option.xp, now })}
                >
                  <span className="goal-option__radio" aria-hidden="true">
                    {selected && <Icon name="check" size={13} />}
                  </span>
                  <span className="goal-option__label">{option.label}</span>
                  <span className="goal-option__meta">
                    {option.xp} XP · {option.minutes} min
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="settings__section">
          <div className="settings__row">
            <div className="settings__head">
              <h3 id="sfx-label">Sound effects</h3>
              <p>Soft chimes for correct answers, refills and finished sessions.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.sfx}
              aria-labelledby="sfx-label"
              className={`switch ${state.sfx ? 'is-on' : ''}`}
              onClick={() => dispatch({ type: 'TOGGLE_SFX' })}
            >
              <span className="switch__thumb">
                <Icon name={state.sfx ? 'volume' : 'volumeOff'} size={14} />
              </span>
              <span className="switch__text">{state.sfx ? 'On' : 'Off'}</span>
            </button>
          </div>
        </section>

        <section className="settings__section">
          <div className="settings__row">
            <div className="settings__head">
              <h3 id="auto-speak-label">Speak words automatically</h3>
              <p>
                Pronounce vocabulary words and Japanese answers when they appear or are revealed. Speaker buttons
                keep working either way.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.autoSpeak}
              aria-labelledby="auto-speak-label"
              className={`switch ${state.autoSpeak ? 'is-on' : ''}`}
              onClick={() => dispatch({ type: 'TOGGLE_AUTO_SPEAK' })}
            >
              <span className="switch__thumb">
                <Icon name={state.autoSpeak ? 'volume' : 'volumeOff'} size={14} />
              </span>
              <span className="switch__text">{state.autoSpeak ? 'On' : 'Off'}</span>
            </button>
          </div>
          <p className="settings__voice" role="status">
            <Icon name={speech.voiceAvailable ? 'volume' : 'info'} size={14} />{' '}
            {speech.voiceAvailable
              ? `Japanese browser voice ready${speech.voiceName ? `: ${speech.voiceName}` : ''}. Vocabulary words use the built-in clips first.`
              : 'No Japanese browser voice detected — vocabulary words still play from the built-in audio.'}
          </p>
        </section>

        <section className="settings__section">
          <div className="settings__row">
            <div className="settings__head">
              <h3>{user ? `Account: ${user.username}` : 'Local account'}</h3>
              <p>
                {user
                  ? `Sync: ${syncLabel}. Progress resumes on any browser on this computer when you sign in.`
                  : 'Playing as a guest. Sign in or create an account to keep progress on the local server and resume anywhere on this computer.'}
              </p>
            </div>
            <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenAccount}>
              <Icon name="user" size={16} /> {user ? 'Account' : 'Log in'}
            </button>
          </div>
        </section>

        <section className="settings__section">
          <div className="settings__row">
            <div className="settings__head">
              <h3>How to play</h3>
              <p>Revisit hearts, mastery stages, scoring and keyboard shortcuts.</p>
            </div>
            <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenHelp}>
              <Icon name="help" size={16} /> Open guide
            </button>
          </div>
        </section>

        <section className="settings__section settings__section--danger">
          <div className="settings__row">
            <div className="settings__head">
              <h3>Start fresh</h3>
              <p>
                Erase lessons, XP, mastery, streak and arcade scores for the current profile
                {user ? ` (${user.username})` : ' (guest)'} stored in this browser{user ? ' and its local account' : ''}.
              </p>
            </div>
            <button type="button" className="btn btn--danger-outline btn--sm" onClick={onRequestReset}>
              <Icon name="reset" size={16} /> Reset…
            </button>
          </div>
        </section>

        <p className="settings__foot">
          <Icon name="info" size={15} />{' '}
          {user
            ? 'No cloud sync — your account and progress stay on this computer.'
            : 'No account needed — progress stays in this browser. You can sign in anytime.'}
        </p>
      </div>
    </Modal>
  );
}

interface ResetDialogProps extends OpenProps {
  onConfirm: () => void;
}

export function ResetDialog({ open, onClose, onConfirm }: ResetDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="Reset all progress?" eyebrow="START FRESH" size="sm">
      <div className="confirm">
        <div className="confirm__icon" aria-hidden="true">
          <Icon name="reset" size={26} />
        </div>
        <p>
          This permanently clears every completed lesson, XP point, mastery stage, streak day and arcade score for
          the current profile (guest or signed-in account) — including its saved copy on the local server. You’ll
          return to the welcome screen and start from あ.
        </p>
        <p className="confirm__note">This cannot be undone.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Keep my progress
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm}>
            <Icon name="reset" size={16} /> Erase everything
          </button>
        </div>
      </div>
    </Modal>
  );
}
