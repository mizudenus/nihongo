import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountDialog } from './components/AccountDialog';
import { HelpDialog, ResetDialog, SettingsDialog } from './components/AppDialogs';
import { AuthDialog } from './components/AuthDialog';
import { BackupDialog } from './components/BackupDialog';
import { Brand } from './components/Brand';
import { Icon } from './components/Icon';
import { Layout } from './components/Layout';
import { PronunciationNotice } from './components/PronunciationNotice';
import { ResumeCard } from './components/ResumeCard';
import { ANIME_EPISODE_BY_ID } from './data/anime';
import { startAutoCue, type InitialAutoCue } from './game/autoSpeak';
import { isLessonUnlocked } from './game/progress';
import { createInitialSessionSnapshot, type PersistedSession } from './game/sessionResume';
import { buildCustomSession, buildLessonSession, buildSmartReviewSession, type SessionConfig } from './game/session';
import { AnimeLabPage } from './pages/AnimeLabPage';
import { AnimePlayer, AnimeResultScreen, type AnimeResult } from './pages/AnimePlayer';
import { DojoPage } from './pages/DojoPage';
import { JlptPage } from './pages/JlptPage';
import { LearnPage } from './pages/LearnPage';
import { Onboarding } from './pages/Onboarding';
import { ProgressPage } from './pages/ProgressPage';
import { ReviewPage } from './pages/ReviewPage';
import { SessionPlayer } from './pages/SessionPlayer';
import { useApp } from './store/AppContext';
import type { AppScreen } from './store/state';

interface LiveSession {
  initial: PersistedSession;
  config: SessionConfig;
  runId: number;
}

function screenForMode(mode: SessionConfig['mode'] | undefined): AppScreen {
  if (mode === 'review') return 'review';
  if (mode === 'listening' || mode === 'grammar') return 'dojo';
  return 'learn';
}

function screenForConfig(config: SessionConfig | undefined): AppScreen {
  if (!config) return 'learn';
  if (config.mode === 'lesson' && config.returnTo === 'jlpt') return 'jlpt';
  return screenForMode(config.mode);
}

export default function App() {
  const { authReady, profileKey } = useApp();

  if (!authReady) {
    return (
      <div className="app-splash" role="status" aria-live="polite">
        <Brand />
        <p>Loading your progress…</p>
      </div>
    );
  }

  return <AppInner key={profileKey} />;
}

