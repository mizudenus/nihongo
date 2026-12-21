import { useEffect } from 'react';
import { PRONUNCIATION_NOTICE_ENABLE } from '../game/pronunciation';
import { usePronunciationNotice } from '../game/useJapaneseSpeech';
import { Icon } from './Icon';

const AUTO_DISMISS_MS = 8000;

/**
 * Global, polite status toast explaining why a pronunciation could not play and
 * what to do. When an automatic first attempt is blocked, it offers a one-tap
 * "Enable sound" action that retries inside the tap gesture.
 */
export function PronunciationNotice() {
  const { notice, needsEnable, enable, dismiss } = usePronunciationNotice();
  const showingEnable = !notice && needsEnable;
  const showing = notice !== null || needsEnable;

  useEffect(() => {
    if (!notice) return undefined;
    const id = window.setTimeout(() => dismiss(), AUTO_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [notice, dismiss]);

  if (!showing) return null;

  return (
    <div
      className={`pronounce-notice${showingEnable ? ' pronounce-notice--enable' : ''}`}
      role="status"
      aria-live="polite"
      data-pronounce-state={showingEnable ? 'enable' : 'notice'}
    >
      <span className="pronounce-notice__icon" aria-hidden="true">
        <Icon name="volumeOff" size={18} />
      </span>
      <p className="pronounce-notice__text">
        {showingEnable ? PRONUNCIATION_NOTICE_ENABLE : notice}
      </p>
      {showingEnable && (
        <button type="button" className="pronounce-notice__action" onClick={enable}>
          <Icon name="volume" size={16} /> Enable sound
        </button>
      )}
      <button
        type="button"
        className="pronounce-notice__close"
        onClick={dismiss}
        aria-label="Dismiss pronunciation notice"
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
