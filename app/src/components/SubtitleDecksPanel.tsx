import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  alignSubtitles,
  buildDeckDraft,
  formatTimestamp,
  isEnglishLine,
  isJapaneseLine,
  parseSubtitleText,
  SUBTITLE_MAX_FILE_BYTES,
  suggestDeckTitle,
  SubtitleImportError,
  type DeckDraft,
} from '../subtitles/parse';
import {
  clearDecks,
  deckScorePercent,
  deleteDeck,
  emptyDeckProgress,
  isIndexedDbAvailable,
  listDecks,
  listProgress,
  newDeckId,
  putDeck,
  putProgress,
} from '../subtitles/db';
import {
  drillKindLabel,
  generateDeckSession,
  gradeDrill,
  type DeckAnswerRecord,
  type DeckSession,
  type ListenDrill,
  type ShadowDrill,
  type SubtitleDrill,
} from '../subtitles/drills';
import type {
  DeckProgress,
  DeckResume,
  SubtitleAlignment,
  SubtitleDeck,
} from '../subtitles/types';
import { randomSeed } from '../game/random';
import { useJapaneseSpeech } from '../game/useJapaneseSpeech';
import { Icon } from './Icon';
import { Modal } from './Modal';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function errorMessage(error: unknown): string {
  if (error instanceof SubtitleImportError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

function formatDate(ms: number): string {
  if (!ms) return '—';
  try {
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

function describeSpeechFailure(reason: string | undefined): string {
  if (reason === 'no-voice') {
    return 'No Japanese voice is available in this browser, so the model audio can’t play. You can still read the line aloud at your own pace.';
  }
  if (reason === 'blocked') return 'Your browser blocked the audio. Tap the play button again to hear it.';
  return 'Audio couldn’t be played. Please try again.';
}

function freshResume(seed: number): DeckResume {
  const now = Date.now();
  return { seed, drillIndex: 0, records: [], startedAt: now, updatedAt: now };
}

function alignmentNoteText(note: SubtitleAlignment['notes'][number]): string {
  if (note.reason === 'unmatched') {
    return `Japanese cue at ${formatTimestamp(note.jpStartMs)} has no matching English cue — it will be studied in Japanese only.`;
  }
  if (note.reason === 'index') {
    return `Paired by position: Japanese at ${formatTimestamp(note.jpStartMs)} ↔ English at ${formatTimestamp(note.enStartMs ?? 0)} (timestamps differ).`;
  }
  return `Japanese at ${formatTimestamp(note.jpStartMs)} ↔ English at ${formatTimestamp(note.enStartMs ?? 0)} (${(
    (note.deltaMs ?? 0) / 1000
  ).toFixed(1)}s offset).`;
}

/* ------------------------------------------------------------------ */
/* Import dialog                                                       */
/* ------------------------------------------------------------------ */

interface SubtitleImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImported: (deck: SubtitleDeck) => void;
}

function SubtitleImportDialog({ open, onClose, onImported }: SubtitleImportDialogProps) {
  const [jpFile, setJpFile] = useState<File | null>(null);
  const [enFile, setEnFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [draft, setDraft] = useState<DeckDraft | null>(null);
  const [alignment, setAlignment] = useState<SubtitleAlignment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setJpFile(null);
    setEnFile(null);
    setDraft(null);
    setAlignment(null);
    setError(null);
    setTitle('');
    setTitleTouched(false);
    setBusy(false);
    setSaving(false);
    setInputKey((value) => value + 1);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (!jpFile) {
      setDraft(null);
      setAlignment(null);
      setError(null);
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    (async () => {
      try {
        if (jpFile.size > SUBTITLE_MAX_FILE_BYTES) {
          throw new SubtitleImportError('The Japanese subtitle file is larger than the 2 MB limit.');
        }
        if (enFile && enFile.size > SUBTITLE_MAX_FILE_BYTES) {
          throw new SubtitleImportError('The English subtitle file is larger than the 2 MB limit.');
        }
        const jpText = await jpFile.text();
        const enText = enFile ? await enFile.text() : null;
        if (cancelled) return;
        let nextDraft: DeckDraft;
        let nextAlignment: SubtitleAlignment | null = null;
        if (enFile && enText !== null) {
          nextDraft = buildDeckDraft({ name: jpFile.name, text: jpText }, { name: enFile.name, text: enText });
          const jpParsed = parseSubtitleText(jpText);
          const enParsed = parseSubtitleText(enText);
          const jpCues = jpParsed.cues
            .map((cue) => ({ ...cue, lines: cue.lines.filter((line) => isJapaneseLine(line)) }))
            .filter((cue) => cue.lines.length > 0);
          const enCues = enParsed.cues
            .map((cue) => ({ ...cue, lines: cue.lines.filter((line) => isEnglishLine(line)) }))
            .filter((cue) => cue.lines.length > 0);
          nextAlignment = alignSubtitles(jpCues, enCues);
        } else {
          nextDraft = buildDeckDraft({ name: jpFile.name, text: jpText });
        }
        if (cancelled) return;
        setDraft(nextDraft);
        setAlignment(nextAlignment);
        setError(null);
        setTitle((current) => (titleTouched && current.trim() ? current : suggestDeckTitle(jpFile.name)));
      } catch (err) {
        if (cancelled) return;
        setDraft(null);
        setAlignment(null);
        setError(errorMessage(err));
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, jpFile, enFile, titleTouched]);

  const save = async () => {
    if (!draft || saving) return;
    const finalTitle = (title.trim() || suggestDeckTitle(jpFile?.name ?? '')).slice(0, 80) || 'My subtitle deck';
    const now = Date.now();
    const deck: SubtitleDeck = {
      id: newDeckId(),
      title: finalTitle,
      createdAt: now,
      updatedAt: now,
      cues: draft.cues,
      hasEnglish: draft.hasEnglish,
      source: draft.source,
    };
    setSaving(true);
    try {
      await putDeck(deck);
      onImported(deck);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const notes = alignment?.notes ?? [];
  const hasEnglish = draft?.hasEnglish === true;
  const modeLabel = !draft
    ? ''
    : draft.source.bilingual === 'inline'
      ? 'Bilingual lines inside each cue'
      : draft.source.bilingual === 'alternating'
        ? 'Alternating Japanese / English cues'
        : draft.source.bilingual === 'separate'
          ? 'Japanese file paired with English file'
          : 'Japanese only';

  return (
    <Modal open={open} onClose={onClose} title="Import subtitle decks" eyebrow="MY SUBTITLE DECKS · ローカル取り込み" size="lg">
      <div className="subs-import" data-subs-import>
        <p className="subs-privacy">
          <Icon name="lock" size={15} />
          <span>
            Files are read on this device and stored only in this browser’s IndexedDB. Subtitle text is never uploaded and
            is never part of your account sync. Please only import files you have the right to use locally.
          </span>
        </p>

        <div className="subs-import__files" key={inputKey}>
          <label className="field subs-file">
            <span className="field__label">Japanese subtitles (.srt or .vtt) · required</span>
            <input
              type="file"
              className="subs-file__input"
              accept=".srt,.vtt,text/vtt,application/x-subrip"
              data-subs-jp-file
              onChange={(event) => setJpFile(event.target.files?.[0] ?? null)}
            />
            <span className="field__hint">
              UTF-8 files only, up to 2 MB and 1,500 cues. Bilingual files (Japanese + English in one file) work here too.
            </span>
          </label>
          <label className="field subs-file">
            <span className="field__label">English subtitles (.srt or .vtt) · optional</span>
            <input
              type="file"
              className="subs-file__input"
              accept=".srt,.vtt,text/vtt,application/x-subrip"
              data-subs-en-file
              onChange={(event) => setEnFile(event.target.files?.[0] ?? null)}
            />
            <span className="field__hint">
              Leave empty for a Japanese-only or bilingual file. With a second file, cues are paired by closest timestamp.
            </span>
          </label>
        </div>

        {busy && !saving && (
          <p className="subs-import__status" role="status">
            Reading subtitles…
          </p>
        )}

        {error && (
          <p className="subs-error" role="alert" data-subs-import-error>
            <Icon name="info" size={15} /> {error}
          </p>
        )}

        {draft && !error && (
          <>
            <div className="subs-preview" data-subs-preview>
              <dl className="subs-preview__stats">
                <div>
                  <dt>Cues</dt>
                  <dd data-subs-preview-cues>{draft.cues.length}</dd>
                </div>
                <div>
                  <dt>Language</dt>
                  <dd>{hasEnglish ? 'Japanese + English' : 'Japanese only'}</dd>
                </div>
                <div>
                  <dt>Detected</dt>
                  <dd>{draft.source.format.toUpperCase()}{draft.source.englishFormat ? ` + ${draft.source.englishFormat.toUpperCase()}` : ''}</dd>
                </div>
                <div>
                  <dt>Mode</dt>
                  <dd data-subs-preview-mode>{modeLabel}</dd>
                </div>
              </dl>
              <p className="subs-preview__meta">
                {draft.source.ignored > 0 && <span>{draft.source.ignored} empty/duplicate cue{draft.source.ignored === 1 ? '' : 's'} ignored. </span>}
                {draft.source.malformed > 0 && <span>{draft.source.malformed} malformed entr{draft.source.malformed === 1 ? 'y was' : 'ies were'} skipped. </span>}
                {draft.source.unmatchedEnglish ? <span>{draft.source.unmatchedEnglish} English cue{draft.source.unmatchedEnglish === 1 ? '' : 's'} had no Japanese match and {draft.source.unmatchedEnglish === 1 ? 'was' : 'were'} skipped. </span> : null}
                {hasEnglish
                  ? 'Listening and meaning drills use English; the cloze hint shows the translation.'
                  : 'Japanese-only deck: listening drills offer other Japanese lines and meaning drills are skipped.'}
              </p>

              {alignment && (
                <div className="subs-alignment" data-subs-alignment>
                  <p className="subs-alignment__title">
                    <Icon name="pairs" size={15} /> Alignment check: {alignment.matched} of {draft.cues.length} cues paired with English
                    {alignment.notes.length > 0 ? ` · ${alignment.notes.length} to review` : ' · all within 0.3s'}
                  </p>
                  {notes.length > 0 && (
                    <ul className="subs-alignment__list">
                      {notes.slice(0, 8).map((note, index) => (
                        <li key={`${note.jpIndex}-${note.reason}-${index}`} className={`is-${note.reason}`}>
                          {alignmentNoteText(note)}
                        </li>
                      ))}
                      {notes.length > 8 && <li className="is-more">…and {notes.length - 8} more</li>}
                    </ul>
                  )}
                </div>
              )}

              <div className="subs-cue-preview" aria-label="First cues preview">
                {draft.cues.slice(0, 3).map((cue) => (
                  <div key={cue.index} className="subs-cue-preview__row">
                    <span className="subs-cue-preview__time">{formatTimestamp(cue.startMs)}</span>
                    <span className="subs-cue-preview__text">
                      <span className="subs-cue-preview__jp" lang="ja">
                        {cue.jp}
                      </span>
                      {cue.en && <span className="subs-cue-preview__en">{cue.en}</span>}
                    </span>
                  </div>
                ))}
                {draft.cues.length > 3 && <p className="subs-cue-preview__more">+ {draft.cues.length - 3} more cues</p>}
              </div>
            </div>

            <div className="subs-import__form">
              <label className="field">
                <span className="field__label">Deck title</span>
                <input
                  type="text"
                  className="field__input"
                  value={title}
                  maxLength={80}
                  data-subs-title
                  onChange={(event) => {
                    setTitleTouched(true);
                    setTitle(event.target.value);
                  }}
                />
              </label>
              <div className="subs-import__actions">
                <button type="button" className="btn btn--primary" disabled={saving || draft.cues.length === 0} data-subs-save onClick={() => void save()}>
                  <Icon name="check" size={16} /> {saving ? 'Saving…' : `Save deck (${draft.cues.length} cues)`}
                </button>
                <button type="button" className="btn btn--ghost" onClick={onClose}>
                  Cancel
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Session player                                                      */
/* ------------------------------------------------------------------ */

interface SubtitlePlayerProps {
  deck: SubtitleDeck;
  progress: DeckProgress;
  initialResume: DeckResume;
  onExit: () => void;
  onStudyAgain: () => void;
  onFinished: () => void;
}

function SubtitlePlayer({ deck, progress, initialResume, onExit, onStudyAgain, onFinished }: SubtitlePlayerProps) {
  const speech = useJapaneseSpeech();
  const { cancel } = speech;
  const session: DeckSession = useMemo(() => generateDeckSession(deck, initialResume.seed), [deck, initialResume.seed]);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const total = session.drills.length;

  const [resume, setResume] = useState<DeckResume>(initialResume);
  const [feedback, setFeedback] = useState<{ drill: SubtitleDrill; record: DeckAnswerRecord } | null>(null);
  const [typed, setTyped] = useState('');
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [listenFallback, setListenFallback] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [done, setDone] = useState<DeckProgress | null>(null);
  const clozeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => cancel(), [cancel]);
  useEffect(() => {
    if (feedback || done) return;
    const drill = session.drills[resume.drillIndex];
    if (drill?.kind === 'cloze') clozeInputRef.current?.focus();
  }, [feedback, done, resume.drillIndex, session.drills]);

  const persist = async (nextResume: DeckResume | null, finalProgress?: DeckProgress) => {
    try {
      if (finalProgress) {
        await putProgress(finalProgress);
      } else if (nextResume) {
        const next: DeckProgress = { ...progressRef.current, resume: nextResume };
        progressRef.current = next;
        await putProgress(next);
      }
      setSaveError(null);
    } catch (error) {
      setSaveError(`Progress couldn’t be saved locally: ${errorMessage(error)}`);
    }
  };

  const answer = (response: string) => {
    if (feedback || done) return;
    const drill = session.drills[resume.drillIndex];
    if (!drill) return;
    const correct = gradeDrill(drill, response);
    const record: DeckAnswerRecord = { drillId: drill.id, correct, response: response.slice(0, 400) };
    const records = [...resume.records.filter((entry) => entry.drillId !== drill.id), record];
    const nextResume: DeckResume = { ...resume, records, updatedAt: Date.now() };
    setResume(nextResume);
    setFeedback({ drill, record });
    cancel();
    void persist(nextResume);
  };

  const finish = async (records: DeckAnswerRecord[]) => {
    const score = deckScorePercent(records);
    const base = progressRef.current;
    const finalProgress: DeckProgress = {
      deckId: deck.id,
      sessions: base.sessions + 1,
      bestScore: Math.max(base.bestScore, score),
      lastScore: score,
      lastStudiedAt: Date.now(),
      resume: null,
    };
    progressRef.current = finalProgress;
    setDone(finalProgress);
    cancel();
    await persist(null, finalProgress);
    onFinished();
  };

  const next = () => {
    if (!feedback) return;
    cancel();
    setFeedback(null);
    setTyped('');
    setAudioNotice(null);
    setListenFallback(false);
    const nextIndex = resume.drillIndex + 1;
    if (nextIndex >= total) {
      void finish(resume.records);
      return;
    }
    const nextResume: DeckResume = { ...resume, drillIndex: nextIndex, updatedAt: Date.now() };
    setResume(nextResume);
    void persist(nextResume);
  };

  const handleExit = () => {
    cancel();
    onExit();
  };

  const playListen = (drill: ListenDrill) => {
    setAudioNotice(null);
    void speech.speak(drill.audioText ?? '').then((result) => {
      if (!result.ok) {
        if (result.reason === 'no-voice') setListenFallback(true);
        setAudioNotice(describeSpeechFailure(result.reason));
      }
    });
  };

  const playShadow = (drill: ShadowDrill) => {
    setAudioNotice(null);
    void speech.speak(drill.audioText).then((result) => {
      if (!result.ok) setAudioNotice(describeSpeechFailure(result.reason));
    });
  };

  const header = (
    <header className="subs-player__bar">
      <button type="button" className="btn btn--ghost btn--sm" data-subs-exit onClick={handleExit}>
        <Icon name="arrowLeft" size={16} /> Back to decks
      </button>
      <div className="subs-player__heading">
        <p className="eyebrow">MY SUBTITLE DECKS · ローカル学習</p>
        <h1 className="subs-player__title">{deck.title}</h1>
      </div>
      <span className="pill pill--soft">
        {done ? total : Math.min(total, resume.drillIndex + 1)} / {total}
      </span>
    </header>
  );

  if (done) {
    const records = resume.records;
    const correct = records.filter((record) => record.correct).length;
    return (
      <div className="subs-player" data-subs-player data-subs-done>
        {header}
        <section className="result-card subs-result" aria-labelledby="subs-result-title">
          <div className="result-seal" aria-hidden="true">
            完
          </div>
          <p className="eyebrow result-eyebrow">DECK SESSION COMPLETE · ローカル</p>
          <h1 id="subs-result-title" className="result-title">
            {deck.title}
          </h1>
          <p className="result-sub">
            {deck.cues.length} cues · {deck.hasEnglish ? 'Japanese + English' : 'Japanese only'} · saved in this browser
          </p>
          <div className="result-stats">
            <div className="result-stat result-stat--ring">
              <ProgressRingInline value={done.lastScore} />
              <span className="result-stat__label">This session</span>
            </div>
            <div className="result-stat">
              <span className="result-stat__value">
                {correct}
                <small> / {records.length}</small>
              </span>
              <span className="result-stat__label">Correct answers</span>
              <span className="result-stat__sub">{records.length - correct > 0 ? `${records.length - correct} to practice again` : 'Clean sheet — nicely done'}</span>
            </div>
            <div className="result-stat">
              <span className="result-stat__value">
                {done.bestScore}
                <small>%</small>
              </span>
              <span className="result-stat__label">Best score for this deck</span>
              <span className="result-stat__sub">
                {done.sessions} session{done.sessions === 1 ? '' : 's'} studied
              </span>
            </div>
          </div>
          <p className="result-note">
            <Icon name="lock" size={14} /> Progress for this deck lives only in this browser and is never synced to an account.
          </p>
          <div className="result-actions">
            <button type="button" className="btn btn--primary btn--lg" data-subs-study-again onClick={onStudyAgain}>
              <Icon name="reset" size={18} /> Study again
            </button>
            <button type="button" className="btn btn--ghost" data-subs-back onClick={onExit}>
              Back to decks
            </button>
          </div>
        </section>
      </div>
    );
  }

  const drill = session.drills[Math.min(resume.drillIndex, total - 1)];
  if (!drill) {
    return (
      <div className="subs-player" data-subs-player>
        {header}
        <p className="subs-empty">This deck doesn’t have enough lines to build drills yet.</p>
        <button type="button" className="btn btn--primary" onClick={onExit}>
          Back to decks
        </button>
      </div>
    );
  }
  const position = resume.drillIndex + 1;
  const progressPct = total > 0 ? ((resume.drillIndex + (feedback ? 1 : 0)) / total) * 100 : 0;

  return (
    <div className="subs-player" data-subs-player data-subs-kind={drill.kind}>
      {header}
      <div
        className="progress-track subs-player__progress"
        role="progressbar"
        aria-label="Deck session progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={resume.drillIndex + (feedback ? 1 : 0)}
      >
        <span className="progress-track__fill" style={{ width: `${progressPct}%` }} />
      </div>

      {saveError && (
        <p className="subs-error" role="status">
          <Icon name="info" size={15} /> {saveError}
        </p>
      )}

      {feedback ? (
        <section
          className={`subs-feedback ${feedback.record.correct ? 'is-correct' : 'is-wrong'}`}
          role="status"
          aria-live="polite"
          data-subs-feedback={feedback.record.correct ? 'correct' : 'wrong'}
        >
          <p className="subs-feedback__verdict">
            <span className="subs-feedback__icon" aria-hidden="true">
              <Icon name={feedback.record.correct ? 'check' : 'close'} size={20} />
            </span>
            {feedback.drill.kind === 'shadow'
              ? 'Shadowing complete — よくできました'
              : feedback.record.correct
                ? 'Correct — すごい！'
                : `Not quite — the answer is ${feedback.drill.answer}`}
          </p>
          <div className="subs-feedback__reveal">
            {feedback.drill.kind === 'listen' && (
              <>
                <p className="subs-prompt__jp" lang="ja">
                  「{feedback.drill.transcriptJp}」
                </p>
                {feedback.drill.transcriptEn && <p className="subs-prompt__en">{feedback.drill.transcriptEn}</p>}
              </>
            )}
            {feedback.drill.kind === 'meaning' && (
              <>
                <p className="subs-prompt__jp" lang="ja">
                  「{feedback.drill.promptJp}」
                </p>
                <p className="subs-prompt__en">{feedback.drill.transcriptEn}</p>
              </>
            )}
            {feedback.drill.kind === 'cloze' && (
              <>
                <p className="subs-prompt__jp" lang="ja">
                  {feedback.drill.sentence.replace('＿＿', `【${feedback.drill.answer}】`)}
                </p>
                {feedback.drill.transcriptEn && <p className="subs-prompt__en">{feedback.drill.transcriptEn}</p>}
              </>
            )}
            {feedback.drill.kind === 'shadow' && (
              <>
                <p className="subs-prompt__jp" lang="ja">
                  「{feedback.drill.jp}」
                </p>
                {feedback.drill.en && <p className="subs-prompt__en">{feedback.drill.en}</p>}
              </>
            )}
          </div>
          <p className="subs-feedback__explain">
            <Icon name="leaf" size={15} /> {feedback.drill.explanation}
          </p>
          <div className="subs-feedback__actions">
            <button type="button" className="btn btn--primary btn--lg" data-subs-next onClick={next}>
              {position >= total ? (
                <>
                  <Icon name="check" size={18} /> Finish session
                </>
              ) : (
                <>
                  Next drill <Icon name="arrowRight" size={18} />
                </>
              )}
            </button>
            <span className="subs-feedback__count">
              {drillKindLabel(feedback.drill.kind)} · {position} of {total}
            </span>
          </div>
        </section>
      ) : (
        <section className="subs-question" aria-labelledby="subs-question-instruction">
          <header className="subs-question__head">
            <p className="eyebrow">
              {drill.eyebrow} · DRILL {position} OF {total}
            </p>
            <h2 id="subs-question-instruction" className="subs-question__instruction">
              {drill.instruction}
            </h2>
          </header>

          {drill.kind === 'listen' && (
            <>
              <button type="button" className="subs-listen-btn" data-subs-listen-play onClick={() => playListen(drill)}>
                <span className="subs-listen-btn__icon" aria-hidden="true">
                  <Icon name="volume" size={26} />
                </span>
                <span className="subs-listen-btn__text">
                  <span className="subs-listen-btn__title">Play the Japanese line</span>
                  <span className="subs-listen-btn__sub">
                    {drill.optionLang === 'en' ? 'Then choose the English translation you heard' : 'Then choose the line you heard'}
                  </span>
                </span>
              </button>
              {listenFallback && (
                <p className="subs-prompt__jp subs-prompt__jp--fallback" lang="ja" data-subs-listen-fallback>
                  {drill.transcriptJp}
                </p>
              )}
              {audioNotice && (
                <p className="subs-audio-notice" role="status" data-subs-audio-notice>
                  <Icon name="info" size={15} /> {audioNotice}
                </p>
              )}
            </>
          )}

          {drill.kind === 'meaning' && (
            <div className="subs-prompt">
              <p className="subs-prompt__jp" lang="ja" data-subs-question-prompt>
                {drill.promptJp}
              </p>
            </div>
          )}

          {drill.kind === 'cloze' && (
            <>
              <div className="subs-prompt">
                <p className="subs-prompt__jp subs-prompt__jp--sentence" lang="ja" data-subs-question-prompt>
                  {drill.sentence}
                </p>
                {drill.hint && (
                  <p className="subs-prompt__en subs-prompt__hint">
                    <Icon name="info" size={14} /> Hint: “{drill.hint}”
                  </p>
                )}
              </div>
              <form
                className="subs-cloze"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (typed.trim()) answer(typed);
                }}
              >
                <label className="field">
                  <span className="field__label">Missing phrase</span>
                  <input
                    ref={clozeInputRef}
                    type="text"
                    className="field__input subs-cloze__input"
                    value={typed}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    lang="ja"
                    placeholder="Type the missing phrase…"
                    data-subs-cloze-input
                    onChange={(event) => setTyped(event.target.value)}
                  />
                  <span className="field__hint">Punctuation, spaces and width are ignored when checking.</span>
                </label>
                <div className="subs-cloze__actions">
                  <button type="submit" className="btn btn--primary" disabled={!typed.trim()} data-subs-cloze-check>
                    <Icon name="check" size={16} /> Check answer
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" data-subs-cloze-reveal onClick={() => answer('')}>
                    Show answer (counts as a miss)
                  </button>
                </div>
              </form>
            </>
          )}

          {drill.kind === 'shadow' && (
            <>
              <div className="subs-prompt">
                <p className="subs-prompt__jp" lang="ja">
                  {drill.jp}
                </p>
                {drill.en && <p className="subs-prompt__en">{drill.en}</p>}
              </div>
              <button type="button" className="subs-listen-btn" data-subs-shadow-play onClick={() => playShadow(drill)}>
                <span className="subs-listen-btn__icon" aria-hidden="true">
                  <Icon name="volume" size={26} />
                </span>
                <span className="subs-listen-btn__text">
                  <span className="subs-listen-btn__title">Play the model line</span>
                  <span className="subs-listen-btn__sub">Uses your browser’s Japanese voice</span>
                </span>
              </button>
              {audioNotice && (
                <p className="subs-audio-notice" role="status" data-subs-audio-notice>
                  <Icon name="info" size={15} /> {audioNotice}
                </p>
              )}
              <p className="subs-tip">
                <Icon name="mic" size={15} /> {drill.tip}
              </p>
              <button type="button" className="btn btn--primary btn--lg subs-shadow-done" data-subs-shadow-done onClick={() => answer('shadowed')}>
                <Icon name="mic" size={18} /> I said it aloud
              </button>
            </>
          )}

          {(drill.kind === 'listen' || drill.kind === 'meaning') && (
            <div className="subs-options" role="group" aria-label="Answer choices">
              {drill.options.map((option, index) => (
                <button
                  key={`${index}-${option}`}
                  type="button"
                  className="subs-option"
                  data-subs-option={index}
                  onClick={() => answer(option)}
                >
                  <span className="subs-option__badge" aria-hidden="true">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="subs-option__text" lang={drill.optionLang === 'jp' ? 'ja' : undefined}>
                    {option}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function ProgressRingInline({ value }: { value: number }) {
  return (
    <span className="subs-ring" role="img" aria-label={`Session score: ${value} percent`}>
      <svg viewBox="0 0 36 36" width="116" height="116" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(33, 28, 24, 0.1)" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          stroke="var(--matcha)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${Math.max(0, Math.min(100, value)) * 0.974} 100`}
          transform="rotate(-90 18 18)"
        />
      </svg>
      <span className="subs-ring__value" aria-hidden="true">
        {value}
        <small>%</small>
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Library panel                                                       */
/* ------------------------------------------------------------------ */

interface ActiveSession {
  deck: SubtitleDeck;
  progress: DeckProgress;
  resume: DeckResume;
  sessionKey: number;
}

export function SubtitleDecksPanel() {
  const [decks, setDecks] = useState<SubtitleDeck[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, DeckProgress>>({});
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const sessionCounter = useRef(0);
  const panelId = useId();

  const refresh = useCallback(async () => {
    if (!isIndexedDbAvailable()) {
      setStorageError('This browser doesn’t allow IndexedDB storage, so subtitle decks can’t be saved here.');
      setLoading(false);
      return;
    }
    try {
      const [deckList, progressList] = await Promise.all([listDecks(), listProgress()]);
      setDecks(deckList);
      setProgressMap(Object.fromEntries(progressList.map((entry) => [entry.deckId, entry])));
      setStorageError(null);
    } catch (error) {
      setStorageError(`Local decks couldn’t be loaded: ${errorMessage(error)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const startDeck = (deck: SubtitleDeck, mode: 'resume' | 'restart') => {
    const base = progressMap[deck.id] ?? emptyDeckProgress(deck.id);
    const session = generateDeckSession(deck, mode === 'resume' && base.resume ? base.resume.seed : randomSeed());
    if (session.drills.length === 0) {
      setActionError('This deck has no lines that can be turned into drills.');
      return;
    }
    let resumeSeed = session.seed;
    let drillSession = session;
    let saved = mode === 'resume' ? base.resume : null;
    if (saved && saved.drillIndex >= drillSession.drills.length) {
      saved = null;
      resumeSeed = randomSeed();
      drillSession = generateDeckSession(deck, resumeSeed);
    }
    const initialResume = saved ?? freshResume(resumeSeed);
    sessionCounter.current += 1;
    setActionError(null);
    setActive({ deck, progress: base, resume: initialResume, sessionKey: sessionCounter.current });
  };

  const removeDeck = async (id: string) => {
    try {
      await deleteDeck(id);
      setConfirmDelete(null);
      await refresh();
    } catch (error) {
      setActionError(`The deck couldn’t be deleted: ${errorMessage(error)}`);
    }
  };

  const removeAll = async () => {
    try {
      await clearDecks();
      setConfirmClear(false);
      await refresh();
    } catch (error) {
      setActionError(`Decks couldn’t be cleared: ${errorMessage(error)}`);
    }
  };

  if (active) {
    return (
      <SubtitlePlayer
        key={`${active.deck.id}:${active.sessionKey}`}
        deck={active.deck}
        progress={active.progress}
        initialResume={active.resume}
        onExit={() => {
          setActive(null);
          void refresh();
        }}
        onStudyAgain={() => startDeck(active.deck, 'restart')}
        onFinished={() => void refresh()}
      />
    );
  }

  return (
    <div className="subs-panel" id={panelId} data-subs-library>
      <div className="subs-panel__head">
        <div>
          <h3 className="subs-panel__title">Your local subtitle decks</h3>
          <p className="subs-panel__sub">
            Import Japanese .srt or .vtt subtitles (optionally with an English file) to build listening, meaning, cloze and
            shadowing drills. Decks stay in this browser only.
          </p>
        </div>
        <div className="subs-panel__actions">
          <button type="button" className="btn btn--primary" data-subs-import-open onClick={() => setImportOpen(true)}>
            <Icon name="upload" size={16} /> Import subtitles
          </button>
          {decks.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" data-subs-clear-all onClick={() => setConfirmClear(true)}>
              <Icon name="trash" size={15} /> Clear all
            </button>
          )}
        </div>
      </div>

      <p className="subs-privacy subs-privacy--inline">
        <Icon name="lock" size={15} />
        <span>
          Local-only: decks and deck progress are stored in this browser’s IndexedDB. Subtitle text is never uploaded and
          never included in account sync. Only import files you have the right to use.
        </span>
      </p>

      {confirmClear && (
        <div className="subs-confirm" role="alertdialog" aria-label="Confirm clear all decks">
          <p>
            Remove all {decks.length} imported deck{decks.length === 1 ? '' : 's'} and their local progress from this
            browser? This can’t be undone.
          </p>
          <div className="subs-confirm__actions">
            <button type="button" className="btn btn--danger btn--sm" data-subs-confirm-clear onClick={() => void removeAll()}>
              <Icon name="trash" size={15} /> Remove all decks
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirmClear(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {(storageError || actionError) && (
        <p className="subs-error" role="alert" data-subs-library-error>
          <Icon name="info" size={15} /> {storageError ?? actionError}
        </p>
      )}

      {loading ? (
        <p className="subs-empty" role="status">
          Loading your local decks…
        </p>
      ) : decks.length === 0 ? (
        <div className="subs-empty">
          <span className="subs-empty__icon" aria-hidden="true">
            <Icon name="subtitles" size={26} />
          </span>
          <p className="subs-empty__title">No subtitle decks yet</p>
          <p className="subs-empty__text">
            Import a Japanese .srt or .vtt file — add an English file too for bilingual drills. Everything is parsed on
            this device, nothing is uploaded.
          </p>
          <button type="button" className="btn btn--primary" onClick={() => setImportOpen(true)}>
            <Icon name="upload" size={16} /> Import your first deck
          </button>
        </div>
      ) : (
        <ul className="subs-decks">
          {decks.map((deck) => {
            const progress = progressMap[deck.id] ?? emptyDeckProgress(deck.id);
            const resume = progress.resume;
            let resumeLabel = '';
            if (resume) {
              const drills = generateDeckSession(deck, resume.seed).drills;
              resumeLabel = `In progress · drill ${Math.min(drills.length, resume.drillIndex + 1)} of ${drills.length}`;
            }
            const bilingualMode =
              deck.source.bilingual === 'inline'
                ? 'inline bilingual'
                : deck.source.bilingual === 'alternating'
                  ? 'alternating cues'
                  : deck.source.bilingual === 'separate'
                    ? 'separate English file'
                    : 'Japanese only';
            return (
              <li key={deck.id} className="subs-deck" data-subs-deck-id={deck.id}>
                <div className="subs-deck__main">
                  <div className="subs-deck__titles">
                    <h4 className="subs-deck__title">{deck.title}</h4>
                    <p className="subs-deck__meta">
                      <span className={`subs-badge ${deck.hasEnglish ? 'subs-badge--bilingual' : 'subs-badge--jp'}`}>
                        {deck.hasEnglish ? 'JP + EN' : 'JP only'}
                      </span>
                      <span>{deck.cues.length} cues</span>
                      <span>{bilingualMode}</span>
                      <span>{deck.source.format.toUpperCase()}</span>
                    </p>
                    {deck.source.jpFileName && (
                      <p className="subs-deck__files">
                        {deck.source.jpFileName}
                        {deck.source.enFileName ? ` + ${deck.source.enFileName}` : ''}
                      </p>
                    )}
                  </div>
                  <dl className="subs-deck__stats">
                    <div>
                      <dt>Best</dt>
                      <dd>{progress.sessions > 0 ? `${progress.bestScore}%` : '—'}</dd>
                    </div>
                    <div>
                      <dt>Sessions</dt>
                      <dd>{progress.sessions}</dd>
                    </div>
                    <div>
                      <dt>Last studied</dt>
                      <dd>{formatDate(progress.lastStudiedAt)}</dd>
                    </div>
                  </dl>
                </div>
                {resumeLabel && (
                  <p className="subs-deck__resume">
                    <Icon name="play" size={13} /> {resumeLabel}
                  </p>
                )}
                {confirmDelete === deck.id ? (
                  <div className="subs-confirm subs-confirm--deck" role="alertdialog" aria-label={`Confirm delete ${deck.title}`}>
                    <p>Delete “{deck.title}” and its local progress? This can’t be undone.</p>
                    <div className="subs-confirm__actions">
                      <button type="button" className="btn btn--danger btn--sm" data-subs-confirm-delete onClick={() => void removeDeck(deck.id)}>
                        <Icon name="trash" size={15} /> Delete deck
                      </button>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirmDelete(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="subs-deck__actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      data-subs-start={resume ? 'resume' : 'new'}
                      onClick={() => startDeck(deck, resume ? 'resume' : 'restart')}
                    >
                      <Icon name={resume ? 'play' : 'play'} size={15} /> {resume ? 'Resume session' : 'Start session'}
                    </button>
                    {resume && (
                      <button type="button" className="btn btn--secondary btn--sm" data-subs-restart onClick={() => startDeck(deck, 'restart')}>
                        <Icon name="reset" size={15} /> Start over
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm subs-deck__delete"
                      data-subs-delete
                      aria-label={`Delete deck ${deck.title}`}
                      onClick={() => setConfirmDelete(deck.id)}
                    >
                      <Icon name="trash" size={15} /> Delete
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <SubtitleImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          setActionError(null);
          void refresh();
        }}
      />
    </div>
  );
}
