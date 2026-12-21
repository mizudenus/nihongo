import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { PassageView } from '../components/PassageView';
import { ProgressRing } from '../components/ProgressRing';
import { SpeakButton } from '../components/SpeakButton';
import { playSfx } from '../game/audio';
import { autoCueForQuestion, autoCueKey, startAutoCue, type InitialAutoCue } from '../game/autoSpeak';
import { langFor } from '../game/format';
import {
  HEARTS_PER_SESSION,
  XP_LESSON_BONUS,
  XP_PER_CORRECT,
  XP_PER_RETRY,
  XP_SESSION_BONUS,
} from '../game/mastery';
import { isLessonUnlocked, nextLessonAfter } from '../game/progress';
import { hasBundledAudio, type SpeechCue } from '../game/pronunciation';
import {
  gradeTypedAnswer,
  normalizeJapaneseAnswer,
  type ChoiceQuestion,
  type Question,
  type QuestionDetail,
  type TypeQuestion,
} from '../game/questions';
import type { SessionConfig } from '../game/session';
import type { PersistedPhase, PersistedSession } from '../game/sessionResume';
import { useJapaneseSpeech } from '../game/useJapaneseSpeech';
import { useApp } from '../store/AppContext';

export interface SessionPlayerProps {
  config: SessionConfig;
  /** Saved snapshot to resume from (same config id), if any. */
  initial?: PersistedSession | null;
  /** Auto cue already started synchronously by the click handler that mounted this session. */
  initialAuto?: InitialAutoCue | null;
  onPersist: (session: PersistedSession) => void;
  onComplete: () => void;
  onExit: () => void;
  onNextLesson: (lessonId: string) => void;
  onStartReview: () => void;
  onGoLearn: () => void;
  onGoJlpt: () => void;
  onGoReview: () => void;
}

interface QueueEntry {
  key: string;
  question: Question;
  isRetry: boolean;
}

interface FeedbackState {
  correct: boolean;
  isRetry: boolean;
  answer: string;
  xpGained: number;
  explanation: string;
  detail?: QuestionDetail;
  /** Japanese answer cue that can be replayed from the feedback panel. */
  speak?: SpeechCue;
}

type Phase = 'answer' | 'feedback' | 'breathe' | 'complete';

type MicState = 'idle' | 'requesting' | 'recording' | 'recorded' | 'denied' | 'unsupported' | 'error';

function choiceAnswerText(question: ChoiceQuestion, index: number): string {
  const option = question.options[index];
  return option.sub ? `${option.label} (${option.sub})` : option.label;
}

function cleanSentence(value: string): string {
  return value.replace(/[\s。．、,!?！？]/g, '');
}