function AppInner() {
  const { state, dispatch, user, authNotice, dismissAuthNotice } = useApp();
  const [liveSession, setLiveSession] = useState<LiveSession | null>(() =>
    state.sessionOpen && state.activeSession
      ? { initial: state.activeSession, config: state.activeSession.config, runId: 0 }
      : null,
  );
  const pendingAutoRef = useRef<InitialAutoCue | null>(null);
  const runCounterRef = useRef(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [animeResult, setAnimeResult] = useState<AnimeResult | null>(null);

  const nextRun = () => {
    runCounterRef.current += 1;
    return runCounterRef.current;
  };

  const openAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const openAccount = () => {
    if (user) setAccountOpen(true);
    else openAuth('login');
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state.screen, liveSession?.runId]);

  const onPersist = useCallback(
    (session: PersistedSession) => {
      dispatch({ type: 'UPDATE_SESSION', session });
    },
    [dispatch],
  );

  const onComplete = useCallback(() => {
    pendingAutoRef.current = null;
    dispatch({ type: 'CLEAR_SESSION' });
  }, [dispatch]);

  const cueForSnapshot = (snapshot: PersistedSession): InitialAutoCue | null => {
    if (!state.autoSpeak || snapshot.phase !== 'answer') return null;
    const first = snapshot.queue[0];
    return first ? startAutoCue(first.key, first.question) : null;
  };

  const launchSession = (config: SessionConfig, snapshot?: PersistedSession) => {
    const firstCompletion =
      config.mode === 'lesson' && !!config.lessonId && !state.lessons[config.lessonId]?.completed;
    const initial = snapshot ?? createInitialSessionSnapshot(config, firstCompletion);
    // Start the first cue here, inside the click handler, before React mounts the session.
    pendingAutoRef.current = cueForSnapshot(initial);
    dispatch({ type: 'START_SESSION', session: initial });
    setLiveSession({ initial, config, runId: nextRun() });
  };

  const completeOnboarding = (goal: number) => {
    dispatch({ type: 'COMPLETE_ONBOARDING', goal, now: Date.now() });
    dispatch({ type: 'SET_SCREEN', screen: 'learn' });
  };

  const startLesson = (lessonId: string) => {
    if (!isLessonUnlocked(state, lessonId)) return;
    launchSession(buildLessonSession(lessonId, state));
  };

  const startReview = () => {
    const next = buildSmartReviewSession(state);
    if (next) {
      launchSession(next);
      return;
    }
    pendingAutoRef.current = null;
    setLiveSession(null);
    dispatch({ type: 'SET_SCREEN', screen: 'review' });
  };

  const startCustom = (kind: 'listening' | 'grammar') => {
    const next = buildCustomSession(kind, state);
    if (next) launchSession(next);
  };

  const resumeSession = () => {
    const snapshot = state.activeSession;
    if (!snapshot) return;
    launchSession(snapshot.config, snapshot);
  };

  const restartSession = () => {
    const snapshot = state.activeSession;
    if (!snapshot) return;
    launchSession(snapshot.config);
  };

  const discardSession = () => {
    pendingAutoRef.current = null;
    dispatch({ type: 'CLEAR_SESSION' });
  };

  const exitSession = () => {
    const config = liveSession?.config ?? state.activeSession?.config;
    pendingAutoRef.current = null;
    setLiveSession(null);
    dispatch({ type: 'PAUSE_SESSION', screen: screenForConfig(config) });
  };

  const nextLesson = (lessonId: string) => {
    if (!isLessonUnlocked(state, lessonId)) {
      pendingAutoRef.current = null;
      setLiveSession(null);
      dispatch({ type: 'SET_SCREEN', screen: 'learn' });
      return;
    }
    launchSession(buildLessonSession(lessonId, state));
  };

  const goReview = () => {
    pendingAutoRef.current = null;
    setLiveSession(null);
    dispatch({ type: 'SET_SCREEN', screen: 'review' });
  };

  const goLearn = () => {
    pendingAutoRef.current = null;
    setLiveSession(null);
    dispatch({ type: 'SET_SCREEN', screen: 'learn' });
  };

  const goJlpt = () => {
    pendingAutoRef.current = null;
    setLiveSession(null);
    dispatch({ type: 'SET_SCREEN', screen: 'jlpt' });
  };

  const navigate = (screen: AppScreen) => {
    setAnimeResult(null);
    dispatch({ type: 'SET_SCREEN', screen });
  };

  const confirmReset = () => {
    pendingAutoRef.current = null;
    setLiveSession(null);
    dispatch({ type: 'RESET', now: Date.now() });
    setResetOpen(false);
    setAccountOpen(false);
  };

  const notice = authNotice ? (
    <div className="auth-notice" role="status" aria-live="polite">
      <span className="auth-notice__icon" aria-hidden="true">
        <Icon name="info" size={17} />
      </span>
      <p>{authNotice}</p>
      <button
        type="button"
        className="auth-notice__close"
        onClick={dismissAuthNotice}
        aria-label="Dismiss account notice"
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  ) : null;

  if (!state.onboarded) {
    return (
      <>
        <Onboarding
          onComplete={completeOnboarding}
          onOpenAuth={openAuth}
          signedInName={user?.username ?? null}
          onOpenAccount={() => setAccountOpen(true)}
        />
        {notice}
        <AuthDialog
          open={authOpen}
          mode={authMode}
          onModeChange={setAuthMode}
          onClose={() => setAuthOpen(false)}
        />
        <AccountDialog open={accountOpen} onClose={() => setAccountOpen(false)} />
        <BackupDialog />
        <PronunciationNotice />
      </>
    );
  }

  const openAnimeEpisodeId = state.anime.openEpisodeId;
  const animeOpen =
    openAnimeEpisodeId !== null &&
    state.anime.resume?.episodeId === openAnimeEpisodeId &&
    ANIME_EPISODE_BY_ID[openAnimeEpisodeId] !== undefined;

  return (
    <>
      {liveSession ? (
        <SessionPlayer
          key={`${liveSession.config.id}:${liveSession.runId}`}
          config={liveSession.config}
          initial={liveSession.initial}
          initialAuto={pendingAutoRef.current}
          onPersist={onPersist}
          onComplete={onComplete}
          onExit={exitSession}
          onNextLesson={nextLesson}
          onStartReview={startReview}
          onGoLearn={goLearn}
          onGoJlpt={goJlpt}
          onGoReview={goReview}
        />
      ) : animeOpen && openAnimeEpisodeId ? (
        <AnimePlayer
          episodeId={openAnimeEpisodeId}
          onComplete={(result) => setAnimeResult(result)}
          onExit={() => setAnimeResult(null)}
        />
      ) : animeResult ? (
        <AnimeResultScreen
          result={animeResult}
          onNext={(episodeId) => {
            setAnimeResult(null);
            dispatch({ type: 'ANIME_OPEN_EPISODE', episodeId, now: Date.now() });
          }}
          onBackToLab={() => {
            setAnimeResult(null);
            dispatch({ type: 'ANIME_CLOSE_EPISODE' });
            dispatch({ type: 'SET_SCREEN', screen: 'anime' });
          }}
        />
      ) : (
        <Layout
          view={state.screen}
          onNavigate={navigate}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenAuth={() => openAuth('login')}
          onOpenAccount={openAccount}
          resumeSlot={
            state.activeSession ? (
              <ResumeCard onResume={resumeSession} onRestart={restartSession} onDiscard={discardSession} />
            ) : null
          }
        >
          {state.screen === 'learn' && (
            <LearnPage onStartLesson={startLesson} onStartReview={startReview} onGoReview={goReview} />
          )}
          {state.screen === 'jlpt' && <JlptPage onStartLesson={startLesson} onGoLearn={goLearn} />}
          {state.screen === 'anime' && <AnimeLabPage />}
          {state.screen === 'review' && <ReviewPage onStartReview={startReview} onGoLearn={goLearn} />}
          {state.screen === 'dojo' && <DojoPage onStartCustom={startCustom} />}
          {state.screen === 'progress' && <ProgressPage onRequestReset={() => setResetOpen(true)} />}
        </Layout>
      )}
      {notice}
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenHelp={() => {
          setSettingsOpen(false);
          setHelpOpen(true);
        }}
        onOpenAccount={() => {
          setSettingsOpen(false);
          if (user) setAccountOpen(true);
          else openAuth('login');
        }}
        onRequestReset={() => {
          setSettingsOpen(false);
          setResetOpen(true);
        }}
      />
      <ResetDialog open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={confirmReset} />
      <AuthDialog
        open={authOpen}
        mode={authMode}
        onModeChange={setAuthMode}
        onClose={() => setAuthOpen(false)}
      />
      <AccountDialog open={accountOpen} onClose={() => setAccountOpen(false)} />
      <BackupDialog />
      <PronunciationNotice />
    </>
  );
}
