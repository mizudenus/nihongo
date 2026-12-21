import type { ReactNode } from 'react';
import { computeStreak } from '../game/dates';
import { levelInfo } from '../game/leveling';
import { dueItems } from '../game/progress';
import { useNow } from '../game/useNow';
import { useApp } from '../store/AppContext';
import { Brand } from './Brand';
import { Icon, type IconName } from './Icon';
import { ProgressRing } from './ProgressRing';

export type View = 'learn' | 'jlpt' | 'anime' | 'review' | 'dojo' | 'progress';

interface LayoutProps {
  view: View;
  onNavigate: (view: View) => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  onOpenAccount: () => void;
  resumeSlot?: ReactNode;
  children: ReactNode;
}

const NAV: { id: View; label: string; jp: string; icon: IconName }[] = [
  { id: 'learn', label: 'Learn', jp: 'まなぶ', icon: 'path' },
  { id: 'jlpt', label: 'Levels', jp: 'レベル', icon: 'levels' },
  { id: 'anime', label: 'Anime Lab', jp: 'アニメ', icon: 'anime' },
  { id: 'review', label: 'Review', jp: 'ふくしゅう', icon: 'review' },
  { id: 'dojo', label: 'Dojo', jp: 'どうじょう', icon: 'dojo' },
  { id: 'progress', label: 'Progress', jp: 'せいか', icon: 'progress' },
];

export function Layout({
  view,
  onNavigate,
  onOpenHelp,
  onOpenSettings,
  onOpenAuth,
  onOpenAccount,
  resumeSlot,
  children,
}: LayoutProps) {
  const { state, user, logout, syncStatus, syncLabel, serverAvailable } = useApp();
  const now = useNow(30000);
  const level = levelInfo(state.xp);
  const streak = computeStreak(state.daily, now);
  const dueCount = dueItems(state, now).length;
  const offline = syncStatus === 'offline' || !serverAvailable;

  const navigate = (next: View) => {
    onNavigate(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Primary">
        <div className="sidebar__brand">
          <Brand onClick={() => navigate('learn')} />
        </div>

        <nav className="sidebar__nav" aria-label="Main navigation">
          {NAV.map((item) => {
            const active = view === item.id;
            const label = item.id === 'review' && dueCount > 0 ? `${item.label}, ${dueCount} due` : item.label;
            return (
              <button
                key={item.id}
                type="button"
                className={`side-nav ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                onClick={() => navigate(item.id)}
              >
                <span className="side-nav__icon">
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="side-nav__text">
                  <span className="side-nav__label">{item.label}</span>
                  <span className="side-nav__jp" lang="ja">
                    {item.jp}
                  </span>
                </span>
                {item.id === 'review' && dueCount > 0 && (
                  <span className="side-nav__badge" aria-hidden="true">
                    {dueCount > 99 ? '99+' : dueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar__account">
          {user ? (
            <>
              <button
                type="button"
                className="account-chip"
                onClick={onOpenAccount}
                aria-label={`Account: ${user.username}`}
              >
                <span className="account-chip__avatar" aria-hidden="true">
                  <Icon name="user" size={18} />
                </span>
                <span className="account-chip__text">
                  <span className="account-chip__name">{user.username}</span>
                  <span className="account-chip__meta" data-sync-status={syncStatus}>
                    <Icon name={offline ? 'cloudOff' : 'cloud'} size={13} /> {syncLabel}
                  </span>
                </span>
              </button>
              <button type="button" className="account-logout" onClick={() => void logout()}>
                <Icon name="logout" size={15} /> Log out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="account-chip account-chip--guest"
              onClick={onOpenAuth}
              aria-label="Log in or create account"
            >
              <span className="account-chip__avatar" aria-hidden="true">
                <Icon name="user" size={18} />
              </span>
              <span className="account-chip__text">
                <span className="account-chip__name">Log in or create account</span>
                <span className="account-chip__meta" data-sync-status={syncStatus}>
                  <Icon name={offline ? 'cloudOff' : 'cloud'} size={13} /> {syncLabel}
                </span>
              </span>
            </button>
          )}
        </div>

        <div className="sidebar__quote" aria-hidden="true">
          <span className="sidebar__quote-jp" lang="ja">
            継続は力なり
          </span>
          <span className="sidebar__quote-en">Consistency is strength.</span>
        </div>

        <div className="sidebar__foot">
          <div className="level-card">
            <ProgressRing
              progress={level.progress}
              size={58}
              stroke={5}
              color="#f1c37a"
              track="rgba(255, 255, 255, 0.14)"
              label={`Level ${level.level}: ${Math.round(level.progress * 100)} percent toward level ${level.level + 1}`}
            >
              <span className="level-card__num" aria-hidden="true">
                {level.level}
              </span>
            </ProgressRing>
            <div className="level-card__text">
              <p className="level-card__eyebrow">Level {level.level}</p>
              <p className="level-card__title">{level.title}</p>
              <p className="level-card__xp">
                {level.xpIntoLevel} / {level.xpForNext} XP
              </p>
            </div>
          </div>
          <div className="sidebar__utils">
            <button type="button" className="side-util" onClick={onOpenHelp}>
              <Icon name="help" size={18} />
              <span>How to play</span>
            </button>
            <button type="button" className="side-util" onClick={onOpenSettings}>
              <Icon name="settings" size={18} />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </aside>

      <header className="mobile-top">
        <Brand compact onClick={() => navigate('learn')} />
        <div className="mobile-top__right">
          <span className="streak-pill" aria-label={`${streak} day streak`}>
            <Icon name="flame" size={16} filled />
            <span>{streak}</span>
          </span>
          {user && (
            <span className={`mobile-sync ${offline ? 'is-offline' : ''}`} data-sync-status={syncStatus}>
              {syncLabel}
            </span>
          )}
          <button type="button" className="icon-btn" onClick={onOpenSettings} aria-label="Settings">
            <Icon name="settings" size={20} />
          </button>
          <button
            type="button"
            className="mobile-account-btn"
            onClick={user ? onOpenAccount : onOpenAuth}
            aria-label={user ? `Account: ${user.username}` : 'Log in or create account'}
            data-sync-status={syncStatus}
          >
            <Icon name={offline ? 'cloudOff' : 'user'} size={20} />
          </button>
        </div>
      </header>

      <main id="main-content" className="main" tabIndex={-1}>
        {resumeSlot}
        {children}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {NAV.map((item) => {
          const active = view === item.id;
          const label = item.id === 'review' && dueCount > 0 ? `${item.label}, ${dueCount} due` : item.label;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav__btn ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              onClick={() => navigate(item.id)}
            >
              <span className="bottom-nav__icon">
                <Icon name={item.icon} size={21} />
                {item.id === 'review' && dueCount > 0 && (
                  <span className="bottom-nav__badge" aria-hidden="true">
                    {dueCount > 9 ? '9+' : dueCount}
                  </span>
                )}
              </span>
              <span className="bottom-nav__label">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