function acceptedVariants(question: TypeQuestion): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [question.answer, ...question.accepted]) {
    const value = raw.trim();
    if (!value) continue;
    const key = normalizeJapaneseAnswer(value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out.slice(0, 4);
}

function isMediaRecorderSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function SessionPlayer({
  config,
  initial = null,
  initialAuto = null,
  onPersist,
  onComplete,
  onExit,
  onNextLesson,
  onStartReview,
  onGoLearn,
  onGoJlpt,
  onGoReview,
}: SessionPlayerProps) {
  const { state, dispatch } = useApp();
  const speech = useJapaneseSpeech();
  const resume = initial && initial.config.id === config.id ? initial : null;

  const [queue, setQueue] = useState<QueueEntry[]>(() =>
    resume
      ? resume.queue.map((entry) => ({ key: entry.key, question: entry.question, isRetry: entry.isRetry }))
      : config.questions.map((question, index) => ({
          key: `${question.qid}-${index}`,
          question,
          isRetry: false,
        })),
  );
  const [phase, setPhase] = useState<Phase>(() => (resume ? resume.phase : 'answer'));
  const [hearts, setHearts] = useState(() => (resume ? resume.hearts : HEARTS_PER_SESSION));
  const [selected, setSelected] = useState<number | null>(() => (resume ? resume.selected : null));
  const [typed, setTyped] = useState(() => (resume ? resume.typed : ''));
  const [picked, setPicked] = useState<number[]>(() => (resume ? resume.picked : []));
  const [feedback, setFeedback] = useState<FeedbackState | null>(() => (resume ? resume.feedback : null));
  const [showAudioText, setShowAudioText] = useState(() => (resume ? resume.showAudioText : false));
  const [audioFailed, setAudioFailed] = useState(false);
  const [audioNeedsTap, setAudioNeedsTap] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [answeredCount, setAnsweredCount] = useState(() => (resume ? resume.answeredCount : 0));
  const [firstCorrect, setFirstCorrect] = useState(() => (resume ? resume.firstCorrect : 0));
  const [wrongFirst, setWrongFirst] = useState(() => (resume ? resume.wrongFirst : 0));
  const [earnedXp, setEarnedXp] = useState(() => (resume ? resume.earnedXp : 0));
  const [accuracy, setAccuracy] = useState(0);
  const [bonusXp, setBonusXp] = useState(0);
  const [micState, setMicState] = useState<MicState>('idle');
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordingPlaying, setRecordingPlaying] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);

  const baseTotal = config.questions.length;
  const current = queue[0];
  const question = current?.question;
  const audio = question?.kind === 'choice' ? question.audio : undefined;
  const passage = question?.kind === 'choice' ? question.passage : undefined;
  const audioText = audio?.text;
  const audioFirst = audio?.revealAfter === true;
  const audioId = audio
    ? audio.audioId && hasBundledAudio(audio.audioId)
      ? audio.audioId
      : question && hasBundledAudio(question.itemId)
        ? question.itemId
        : undefined
    : undefined;
  const canPlayAudio = !!audioText && (!!audioId || speech.voiceAvailable);
  const speak = speech.speak;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingUrlRef = useRef<string | null>(null);
  const recordingAudioRef = useRef<HTMLAudioElement | null>(null);

  const srsDoneRef = useRef<Set<string>>(new Set(resume ? resume.srsDone : []));
  const retriedRef = useRef<Set<string>>(new Set(resume ? resume.retried : []));
  const finishedRef = useRef(false);
  const advancingRef = useRef(false);
  const autoHandledKeyRef = useRef<string | null>(initialAuto ? initialAuto.key : null);
  const xpRef = useRef(resume ? resume.earnedXp : 0);
  const continueRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const startedAtRef = useRef(resume ? resume.startedAt : Date.now());
  const firstCompletionRef = useRef(
    resume
      ? resume.firstCompletion
      : config.mode === 'lesson' && !!config.lessonId && !state.lessons[config.lessonId]?.completed,
  );
  const mountedRef = useRef(true);
  const entryKeyRef = useRef<string | undefined>(current?.key);
  const phaseRef = useRef<Phase>(phase);
  entryKeyRef.current = current?.key;
  phaseRef.current = phase;

  /** Start the auto cue for the entry now in the answer slot, synchronously when called from an event handler. */
  const triggerAuto = (entry: QueueEntry | undefined) => {
    if (!state.autoSpeak || !entry) return;
    const found = autoCueForQuestion(entry.question);
    if (!found) return;
    const key = autoCueKey(entry.key, found);
    if (autoHandledKeyRef.current === key) return;
    autoHandledKeyRef.current = key;
    phaseRef.current = 'answer';
    entryKeyRef.current = entry.key;
    const started = startAutoCue(entry.key, entry.question);
    if (!started) return;
    void started.result.then((result) => {
      if (result.ok || !mountedRef.current) return;
      if (phaseRef.current !== 'answer' || entryKeyRef.current !== entry.key) return;
      if (result.reason === 'blocked') {
        setAudioNeedsTap(true);
        return;
      }
      if (started.kind === 'listening') {
        setAudioFailed(true);
        setShowAudioText(true);
      }
    });
  };

  /** Stops the recorder, releases the microphone and revokes any local recording URL (no state updates). */
  const releaseMicResources = () => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder) {
      try {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // Recorder already stopped; nothing to release.
      }
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (recordingAudioRef.current) {
      try {
        recordingAudioRef.current.pause();
      } catch {
        // Ignore pause failures on detached elements.
      }
      recordingAudioRef.current = null;
    }
    if (recordingUrlRef.current) {
      URL.revokeObjectURL(recordingUrlRef.current);
      recordingUrlRef.current = null;
    }
    chunksRef.current = [];
  };

  const resetRecording = () => {
    releaseMicResources();
    setRecordingUrl(null);
    setRecordingPlaying(false);
    setMicState('idle');
  };

  const startRecording = async () => {
    if (phaseRef.current !== 'answer' || !current || current.question.kind !== 'speak') return;
    const entryKey = current.key;
    if (!isMediaRecorderSupported()) {
      setMicState('unsupported');
      return;
    }
    releaseMicResources();
    setRecordingUrl(null);
    setRecordingPlaying(false);
    setMicState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current || phaseRef.current !== 'answer' || entryKeyRef.current !== entryKey) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (streamRef.current) {
          for (const track of streamRef.current.getTracks()) track.stop();
          streamRef.current = null;
        }
        if (recorderRef.current === recorder) recorderRef.current = null;
        if (!mountedRef.current || blob.size === 0) {
          if (mountedRef.current && blob.size === 0) setMicState('error');
          return;
        }
        const url = URL.createObjectURL(blob);
        recordingUrlRef.current = url;
        setRecordingUrl(url);
        setMicState('recorded');
      };
      recorder.onerror = () => {
        releaseMicResources();
        setMicState('error');
      };
      recorder.start();
      setMicState('recording');
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
        setMicState('denied');
      } else if (
        name === 'NotFoundError' ||
        name === 'DevicesNotFoundError' ||
        name === 'NotReadableError' ||
        name === 'OverconstrainedError'
      ) {
        setMicState('unsupported');
      } else {
        setMicState('error');
      }
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    try {
      recorder.stop();
    } catch {
      setMicState('error');
    }
  };

  const toggleRecordingPlayback = () => {
    const element = recordingAudioRef.current;
    if (!element) return;
    if (element.paused) {
      setRecordingPlaying(true);
      void element.play().catch(() => setRecordingPlaying(false));
    } else {
      element.pause();
      setRecordingPlaying(false);
    }
  };

  const playModel = () => {
    if (!question || question.kind !== 'speak') return;
    setModelFailed(false);
    void speak(question.modelSpeech).then((result) => {
      if (!mountedRef.current || entryKeyRef.current !== current?.key) return;
      if (!result.ok && result.reason !== 'blocked') setModelFailed(true);
    });
  };

  const rateSpeaking = (gotIt: boolean) => {
    if (phaseRef.current !== 'answer' || !current || current.question.kind !== 'speak') return;
    if (!gotIt) {
      resetRecording();
      playModel();
      return;
    }
    releaseMicResources();
    setRecordingUrl(null);
    setRecordingPlaying(false);
    setMicState('idle');
    finalize(current, true, current.question.display);
  };

  const buildSnapshot = (): PersistedSession => {
    const persistedPhase: PersistedPhase = phase === 'complete' ? 'feedback' : phase;
    return {
      config,
      startedAt: startedAtRef.current,
      queue: queue.map((entry) => ({ key: entry.key, question: entry.question, isRetry: entry.isRetry })),
      phase: persistedPhase,
      hearts,
      selected,
      typed,
      picked,
      feedback,
      showAudioText,
      answeredCount,
      firstCorrect,
      wrongFirst,
      earnedXp,
      srsDone: [...srsDoneRef.current],
      retried: [...retriedRef.current],
      firstCompletion: firstCompletionRef.current,
      updatedAt: Date.now(),
    };
  };

  // Persist every meaningful in-session change so reload, close or a fresh sign-in resumes here.
  useEffect(() => {
    if (phase === 'complete') return;
    onPersist(buildSnapshot());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    queue,
    phase,
    hearts,
    selected,
    typed,
    picked,
    feedback,
    showAudioText,
    answeredCount,
    firstCorrect,
    wrongFirst,
    earnedXp,
    onPersist,
  ]);

  useEffect(() => {
    if (phase === 'answer' && question?.kind === 'type') {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [phase, current?.key, question?.kind]);

  useEffect(() => {
    if (phase === 'feedback') {
      const id = window.setTimeout(() => continueRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [phase, current?.key]);

  // A cue started synchronously by the click that mounted this session (Start, Resume, Next lesson).
  // Attach failure handling for listening questions once mounted; the playback itself already began.
  useEffect(() => {
    mountedRef.current = true;
    if (initialAuto && initialAuto.kind === 'listening') {
      void initialAuto.result.then((result) => {
        if (result.ok || !mountedRef.current) return;
        if (phaseRef.current !== 'answer' || entryKeyRef.current !== initialAuto.entryKey) return;
        if (result.reason === 'blocked') {
          setAudioNeedsTap(true);
        } else {
          setAudioFailed(true);
          setShowAudioText(true);
        }
      });
    }
    return () => {
      mountedRef.current = false;
      speech.cancel();
      releaseMicResources();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAuto, speech.cancel]);

  // Fresh recording controls whenever the question changes (and on unmount).
  useEffect(() => {
    resetRecording();
    setModelFailed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.key]);

  // Fallback when a question appears without an event handler: restored session auto-enter after reload,
  // or a cue that was not started synchronously. Runs after paint; if the browser blocks it, the
  // pronunciation engine raises the one-tap "enable sound" state instead of failing silently.
  useEffect(() => {
    if (phase !== 'answer' || !state.autoSpeak) return;
    triggerAuto(queue[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, current?.key, state.autoSpeak]);

  const finalize = (entry: QueueEntry, correct: boolean, answer: string) => {
    const q = entry.question;
    const isRetry = entry.isRetry;
    const now = Date.now();
    const xpGained = correct ? (isRetry ? XP_PER_RETRY : XP_PER_CORRECT) : 0;
    let applySrs = false;
    if (!isRetry && !srsDoneRef.current.has(q.itemId)) {
      applySrs = true;
      srsDoneRef.current.add(q.itemId);
    }
    dispatch({ type: 'RECORD_ANSWER', itemId: q.itemId, correct, xp: xpGained, applySrs, now });

    if (!isRetry) {
      setAnsweredCount((count) => count + 1);
      if (correct) {
        setFirstCorrect((count) => count + 1);
      } else {
        setWrongFirst((count) => count + 1);
        setHearts((value) => Math.max(0, value - 1));
        if (!retriedRef.current.has(q.qid)) {
          retriedRef.current.add(q.qid);
          const retry: QueueEntry = { key: `${q.qid}-retry`, question: q, isRetry: true };
          setQueue((prev) => {
            const rest = prev.slice(1);
            const at = Math.min(2, rest.length);
            rest.splice(at, 0, retry);
            return [prev[0], ...rest];
          });
        }
      }
    }

    if (xpGained > 0) {
      xpRef.current += xpGained;
      setEarnedXp(xpRef.current);
    }

    playSfx(correct ? 'correct' : 'wrong', state.sfx);
    const answerSpeech = q.answerSpeech;
    if (state.autoSpeak && answerSpeech) {
      // Called straight from the answer handler so mobile browsers treat it as a user gesture.
      void speak(answerSpeech, { silent: true });
    }
    setFeedback({
      correct,
      isRetry,
      answer,
      xpGained,
      explanation: q.explanation,
      detail: q.detail,
      speak: answerSpeech,
    });
    setPhase('feedback');
  };

  const choose = (index: number) => {
    if (phase !== 'answer' || !current || current.question.kind !== 'choice') return;
    const q = current.question;
    setSelected(index);
    finalize(current, index === q.correctIndex, choiceAnswerText(q, q.correctIndex));
  };

  const submitTyped = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase !== 'answer' || !current || current.question.kind !== 'type') return;
    const value = typed.trim();
    if (!value) return;
    const q = current.question;
    const ok = gradeTypedAnswer(value, q.accepted, q.inputMode ?? 'romaji');
    finalize(current, ok, q.displayAnswer);
  };

  const playAudio = () => {
    if (!audioText) return;
    if (!canPlayAudio) {
      setAudioFailed(true);
      setShowAudioText(true);
      return;
    }
    void speak({ text: audioText, audioId }).then((result) => {
      if (result.ok) {
        setAudioFailed(false);
        setAudioNeedsTap(false);
      } else if (result.reason === 'blocked') {
        setAudioFailed(false);
        setAudioNeedsTap(true);
      } else {
        setAudioFailed(true);
        setShowAudioText(true);
      }
    });
  };

  const addToken = (index: number) => {
    if (phase !== 'answer' || !current || current.question.kind !== 'build') return;
    if (picked.includes(index)) return;
    playSfx('tap', state.sfx);
    setPicked((prev) => [...prev, index]);
  };

  const removeToken = (index: number) => {
    if (phase !== 'answer') return;
    setPicked((prev) => prev.filter((value) => value !== index));
  };

  const submitBuild = () => {
    if (phase !== 'answer' || !current || current.question.kind !== 'build') return;
    if (picked.length === 0) return;
    const q = current.question;
    const built = picked.map((index) => q.bank[index]).join('');
    const ok = cleanSentence(built) === cleanSentence(q.correctTokens.join(''));
    finalize(current, ok, q.displayAnswer);
  };

  const finishSession = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const acc = baseTotal > 0 ? Math.round((firstCorrect / baseTotal) * 100) : 100;
    const bonus = config.mode === 'lesson' ? (firstCompletionRef.current ? XP_LESSON_BONUS : 0) : XP_SESSION_BONUS;
    const now = Date.now();
    setAccuracy(acc);
    setBonusXp(bonus);
    if (config.mode === 'lesson' && config.lessonId) {
      dispatch({ type: 'COMPLETE_LESSON', lessonId: config.lessonId, accuracy: acc, now });
    } else {
      dispatch({ type: 'ADD_XP', amount: XP_SESSION_BONUS, now });
      if (config.mode === 'review') dispatch({ type: 'RECORD_REVIEW' });
    }
    setPhase('complete');
    onComplete();
    playSfx('complete', state.sfx);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const advance = () => {
    if (phase !== 'feedback' || advancingRef.current) return;
    advancingRef.current = true;
    window.setTimeout(() => {
      advancingRef.current = false;
    }, 0);
    speech.cancel();
    setFeedback(null);
    setSelected(null);
    setTyped('');
    setPicked([]);
    setShowAudioText(false);
    setAudioFailed(false);
    setAudioNeedsTap(false);
    const remaining = queue.length - 1;
    const nextEntry = remaining > 0 ? queue[1] : undefined;
    setQueue((prev) => prev.slice(1));
    if (remaining <= 0) {
      finishSession();
      return;
    }
    if (hearts <= 0) {
      setPhase('breathe');
      return;
    }
    setPhase('answer');
    // Called from the Continue click/keypress so the next question's audio starts inside the gesture.
    triggerAuto(nextEntry);
  };

  const refillHearts = () => {
    if (phase !== 'breathe') return;
    playSfx('refill', state.sfx);
    setHearts(HEARTS_PER_SESSION);
    setPhase('answer');
    triggerAuto(queue[0]);
  };

  const leaveSession = () => {
    setExitOpen(false);
    speech.cancel();
    releaseMicResources();
    if (phase !== 'complete') onPersist(buildSnapshot());
    onExit();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (phase === 'feedback') {
        if (event.key === 'Enter' && tag !== 'BUTTON') {
          event.preventDefault();
          advance();
        }
        return;
      }
      if (phase !== 'answer' || !current) return;
      const q = current.question;
      if (q.kind === 'choice') {
        if (event.key === ' ' && q.audio && tag !== 'BUTTON') {
          event.preventDefault();
          playAudio();
          return;
        }
        const n = Number(event.key);
        if (Number.isInteger(n) && n >= 1 && n <= q.options.length) {
          event.preventDefault();
          choose(n - 1);
        }
      } else if (q.kind === 'build' && event.key === 'Enter' && tag !== 'BUTTON' && picked.length > 0) {
        event.preventDefault();
        submitBuild();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (phase === 'complete') {
    const nextLesson = config.mode === 'lesson' && config.lessonId ? nextLessonAfter(config.lessonId) : null;
    const nextReady = nextLesson ? isLessonUnlocked(state, nextLesson.id) : false;
    const hasPrimary = (!!nextLesson && nextReady) || wrongFirst > 0;
    const title =
      accuracy === 100 ? 'Perfect run!' : accuracy >= 90 ? 'Outstanding!' : accuracy >= 70 ? 'Well done!' : 'Every step counts.';
    const isJlptLesson = config.mode === 'lesson' && config.returnTo === 'jlpt';
    const backLabel = isJlptLesson
      ? 'Back to Levels'
      : config.mode === 'lesson'
        ? 'Back to the path'
        : config.mode === 'review'
          ? 'Back to review garden'
          : 'Back to the dojo';
    const handleBack = isJlptLesson
      ? onGoJlpt
      : config.mode === 'lesson'
        ? onGoLearn
        : config.mode === 'review'
          ? onGoReview
          : onExit;

    return (
      <div className="session session--complete">
        <div className="petals" aria-hidden="true">
          {Array.from({ length: 14 }).map((_, index) => (
            <span
              key={index}
              className={`petal petal--${(index % 4) + 1}`}
              style={{
                left: `${(index * 7.3 + 5) % 100}%`,
                animationDelay: `${(index * 0.43) % 3}s`,
                animationDuration: `${5.5 + (index % 5) * 0.9}s`,
              }}
            />
          ))}
        </div>
        <div className="session__inner result-wrap">
          <div className="result-card">
            <div className="result-seal" aria-hidden="true">
              完
            </div>
            <p className="eyebrow result-eyebrow">
              {config.mode === 'lesson' ? 'LESSON COMPLETE' : 'SESSION COMPLETE'} · {config.eyebrow}
            </p>
            <h1 className="result-title">{title}</h1>
            <p className="result-sub">
              {config.title} · {config.subtitle}
            </p>

            <div className="result-stats">
              <div className="result-stat result-stat--ring">
                <ProgressRing
                  progress={accuracy / 100}
                  size={116}
                  stroke={10}
                  color="var(--matcha)"
                  track="rgba(33, 28, 24, 0.1)"
                  label={`First-try accuracy: ${accuracy} percent`}
                >
                  <span className="result-ring-value" aria-hidden="true">
                    {accuracy}
                    <small>%</small>
                  </span>
                </ProgressRing>
                <span className="result-stat__label">First-try accuracy</span>
              </div>
              <div className="result-stat">
                <span className="result-stat__value result-stat__value--xp">+{earnedXp + bonusXp} XP</span>
                <span className="result-stat__label">Earned this session</span>
                <span className="result-stat__sub">
                  {earnedXp} from answers
                  {bonusXp > 0 ? ` · +${bonusXp} ${config.mode === 'lesson' ? 'lesson' : 'session'} bonus` : ''}
                </span>
              </div>
              <div className="result-stat">
                <span className="result-stat__value">
                  {firstCorrect}
                  <small> / {baseTotal}</small>
                </span>
                <span className="result-stat__label">Correct on the first try</span>
                <span className="result-stat__sub">
                  {wrongFirst > 0
                    ? `${wrongFirst} question${wrongFirst === 1 ? '' : 's'} to revisit`
                    : 'Clean sheet — beautifully done'}
                </span>
              </div>
            </div>

            {config.mode === 'lesson' && !firstCompletionRef.current && (
              <p className="result-note">
                Replay complete — the one-time +{XP_LESSON_BONUS} XP bonus for this lesson was already earned.
              </p>
            )}
            {wrongFirst > 0 && (
              <p className="result-note">
                Every miss was explained and is waiting in Smart Review for you.
              </p>
            )}

            <div className="result-actions">
              {nextLesson && nextReady && (
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={() => onNextLesson(nextLesson.id)}
                >
                  Next lesson: {nextLesson.title}
                  <Icon name="arrowRight" size={18} />
                </button>
              )}
              {wrongFirst > 0 && (
                <button type="button" className="btn btn--secondary btn--lg" onClick={onStartReview}>
                  <Icon name="review" size={18} />
                  {config.mode === 'review' ? 'Practice misses again' : 'Review missed items'}
                </button>
              )}
              <button
                type="button"
                className={hasPrimary ? 'btn btn--ghost' : 'btn btn--primary btn--lg'}
                onClick={handleBack}
              >
                {backLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`session ${passage ? 'session--reading' : ''}`}>
      <div className="session__bg" aria-hidden="true" />
      <div className="session__inner">
        <header className="session__top">
          <button
            type="button"
            className="icon-btn icon-btn--soft"
            onClick={() => setExitOpen(true)}
            aria-label="Exit session"
          >
            <Icon name="close" size={22} />
          </button>
          <div className="session__progress">
            <div className="session__progress-labels">
              <span className="session__progress-title">{config.title}</span>
              <span className="session__progress-count">
                {current?.isRetry ? 'Practice again' : `${Math.min(baseTotal, answeredCount + 1)} / ${baseTotal}`}
              </span>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Session progress"
              aria-valuemin={0}
              aria-valuemax={baseTotal}
              aria-valuenow={answeredCount}
            >
              <span
                className="progress-track__fill"
                style={{ width: `${baseTotal ? (answeredCount / baseTotal) * 100 : 0}%` }}
              />
            </div>
          </div>
          <div className="hearts" role="img" aria-label={`Hearts: ${hearts} of ${HEARTS_PER_SESSION} remaining`}>
            {Array.from({ length: HEARTS_PER_SESSION }).map((_, index) => (
              <Icon
                key={index}
                name="heart"
                size={22}
                filled={index < hearts}
                className={`heart ${index < hearts ? 'is-full' : 'is-empty'}`}
              />
            ))}
          </div>
        </header>

        {phase === 'breathe' && (
          <div className="breathe">
            <div className="breathe__visual" aria-hidden="true">
              <span className="breathe__halo" />
              <span className="breathe__ring breathe__ring--1" />
              <span className="breathe__ring breathe__ring--2" />
              <span className="breathe__heart">
                <Icon name="heart" size={38} filled />
              </span>
            </div>
            <p className="eyebrow">A SMALL PAUSE · ひとやすみ</p>
            <h1 className="breathe__title">Take a breath.</h1>
            <p className="breathe__text">
              Your three hearts are spent, but nothing is lost. Mistakes are where learning settles in.
              Whenever you’re ready, refill your hearts and continue right where you left off.
            </p>
            <button type="button" className="btn btn--primary btn--lg" onClick={refillHearts}>
              <Icon name="heart" size={18} filled /> Refill hearts &amp; keep going
            </button>
            <p className="breathe__note">
              {queue.length} question{queue.length === 1 ? '' : 's'} to go · refills are always free
            </p>
          </div>
        )}

        {phase !== 'breathe' && current && question && (
          <div className={passage ? 'session__body session__body--reading' : 'session__body'}>
            {passage && (
              <div className="session__passage">
                <PassageView passage={passage} />
              </div>
            )}

            <div className="question-wrap">
              <div className="question-card" key={current.key}>
                <div className="question-card__head">
                  <p className="eyebrow question__eyebrow">
                    {question.eyebrow}
                    {current.isRetry ? (
                      <span className="tag tag--retry">Second try</span>
                    ) : question.isReview ? (
                      <span className="tag tag--review">Review</span>
                    ) : null}
                  </p>
                  <h1 className="question__instruction">{question.instruction}</h1>
                </div>

                {question.kind === 'choice' && (
                  <>
                    {question.display && (
                      <div
                        className={`q-display q-display--${question.displaySize ?? 'word'}`}
                        lang={langFor(question.display)}
                      >
                        <div className="q-display__row">
                          <span className="q-display__main">{question.display}</span>
                          {question.promptSpeech && (
                            <SpeakButton
                              cue={question.promptSpeech}
                              className="speak-btn--display"
                              size={22}
                              label={`Hear pronunciation: ${question.promptSpeech.text}`}
                            />
                          )}
                        </div>
                        {question.displaySub && (
                          <span className="q-display__sub" lang="ja">
                            {question.displaySub}
                          </span>
                        )}
                      </div>
                    )}
                    {question.hint && <p className="q-hint">{question.hint}</p>}

                    {question.audio && (
                      <div className="audio-box">
                        {canPlayAudio && !audioFailed ? (
                          <div className="audio-player">
                            <button
                              type="button"
                              className="audio-play"
                              onClick={playAudio}
                              aria-label={
                                audioFirst
                                  ? 'Play or replay the audio'
                                  : `Play audio: ${question.audio.text}`
                              }
                            >
                              <Icon name="volume" size={26} />
                            </button>
                            <div className="audio-box__text">
                              <p className="audio-box__label">Listen carefully</p>
                              <p className="audio-box__hint">
                                {audioNeedsTap
                                  ? 'Tap the speaker to play the audio.'
                                  : audioFirst
                                    ? 'Tap the speaker or Replay to hear it again · Space replays · transcript appears after you answer'
                                    : 'Tap the speaker to replay · press Space'}
                              </p>
                            </div>
                            {audioFirst ? (
                              <button type="button" className="text-btn audio-replay" onClick={playAudio}>
                                <Icon name="volume" size={15} /> Replay
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="text-btn"
                                  onClick={() => setShowAudioText((value) => !value)}
                                  aria-expanded={showAudioText}
                                >
                                  {showAudioText ? 'Hide word' : 'Show word'}
                                </button>
                                {showAudioText && (
                                  <div className="audio-reveal">
                                    <span className="audio-reveal__kana" lang="ja">
                                      {question.audio.fallback}
                                    </span>
                                    {question.audio.fallbackSub && (
                                      <span className="audio-reveal__sub" lang="en">
                                        {question.audio.fallbackSub}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="audio-fallback">
                            <span className="audio-fallback__icon" aria-hidden="true">
                              <Icon name="volumeOff" size={20} />
                            </span>
                            <div>
                              <p className="audio-fallback__word" lang="ja">
                                {question.audio.fallback}
                              </p>
                              {question.audio.fallbackSub && (
                                <p className="audio-fallback__sub" lang="en">
                                  {question.audio.fallbackSub}
                                </p>
                              )}
                              <p className="audio-fallback__notice">{question.audio.notice}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="options" role="group" aria-label="Answer choices">
                      {question.options.map((option, index) => {
                        const answered = phase === 'feedback';
                        const isCorrect = index === question.correctIndex;
                        const isPicked = selected === index;
                        let optionClass = '';
                        if (answered) {
                          if (isCorrect) optionClass = 'is-correct';
                          else if (isPicked) optionClass = 'is-wrong';
                          else optionClass = 'is-dim';
                        }
                        return (
                          <div className="option-cell" key={`${option.label}-${index}`}>
                            <button
                              type="button"
                              className={`option ${optionClass}`}
                              disabled={answered}
                              onClick={() => choose(index)}
                            >
                              <span className="option__key" aria-hidden="true">
                                {index + 1}
                              </span>
                              <span className="option__text">
                                <span className="option__main" lang={langFor(option.label)}>
                                  {option.label}
                                </span>
                                {option.sub && (
                                  <span className="option__sub" lang={langFor(option.sub)}>
                                    {option.sub}
                                  </span>
                                )}
                              </span>
                              {answered && isCorrect && (
                                <span className="option__mark option__mark--good" aria-hidden="true">
                                  <Icon name="check" size={18} />
                                </span>
                              )}
                              {answered && isPicked && !isCorrect && (
                                <span className="option__mark option__mark--bad" aria-hidden="true">
                                  <Icon name="close" size={18} />
                                </span>
                              )}
                            </button>
                            {option.speech && (
                              <SpeakButton
                                cue={option.speech}
                                className="speak-btn--option"
                                size={18}
                                label={`Play pronunciation: ${option.speech.text}`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {question.kind === 'type' && (
                  <form className="type-form" onSubmit={submitTyped}>
                    {(question.display || question.displaySub) && (
                      <div className="q-display q-display--kana" lang="ja">
                        {question.display && <span className="q-display__main">{question.display}</span>}
                        {question.displaySub && <span className="q-display__sub">{question.displaySub}</span>}
                      </div>
                    )}
                    {question.hint && (
                      <p className="q-hint" lang={question.inputMode === 'japanese' ? undefined : 'en'}>
                        {question.hint}
                      </p>
                    )}
                    <label className="type-label" htmlFor="type-answer">
                      Your answer
                    </label>
                    <div
                      className={`type-row ${
                        phase === 'feedback' ? (feedback?.correct ? 'is-correct' : 'is-wrong') : ''
                      }`}
                    >
                      <input
                        id="type-answer"
                        ref={inputRef}
                        className="type-input"
                        type="text"
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        placeholder={question.placeholder}
                        lang={question.inputMode === 'japanese' ? 'ja' : undefined}
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        disabled={phase !== 'answer'}
                        aria-describedby="type-hint"
                      />
                      {phase === 'answer' && (
                        <button type="submit" className="btn btn--primary btn--lg type-check" disabled={!typed.trim()}>
                          Check <Icon name="arrowRight" size={18} />
                        </button>
                      )}
                    </div>
                    <p id="type-hint" className="type-hint">
                      {question.inputMode === 'japanese'
                        ? 'Type your answer in Japanese — kanji or kana both work, and small differences in spacing or punctuation are okay. Press Enter to check.'
                        : 'Type the romaji, then press Enter.'}
                    </p>
                  </form>
                )}

                {question.kind === 'build' && (() => {
                  const answered = phase === 'feedback';
                  const available = question.bank
                    .map((_, index) => index)
                    .filter((index) => !picked.includes(index));
                  return (
                    <div className="build">
                      <div className="build-translation">
                        <span className="build-translation__label">Build the Japanese sentence</span>
                        <span className="build-translation__text">“{question.translation}”</span>
                      </div>
                      <div
                        className={`build-answer ${
                          answered ? (feedback?.correct ? 'is-correct' : 'is-wrong') : ''
                        } ${picked.length === 0 ? 'is-empty' : ''}`}
                        aria-label="Your sentence"
                      >
                        {picked.length === 0 ? (
                          <span className="build-answer__placeholder">Tap the words below in the right order…</span>
                        ) : (
                          picked.map((bankIndex) => (
                            <button
                              key={`picked-${bankIndex}`}
                              type="button"
                              className="token token--picked"
                              disabled={answered}
                              onClick={() => removeToken(bankIndex)}
                              lang="ja"
                            >
                              {question.bank[bankIndex]}
                            </button>
                          ))
                        )}
                      </div>
                      <div className="build-bank" role="group" aria-label="Word tiles">
                        {available.map((bankIndex) => (
                          <button
                            key={`bank-${bankIndex}`}
                            type="button"
                            className="token token--bank"
                            disabled={answered}
                            onClick={() => addToken(bankIndex)}
                            lang="ja"
                          >
                            {question.bank[bankIndex]}
                          </button>
                        ))}
                      </div>
                      {phase === 'answer' && (
                        <div className="build-actions">
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => setPicked([])}
                            disabled={picked.length === 0}
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            className="btn btn--primary btn--lg"
                            onClick={submitBuild}
                            disabled={picked.length === 0}
                          >
                            Check <Icon name="arrowRight" size={18} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
                {question.kind === 'speak' && (() => {
                  const locked = phase !== 'answer';
                  const fallbackMode = micState === 'denied' || micState === 'unsupported';
                  return (
                    <div className={`speak ${locked ? 'is-locked' : ''}`}>
                      <div className="speak-phrase">
                        <p className="speak-phrase__jp" lang="ja">
                          {question.display}
                        </p>
                        {question.displaySub && question.displaySub !== question.display && (
                          <p className="speak-phrase__kana" lang="ja">
                            {question.displaySub}
                          </p>
                        )}
                        <p className="speak-phrase__romaji">{question.romaji}</p>
                        <p className="speak-phrase__meaning">{question.meaning}</p>
                      </div>
                      <div className="speak-model">
                        <button
                          type="button"
                          className="btn btn--secondary speak-model__play"
                          onClick={playModel}
                          disabled={locked}
                        >
                          <Icon name="volume" size={18} /> Play model
                        </button>
                        <p className="speak-model__hint">
                          {modelFailed
                            ? 'Model audio unavailable right now — read the kana aloud slowly instead.'
                            : 'Listen once, then repeat out loud right after the voice.'}
                        </p>
                      </div>
                      <div className="speak-tip">
                        <Icon name="leaf" size={15} /> <span>{question.tip}</span>
                      </div>
                      <div className="speak-recorder" data-mic-state={micState}>
                        <p className="speak-recorder__label">Hear yourself (optional)</p>
                        <div className="speak-recorder__controls">
                          {(micState === 'idle' || micState === 'error') && (
                            <button
                              type="button"
                              className="btn btn--secondary"
                              onClick={() => void startRecording()}
                              disabled={locked}
                            >
                              <Icon name="mic" size={18} /> Record yourself
                            </button>
                          )}
                          {micState === 'requesting' && (
                            <span className="speak-recorder__status" role="status">
                              Waiting for microphone permission…
                            </span>
                          )}
                          {micState === 'recording' && (
                            <button
                              type="button"
                              className="btn btn--primary speak-recorder__stop"
                              onClick={stopRecording}
                              disabled={locked}
                            >
                              <span className="speak-recorder__dot" aria-hidden="true" /> Stop recording
                            </button>
                          )}
                          {micState === 'recorded' && recordingUrl && (
                            <>
                              <button
                                type="button"
                                className="btn btn--secondary"
                                onClick={toggleRecordingPlayback}
                                disabled={locked}
                              >
                                <Icon name={recordingPlaying ? 'volumeOff' : 'play'} size={18} />{' '}
                                {recordingPlaying ? 'Stop playback' : 'Play your recording'}
                              </button>
                              <button
                                type="button"
                                className="btn btn--ghost"
                                onClick={resetRecording}
                                disabled={locked}
                              >
                                <Icon name="reset" size={16} /> Re-record
                              </button>
                              <audio
                                ref={recordingAudioRef}
                                src={recordingUrl}
                                onEnded={() => setRecordingPlaying(false)}
                                onPause={() => setRecordingPlaying(false)}
                                hidden
                              />
                            </>
                          )}
                          {(fallbackMode || micState === 'error') && (
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() => void startRecording()}
                              disabled={locked}
                            >
                              <Icon name="mic" size={16} /> Try microphone again
                            </button>
                          )}
                        </div>
                        {micState === 'recording' && (
                          <p className="speak-recorder__note" role="status">
                            Recording… say the phrase, then stop when you’re done.
                          </p>
                        )}
                        {micState === 'denied' && (
                          <p className="speak-recorder__fallback" role="status">
                            Microphone access was blocked. You can still practice: say the phrase aloud with the model,
                            compare your rhythm, and mark <strong>Got it</strong> when it feels comfortable.
                          </p>
                        )}
                        {micState === 'unsupported' && (
                          <p className="speak-recorder__fallback" role="status">
                            No microphone is available here. No problem — practice aloud along with the model, check
                            your rhythm and pitch by ear, then mark <strong>Got it</strong>.
                          </p>
                        )}
                        {micState === 'error' && (
                          <p className="speak-recorder__fallback" role="status">
                            The recording didn’t work this time. You can still practice aloud with the model and
                            self-check, or try the microphone again.
                          </p>
                        )}
                        {micState === 'idle' && (
                          <p className="speak-recorder__note">
                            No microphone? Practice aloud with the model and self-check below.
                          </p>
                        )}
                        <p className="speak-recorder__privacy">
                          <Icon name="lock" size={13} /> Audio stays on this device — never uploaded.
                        </p>
                      </div>
                      <div className="speak-rate">
                        <p className="speak-rate__question">How did it sound?</p>
                        <div className="speak-rate__actions">
                          <button
                            type="button"
                            className="btn btn--primary btn--lg speak-rate__got"
                            onClick={() => rateSpeaking(true)}
                            disabled={locked}
                          >
                            <Icon name="check" size={18} /> Got it
                          </button>
                          <button type="button" className="btn btn--ghost" onClick={() => rateSpeaking(false)} disabled={locked}>
                            <Icon name="reset" size={16} /> Try again
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="feedback-slot" aria-live="polite">
                {phase === 'feedback' && feedback && (
                  <div className={`feedback ${feedback.correct ? 'feedback--correct' : 'feedback--wrong'}`}>
                    <div className="feedback__head">
                      <span className="feedback__badge" aria-hidden="true">
                        <Icon name={feedback.correct ? 'check' : 'info'} size={20} />
                      </span>
                      <div className="feedback__heading">
                        <p className="feedback__title">
                          {feedback.correct
                            ? feedback.isRetry
                              ? 'Correction made!'
                              : 'Correct!'
                            : feedback.isRetry
                              ? 'Not quite yet'
                              : 'Not quite'}
                        </p>
                        {feedback.correct ? (
                          <p className="feedback__sub">
                            <span className="xp-pop">+{feedback.xpGained} XP</span>
                            {feedback.isRetry ? ' · fixed on the retry' : ''}
                          </p>
                        ) : (
                          <p className="feedback__sub">
                            The answer is{' '}
                            <strong lang={langFor(feedback.answer)}>{feedback.answer}</strong>
                          </p>
                        )}
                      </div>
                    </div>

                    <p className="feedback__explain">{feedback.explanation}</p>

                    {question?.kind === 'type' &&
                      question.inputMode === 'japanese' &&
                      !feedback.correct &&
                      acceptedVariants(question).length > 0 && (
                        <p className="feedback__variants">
                          Accepted answers:{' '}
                          <span lang="ja">{acceptedVariants(question).join(' ・ ')}</span>
                        </p>
                      )}

                    {audio?.revealAfter && (audio.transcript || audio.translation) && (
                      <div className="listen-reveal">
                        <p className="listen-reveal__label">Transcript</p>
                        {audio.transcript && (
                          <p className="listen-reveal__jp" lang="ja">
                            {audio.transcript}
                          </p>
                        )}
                        {audio.translation && (
                          <p className="listen-reveal__en" lang="en">
                            {audio.translation}
                          </p>
                        )}
                      </div>
                    )}

                    {feedback.speak && (
                      <div className="feedback__say">
                        <SpeakButton
                          cue={feedback.speak}
                          className="speak-btn--say"
                          size={18}
                          label={`Hear answer: ${feedback.speak.text}`}
                        />
                        <span className="feedback__say-label">Listen again</span>
                        <span className="feedback__say-text" lang="ja">
                          {feedback.speak.text}
                        </span>
                      </div>
                    )}

                    {feedback.detail && (
                      <div className="detail-card">
                        <p className="detail-card__eyebrow">Remember this</p>
                        <div className="detail-card__heading-row">
                          <p className="detail-card__heading" lang={langFor(feedback.detail.heading)}>
                            {feedback.detail.heading}
                          </p>
                          {feedback.detail.speech && (
                            <SpeakButton
                              cue={feedback.detail.speech}
                              className="speak-btn--detail"
                              size={16}
                              label={`Hear word: ${feedback.detail.speech.text}`}
                            />
                          )}
                        </div>
                        {feedback.detail.sub && <p className="detail-card__sub">{feedback.detail.sub}</p>}
                        {feedback.detail.body && <p className="detail-card__body">{feedback.detail.body}</p>}
                        {feedback.detail.note && (
                          <p className="detail-card__note">
                            <Icon name="leaf" size={14} /> <span>{feedback.detail.note}</span>
                          </p>
                        )}
                      </div>
                    )}

                    <div className="feedback__foot">
                      <p className="feedback__note">
                        {!feedback.correct && !feedback.isRetry && hearts > 0
                          ? 'One heart spent. We’ll bring this question back before the end.'
                          : null}
                        {!feedback.correct && !feedback.isRetry && hearts <= 0
                          ? 'We’ll bring this question back after a quick breather.'
                          : null}
                        {!feedback.correct && feedback.isRetry
                          ? 'No heart lost — and this item is now scheduled for review.'
                          : null}
                        {feedback.correct && feedback.isRetry
                          ? 'Nice recovery. It will come around again in Smart Review.'
                          : null}
                      </p>
                      <button
                        ref={continueRef}
                        type="button"
                        className="btn btn--primary btn--lg feedback__continue"
                        onClick={advance}
                      >
                        {queue.length <= 1 ? 'See results' : 'Continue'}
                        <Icon name="arrowRight" size={18} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal open={exitOpen} onClose={() => setExitOpen(false)} title="Leave this session?" eyebrow="PAUSE" size="sm">
        <div className="confirm">
          <p>
            Answers you’ve already given are saved. If you leave now, this lesson won’t be marked complete until
            you finish it — and your remaining questions will be waiting when you return.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn--ghost" onClick={() => setExitOpen(false)}>
              Keep going
            </button>
            <button type="button" className="btn btn--danger" onClick={leaveSession}>
              Leave session
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
